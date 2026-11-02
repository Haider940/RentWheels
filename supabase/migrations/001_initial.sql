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
