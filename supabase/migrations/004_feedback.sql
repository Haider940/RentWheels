begin;
create table public.customer_feedback(
 id uuid primary key default gen_random_uuid(), customer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('Review','Wishlist','Complaint','Suggestion')),
 subject text not null check(length(btrim(subject)) between 1 and 120),
 message text not null check(length(btrim(message)) between 1 and 2000),
 rating integer check(case when kind='Review' then rating is not null and rating between 1 and 5 else rating is null end),
 created_at timestamptz not null default now(), status text not null default 'New' check(status in ('New','In progress','Resolved')),
 reply text not null default '' check(length(reply)<=2000)
);
create index feedback_owner on public.customer_feedback(customer_id,created_at desc);
alter table public.customer_feedback enable row level security;
revoke all on public.customer_feedback from public,anon,authenticated;
grant select,insert(kind,subject,message,rating),update(status,reply) on public.customer_feedback to authenticated;
create policy feedback_read on public.customer_feedback for select to authenticated using(customer_id=auth.uid() or exists(select from public.profiles where id=auth.uid() and role='admin'));
create policy feedback_create on public.customer_feedback for insert to authenticated with check(customer_id=auth.uid() and exists(select from public.profiles where id=auth.uid() and role='customer'));
create policy feedback_reply on public.customer_feedback for update to authenticated using(exists(select from public.profiles where id=auth.uid() and role='admin'));
create policy rentwheels_photo_insert on storage.objects for insert to authenticated with check(bucket_id='rentwheels-cars' and exists(select from public.profiles where id=auth.uid() and role='admin'));
create function public.customer_fleet() returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','name',v->'name','type',v->'type','rate',v->'rate','seats',v->'seats','transmission',v->'transmission','year',v->'year','fuel',v->'fuel','description',v->'description','photo',v->'photo','active',true) order by n),'[]'::jsonb)
from public.app_state s cross join lateral jsonb_array_elements(s.payload->'vehicles') with ordinality as cars(v,n)
where s.id=1 and v->>'active'='true' and exists(select from public.profiles where id=auth.uid() and role='customer');
$$;
revoke all on function public.customer_fleet() from public,anon;
grant execute on function public.customer_fleet() to authenticated;
commit;
