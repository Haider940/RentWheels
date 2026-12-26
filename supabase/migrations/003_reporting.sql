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
