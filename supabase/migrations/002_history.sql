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
