-- Fresh projects only. Run npm run seed -w apps/api after setup.
-- Run once in a fresh Supabase project using SQL Editor.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null default '',
 role text not null default 'customer' check (role in ('customer','admin','fleet_manager','driver'))
);
alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using (id=auth.uid());
create function public.create_customer_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,name) values(new.id,coalesce(new.raw_user_meta_data->>'name','Customer')); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.create_customer_profile();
-- Single-operator aggregate. All browser writes are denied; Nest owns authorization.
-- Global optimistic concurrency serializes all fleet/booking changes across API replicas.
create table public.app_state(id integer primary key check(id=1), version bigint not null default 0, payload jsonb not null);
alter table public.app_state enable row level security;
create function public.save_rentwheels_state(expected_version bigint,new_payload jsonb) returns boolean
language plpgsql security definer set search_path=public as $$
begin
 update public.app_state set payload=new_payload,version=version+1 where id=1 and version=expected_version;
 return found;
end; $$;
revoke all on function public.save_rentwheels_state(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_rentwheels_state(bigint,jsonb) to service_role;
revoke all on public.app_state from anon,authenticated;
begin;
create table if not exists public.record_history(
 version bigint primary key, saved_at timestamptz not null default now(),
 snapshot jsonb not null
);
alter table public.record_history enable row level security;
revoke all on public.record_history from public, anon, authenticated;
grant select on public.record_history to service_role;
create or replace function public.archive_rentwheels() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.record_history(version,snapshot) values(new.version,new.payload);
 return new;
end;
$$;
create or replace trigger archive_rentwheels after insert or update of payload on public.app_state
for each row execute function public.archive_rentwheels();
insert into public.record_history(version,snapshot)
select version,payload from public.app_state on conflict do nothing;
create or replace view public.price_history with (security_invoker=true) as
with prices as (
 select version,saved_at,'vehicle' as kind,v->>'id' as item,v->'rate' as amount
 from public.record_history cross join lateral jsonb_array_elements(snapshot->'vehicles') v
 union all
 select version,saved_at,'policy',key,value
 from public.record_history cross join lateral jsonb_each(snapshot->'policies')
), changes as (
 select *,lag(amount) over(partition by kind,item order by version) as previous from prices
)
select * from changes where previous is distinct from amount;
revoke all on public.price_history from public,anon,authenticated;
grant select on public.price_history to service_role;
commit;
select version,kind,item,amount from public.price_history order by version desc;
begin;
create schema rentwheels_reports;
create view rentwheels_reports.vehicles with(security_invoker=true) as
select v->>'id' id,v->>'name' name,v->>'plate' license_plate,(v->>'rate')::numeric daily_rate,v->>'type' category,(v->>'km')::numeric odometer_km,(v->>'active')::boolean active,v details
from public.app_state cross join lateral jsonb_array_elements(payload->'vehicles') v;
create view rentwheels_reports.bookings with(security_invoker=true) as
select b->>'id' id,b->>'userId' user_id,b->>'vehicleId' vehicle_id,b->>'driverId' driver_id,b->>'start' start_date,b->>'end' end_date,b->>'status' status,(b#>>'{quote,total}')::numeric total_pkr,b->>'payment' payment_method,b->>'deposit' deposit_status,b details
from public.app_state cross join lateral jsonb_array_elements(payload->'bookings') b;
create view rentwheels_reports.maintenance with(security_invoker=true) as
select m->>'id' id,m->>'vehicleId' vehicle_id,m->>'notes' description,m->>'start' start_date,m->>'end' end_date,(m->>'completed')::boolean completed,m details
from public.app_state cross join lateral jsonb_array_elements(payload->'maintenance') m;
create view rentwheels_reports.notifications with(security_invoker=true) as
select n->>'id' id,n->>'userId' user_id,n->>'bookingId' booking_id,n->>'message' message,n->>'created' created_at,n details
from public.app_state cross join lateral jsonb_array_elements(payload->'notifications') n;
create view rentwheels_reports.handovers with(security_invoker=true) as
select id booking_id,k as type,details->k as handover from rentwheels_reports.bookings cross join (values('pickup'),('returned')) events(k) where jsonb_typeof(details->k)='object';
commit;
