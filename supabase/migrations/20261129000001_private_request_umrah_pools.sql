-- Public and assigned-agency pools share formation and payment rules.
create or replace function public.configure_umrah_request_pool(p_departure_id uuid,p_closes_at timestamptz,p_cutoff_at timestamptz,p_window integer,p_terms text)
returns void language plpgsql security definer set search_path=public as $$
declare d public.umrah_package_departures; p public.umrah_packages;
begin
 if not public.is_admin() then raise exception 'Admin access required.'; end if;
 if not coalesce((select value='true'::jsonb from public.platform_settings where key='umrah_request_pools_enabled'),false) then raise exception 'Request-first pools are not enabled.'; end if;
 select * into d from public.umrah_package_departures where id=p_departure_id for update;
 select * into p from public.umrah_packages where id=d.package_id;
 if d.id is null or p.package_type<>'group' then raise exception 'Select a group departure.'; end if;
 if p.status='published' or d.booked_seats<>0 or d.offline_seats<>0 or exists(select 1 from public.umrah_pool_requests where departure_id=d.id) or exists(select 1 from public.umrah_bookings where departure_id=d.id) then raise exception 'Configure an unpublished departure without bookings.'; end if;
 if p_closes_at is null or p_closes_at<=now() then raise exception 'Choose a future formation deadline.'; end if;
 update public.umrah_package_departures set booking_mode='request_then_pay',formation_status='draft',formation_closes_at=p_closes_at,payment_cutoff_at=p_cutoff_at,payment_window_hours=p_window,request_terms=p_terms where id=d.id;
end $$;
revoke all on function public.configure_umrah_request_pool(uuid,timestamptz,timestamptz,integer,text) from public,anon;
grant execute on function public.configure_umrah_request_pool(uuid,timestamptz,timestamptz,integer,text) to authenticated;

create or replace function public.submit_umrah_pool_requests(p_departure_id uuid,p_key uuid,p_parties jsonb,p_terms_accepted boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); d public.umrah_package_departures; p public.umrah_packages;
 sub public.umrah_pool_submissions; party jsonb; traveler jsonb; aid uuid; cid uuid; rid uuid;
 rate numeric; net numeric; markup numeric; rule record; total_n int:=0; n int; payload jsonb;
begin
 if uid is null then raise exception 'Sign in to request places.'; end if;
 if p_key is null or p_terms_accepted is distinct from true or jsonb_typeof(p_parties) is distinct from 'array' or jsonb_array_length(p_parties) not between 1 and 60 then raise exception 'Complete the request and accept the terms.'; end if;
 payload:=jsonb_build_object('departure',p_departure_id,'parties',p_parties);
 -- Serialize retries even when they name different departures.
 perform pg_advisory_xact_lock(hashtextextended(uid::text||p_key::text,0));
 select * into sub from public.umrah_pool_submissions where actor_id=uid and idempotency_key=p_key;
 if found then
  if sub.payload<>payload then raise exception 'This request key was already used with different details.'; end if;
  return (select jsonb_agg(jsonb_build_object('id',id,'reference',reference) order by created_at,id) from public.umrah_pool_requests where submission_id=sub.id);
 end if;
 if not coalesce((select value='true'::jsonb from public.platform_settings where key='umrah_request_pools_enabled'),false) then raise exception 'New pool requests are paused.'; end if;
 select * into d from public.umrah_package_departures where id=p_departure_id for update;
 select * into p from public.umrah_packages where id=d.package_id for share;
 if d.id is null or d.booking_mode<>'request_then_pay' or p.status<>'published' or p.package_type<>'group' or not p.public_setup_complete or d.status<>'open' then raise exception 'This pool is not accepting requests.'; end if;
 if not ((d.formation_status='forming' and now()<d.formation_closes_at) or (d.formation_status='payment_open' and d.replacement_sales_open and now()+d.payment_window_hours*interval '1 hour'<=d.payment_cutoff_at)) then raise exception 'Requests for this pool are closed.'; end if;
 select agency_id into aid from public.agency_members where profile_id=uid and status='active' order by agency_id limit 1;
 if p.pool_visibility='private' and (aid is null or not exists(select 1 from public.umrah_package_agencies where package_id=p.id and agency_id=aid)) then raise exception 'This Umrah pool is reserved for its assigned agency.'; end if;
 if aid is not null and not public.is_agency_booker(aid) then raise exception 'Only agency booking staff can request places.'; end if;
 if aid is null and jsonb_array_length(p_parties)<>1 then raise exception 'Only agents can submit multiple customers.'; end if;
 if aid is not null and not exists(select 1 from public.agencies where id=aid and (coalesce(array_length(allowed_products,1),0)=0 or 'umrah'=any(allowed_products))) then raise exception 'Your agency cannot book Umrah.'; end if;
 for party in select value from jsonb_array_elements(p_parties) loop
  if jsonb_typeof(party->'pilgrims') is distinct from 'array' then raise exception 'Add the travelers.'; end if;
  n:=jsonb_array_length(party->'pilgrims');
  if n not between 1 and 60 then raise exception 'Choose 1 to 60 pilgrims.'; end if;
  total_n:=total_n+n;
 end loop;
 if total_n>d.total_seats-d.booked_seats-d.offline_seats then raise exception 'Not enough places remain in this pool.'; end if;
 insert into public.umrah_pool_submissions(actor_id,idempotency_key,departure_id,payload) values(uid,p_key,d.id,payload) returning * into sub;
 for party in select value from jsonb_array_elements(p_parties) loop
  cid:=nullif(party->>'agencyCustomerId','')::uuid;
  if aid is not null and (cid is null or not exists(select 1 from public.agency_customers where id=cid and agency_id=aid)) then raise exception 'Select a customer belonging to your agency.'; end if;
  if aid is null and cid is not null then raise exception 'Agency customer access denied.'; end if;
  n:=jsonb_array_length(party->'pilgrims');
  if exists(select 1 from public.umrah_package_pricing where package_id=p.id) then
   select price into rate from public.umrah_package_pricing where package_id=p.id and sharing=(party->>'roomSharing')::int;
   if rate is null then raise exception 'Select an offered room sharing option.'; end if;
  else rate:=coalesce(d.price_override,p.base_price); end if;
  net:=rate*n; markup:=0;
  if aid is not null then
   select * into rule from public.agency_markups where agency_id=aid and (item_type='umrah' or item_type is null) order by item_type nulls last limit 1;
   if found then markup:=round(case when rule.markup_type='percent' then net*rule.value/100 else rule.value end,2); end if;
  end if;
  insert into public.umrah_pool_requests(submission_id,departure_id,customer_id,booked_by,agency_id,agency_customer_id,num_pilgrims,room_sharing,special_requests,currency,unit_price,subtotal,markup_amount,total,quote_snapshot)
  values(sub.id,d.id,uid,uid,aid,cid,n,nullif(party->>'roomSharing','')::smallint,left(coalesce(party->>'specialRequests',''),2000),p.currency,rate,net,markup,net+markup,
   jsonb_build_object('packageName',p.name,'departureDate',d.departure_date,'returnDate',d.return_date,'terms',d.request_terms,'includes',p.includes,'accommodation',p.accommodation_details,'meals',p.meals_note,'flights',p.flight_details,'transport',p.transport_details,'tax',0,'fees',0)) returning id into rid;
  for traveler in select value from jsonb_array_elements(party->'pilgrims') loop
   insert into public.umrah_pool_request_travelers(request_id,full_name,gender,date_of_birth,nationality,passport_number,passport_expiry,mahram_name,mahram_relation)
   values(rid,btrim(traveler->>'full_name'),(traveler->>'gender')::public.pilgrim_gender,nullif(traveler->>'date_of_birth','')::date,traveler->>'nationality',traveler->>'passport_number',nullif(traveler->>'passport_expiry','')::date,traveler->>'mahram_name',traveler->>'mahram_relation');
  end loop;
  perform public.queue_umrah_pool_notice(rid,'received');
 end loop;
 if d.formation_status='forming' and (select booked_seats=total_seats from public.umrah_package_departures where id=d.id) then
  update public.umrah_package_departures set formation_status='activation_pending' where id=d.id;
  insert into public.umrah_pool_events(departure_id,kind,event_key,actor_id) values(d.id,'activate',d.id::text||':activate',uid) on conflict(event_key) do update set processed_at=null,last_error=null;
 end if;
 return (select jsonb_agg(jsonb_build_object('id',id,'reference',reference) order by created_at,id) from public.umrah_pool_requests where submission_id=sub.id);
end $$;
revoke all on function public.submit_umrah_pool_requests(uuid,uuid,jsonb,boolean) from public,anon;
grant execute on function public.submit_umrah_pool_requests(uuid,uuid,jsonb,boolean) to authenticated;
