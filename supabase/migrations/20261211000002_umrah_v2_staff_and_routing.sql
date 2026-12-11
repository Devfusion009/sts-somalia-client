-- Umrah v2: setter staff role, persisted booking channel and ownership,
-- explicit booking context at submission.
--
-- Channel and fulfillment owner are decided once, on the server, when a
-- request is submitted. They are copied to the booking at activation and
-- never re-derived from pool audience, the viewer, or a person's role.

-- ----------------------------------------------------------------------------
-- 1. Platform staff roles (separate from profiles.role and is_platform_admin)
-- ----------------------------------------------------------------------------
create table public.platform_staff_roles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id),
  role_code text not null check (role_code in ('umrah_setter')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  granted_by uuid not null references public.profiles (id),
  granted_at timestamptz not null default now(),
  revoked_by uuid references public.profiles (id),
  revoked_at timestamptz,
  revoke_reason text,
  check ((status = 'active' and revoked_at is null) or (status = 'revoked' and revoked_at is not null))
);
create unique index platform_staff_roles_one_active on public.platform_staff_roles (profile_id, role_code) where status = 'active';

alter table public.platform_staff_roles enable row level security;
revoke all on public.platform_staff_roles from anon, authenticated;
grant select on public.platform_staff_roles to authenticated;
grant all on public.platform_staff_roles to service_role;
create policy "platform_staff_roles: admin or self" on public.platform_staff_roles for select to authenticated
  using ((select public.is_admin()) or profile_id = (select auth.uid()));

create function public.has_staff_role(p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_staff_roles
                  where profile_id = auth.uid() and role_code = p_role and status = 'active');
$$;
revoke all on function public.has_staff_role(text) from public, anon;
grant execute on function public.has_staff_role(text) to authenticated, service_role;

create function public.admin_grant_staff_role(p_profile uuid, p_role text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  if p_role not in ('umrah_setter') then raise exception 'Choose a staff role.' using detail = 'INVALID_ROLE'; end if;
  if not exists (select 1 from public.profiles where id = p_profile) then raise exception 'User not found.' using detail = 'NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended('staff_role:' || p_profile::text || p_role, 0));
  select id into v_id from public.platform_staff_roles where profile_id = p_profile and role_code = p_role and status = 'active';
  if v_id is not null then return v_id; end if;
  insert into public.platform_staff_roles (profile_id, role_code, granted_by) values (p_profile, p_role, auth.uid()) returning id into v_id;
  insert into public.notifications (profile_id, type, title, body, data)
  values (p_profile, 'umrah_setter_granted', 'Umrah setter access', 'You can now work assigned Umrah bookings.',
          jsonb_build_object('href', '/umrah-setter'));
  return v_id;
end $$;
revoke all on function public.admin_grant_staff_role(uuid, text) from public, anon;
grant execute on function public.admin_grant_staff_role(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Channel and ownership on requests and bookings
-- ----------------------------------------------------------------------------
alter table public.umrah_pool_requests
  add column if not exists channel text check (channel in ('direct', 'agency')),
  add column if not exists fulfillment_owner_type text check (fulfillment_owner_type in ('sts', 'agency'));

alter table public.umrah_bookings
  add column if not exists channel text check (channel in ('direct', 'agency')),
  add column if not exists fulfillment_owner_type text check (fulfillment_owner_type in ('sts', 'agency')),
  add column if not exists package_version_id uuid references public.umrah_package_versions (id),
  add column if not exists current_version_id uuid references public.umrah_package_versions (id);

-- Backfill only what the data proves: an agency request whose customer
-- belongs to that agency, or a request with no agency. Anything else stays
-- null for an explicit decision.
update public.umrah_pool_requests r set channel = 'direct', fulfillment_owner_type = 'sts'
 where r.channel is null and r.agency_id is null and r.agency_customer_id is null;
update public.umrah_pool_requests r set channel = 'agency', fulfillment_owner_type = 'agency'
 where r.channel is null and r.agency_id is not null
   and exists (select 1 from public.agency_customers c where c.id = r.agency_customer_id and c.agency_id = r.agency_id);
update public.umrah_bookings b set channel = r.channel, fulfillment_owner_type = r.fulfillment_owner_type
  from public.umrah_pool_requests r
 where r.id = b.pool_request_id and b.channel is null and r.channel is not null
   and r.agency_id is not distinct from b.agency_id;

alter table public.umrah_pool_requests add constraint umrah_pool_requests_channel_owner check (
  (channel is null and fulfillment_owner_type is null)
  or (channel = 'direct' and agency_id is null and fulfillment_owner_type = 'sts')
  or (channel = 'agency' and agency_id is not null and fulfillment_owner_type = 'agency'));
alter table public.umrah_bookings add constraint umrah_bookings_channel_owner check (
  (channel is null and fulfillment_owner_type is null)
  or (channel = 'direct' and agency_id is null and fulfillment_owner_type = 'sts')
  or (channel = 'agency' and agency_id is not null and fulfillment_owner_type = 'agency'));

create index if not exists umrah_bookings_version_idx on public.umrah_bookings (package_version_id) where package_version_id is not null;

-- Persisted ownership never changes after it is set. The current version
-- moves only through an applied amendment.
create function public.protect_umrah_ownership() returns trigger
language plpgsql set search_path = public as $$
begin
  if (old.channel is not null and new.channel is distinct from old.channel)
     or (old.fulfillment_owner_type is not null and new.fulfillment_owner_type is distinct from old.fulfillment_owner_type)
     or (old.package_version_id is not null and new.package_version_id is distinct from old.package_version_id) then
    raise exception 'Booking ownership is locked.';
  end if;
  if old.current_version_id is not null and new.current_version_id is distinct from old.current_version_id
     and coalesce(current_setting('sts.umrah_amendment', true), '') = '' then
    raise exception 'The accepted offer changes only through an amendment.';
  end if;
  return new;
end $$;
create trigger protect_umrah_request_ownership before update on public.umrah_pool_requests
  for each row execute function public.protect_umrah_ownership();
create trigger protect_umrah_booking_ownership before update on public.umrah_bookings
  for each row execute function public.protect_umrah_ownership();

-- ----------------------------------------------------------------------------
-- 3. Admin alerts
-- ----------------------------------------------------------------------------
create function public._notify_platform_admins(p_type text, p_title text, p_body text, p_data jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (profile_id, type, title, body, data)
  select p.id, p_type, p_title, p_body, p_data from public.profiles p where p.is_platform_admin;
$$;
revoke all on function public._notify_platform_admins(text, text, text, jsonb) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Submission with an explicit, server-validated booking context
-- ----------------------------------------------------------------------------
create function public.submit_umrah_pool_requests_v2(
  p_departure_id uuid, p_key uuid, p_parties jsonb, p_terms_accepted boolean,
  p_context text, p_agency_id uuid default null, p_version_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  d public.umrah_package_departures; p public.umrah_packages;
  sub public.umrah_pool_submissions; party jsonb; traveler jsonb;
  aid uuid; cid uuid; rid uuid; rate numeric; net numeric; markup numeric; rule record;
  total_n int := 0; n int; payload jsonb; v_no integer;
begin
  if uid is null then raise exception 'Sign in to request places.' using detail = 'AUTH_REQUIRED'; end if;
  if p_context is null or p_context not in ('direct', 'agency') then raise exception 'Select who this request is for.' using detail = 'INVALID_CONTEXT'; end if;
  if p_key is null or p_terms_accepted is distinct from true or jsonb_typeof(p_parties) is distinct from 'array'
     or jsonb_array_length(p_parties) not between 1 and 60 then
    raise exception 'Complete the request and accept the terms.' using detail = 'INVALID_REQUEST';
  end if;
  payload := jsonb_build_object('departure', p_departure_id, 'parties', p_parties, 'context', p_context, 'agency', p_agency_id, 'version', p_version_id);
  perform pg_advisory_xact_lock(hashtextextended(uid::text || p_key::text, 0));
  select * into sub from public.umrah_pool_submissions where actor_id = uid and idempotency_key = p_key;
  if found then
    if sub.payload <> payload then raise exception 'This request key was already used with different details.' using detail = 'IDEMPOTENCY_CONFLICT'; end if;
    return (select jsonb_agg(jsonb_build_object('id', id, 'reference', reference) order by created_at, id) from public.umrah_pool_requests where submission_id = sub.id);
  end if;
  if not coalesce((select value = 'true'::jsonb from public.platform_settings where key = 'umrah_request_pools_enabled'), false) then
    raise exception 'New pool requests are paused.' using detail = 'POOL_CLOSED';
  end if;
  select * into d from public.umrah_package_departures where id = p_departure_id for update;
  select * into p from public.umrah_packages where id = d.package_id for share;
  if d.id is null or d.booking_mode <> 'request_then_pay' or p.status <> 'published' or p.package_type <> 'group' or d.status <> 'open' then
    raise exception 'This pool is not accepting requests.' using detail = 'POOL_CLOSED';
  end if;
  if d.offer_model = 'legacy' and not p.public_setup_complete then
    raise exception 'This pool is not accepting requests.' using detail = 'POOL_CLOSED';
  end if;
  if d.offer_model = 'versioned' then
    if d.version_id is null then raise exception 'This pool is not accepting requests.' using detail = 'POOL_CLOSED'; end if;
    if p_version_id is distinct from d.version_id then raise exception 'This offer was updated. Review it and submit again.' using detail = 'VERSION_CHANGED'; end if;
  end if;
  if not ((d.formation_status = 'forming' and now() < d.formation_closes_at)
          or (d.formation_status = 'payment_open' and d.replacement_sales_open and now() + d.payment_window_hours * interval '1 hour' <= d.payment_cutoff_at)) then
    if d.formation_status in ('activation_pending', 'payment_open', 'ready') then
      raise exception 'This group is full.' using detail = 'POOL_FULL';
    end if;
    raise exception 'Requests for this pool are closed.' using detail = 'POOL_CLOSED';
  end if;

  if p_context = 'direct' then
    if p_agency_id is not null then raise exception 'Select who this request is for.' using detail = 'INVALID_CONTEXT'; end if;
    if (d.offer_model = 'versioned' and not d.direct_enrollment) or (d.offer_model = 'legacy' and p.pool_visibility = 'private') then
      raise exception 'This Umrah pool is reserved for selected agencies.' using detail = 'AGENCY_NOT_ELIGIBLE';
    end if;
    if jsonb_array_length(p_parties) <> 1 then raise exception 'Submit one party.' using detail = 'INVALID_REQUEST'; end if;
    aid := null;
  else
    if p_agency_id is null then raise exception 'Select the agency.' using detail = 'INVALID_CONTEXT'; end if;
    if not public.is_agency_booker(p_agency_id) then raise exception 'Only agency booking staff can request places.' using detail = 'AGENCY_ACCESS_DENIED'; end if;
    if not public.umrah_agency_eligible(d.id, p_agency_id) then
      raise exception 'Your agency cannot book this pool.' using detail = 'AGENCY_NOT_ELIGIBLE';
    end if;
    aid := p_agency_id;
  end if;

  for party in select value from jsonb_array_elements(p_parties) loop
    if jsonb_typeof(party->'pilgrims') is distinct from 'array' then raise exception 'Add the travelers.' using detail = 'INVALID_REQUEST'; end if;
    n := jsonb_array_length(party->'pilgrims');
    if n not between 1 and 60 then raise exception 'Choose 1 to 60 pilgrims.' using detail = 'INVALID_REQUEST'; end if;
    total_n := total_n + n;
  end loop;
  if total_n > d.total_seats - d.booked_seats - d.offline_seats then
    raise exception 'Not enough places remain in this pool.' using detail = 'POOL_FULL';
  end if;

  insert into public.umrah_pool_submissions (actor_id, idempotency_key, departure_id, payload) values (uid, p_key, d.id, payload) returning * into sub;
  select version_no into v_no from public.umrah_package_versions where id = d.version_id;

  for party in select value from jsonb_array_elements(p_parties) loop
    cid := nullif(party->>'agencyCustomerId', '')::uuid;
    if aid is not null and (cid is null or not exists (select 1 from public.agency_customers where id = cid and agency_id = aid)) then
      raise exception 'Select a customer belonging to your agency.' using detail = 'CUSTOMER_NOT_IN_AGENCY';
    end if;
    if aid is null and cid is not null then raise exception 'Agency customer access denied.' using detail = 'INVALID_CONTEXT'; end if;
    n := jsonb_array_length(party->'pilgrims');
    if exists (select 1 from public.umrah_package_pricing where package_id = p.id) then
      select price into rate from public.umrah_package_pricing where package_id = p.id and sharing = (party->>'roomSharing')::int;
      if rate is null then raise exception 'Select an offered room sharing option.' using detail = 'INVALID_REQUEST'; end if;
    else
      rate := coalesce(d.price_override, p.base_price);
    end if;
    net := rate * n; markup := 0;
    if aid is not null then
      select * into rule from public.agency_markups where agency_id = aid and (item_type = 'umrah' or item_type is null) order by item_type nulls last limit 1;
      if found then markup := round(case when rule.markup_type = 'percent' then net * rule.value / 100 else rule.value end, 2); end if;
    end if;
    begin
      insert into public.umrah_pool_requests (submission_id, departure_id, customer_id, booked_by, agency_id, agency_customer_id, num_pilgrims, room_sharing,
        special_requests, currency, unit_price, subtotal, markup_amount, total, quote_snapshot, channel, fulfillment_owner_type, package_version_id, current_version_id)
      values (sub.id, d.id, uid, uid, aid, cid, n, nullif(party->>'roomSharing', '')::smallint, left(coalesce(party->>'specialRequests', ''), 2000),
        p.currency, rate, net, markup, net + markup,
        jsonb_build_object('packageName', p.name, 'departureDate', d.departure_date, 'returnDate', d.return_date, 'terms', d.request_terms,
          'includes', p.includes, 'accommodation', p.accommodation_details, 'meals', p.meals_note, 'flights', p.flight_details,
          'transport', p.transport_details, 'tax', 0, 'fees', 0, 'versionId', d.version_id, 'versionNo', v_no),
        case when aid is null then 'direct' else 'agency' end,
        case when aid is null then 'sts' else 'agency' end,
        d.version_id, d.version_id)
      returning id into rid;
    exception when unique_violation then
      raise exception 'This customer already has a request in this pool.' using detail = 'DUPLICATE_REQUEST';
    end;
    for traveler in select value from jsonb_array_elements(party->'pilgrims') loop
      insert into public.umrah_pool_request_travelers (request_id, full_name, gender, date_of_birth, nationality, passport_number, passport_expiry, mahram_name, mahram_relation)
      values (rid, btrim(traveler->>'full_name'), (traveler->>'gender')::public.pilgrim_gender, nullif(traveler->>'date_of_birth', '')::date,
        traveler->>'nationality', traveler->>'passport_number', nullif(traveler->>'passport_expiry', '')::date, traveler->>'mahram_name', traveler->>'mahram_relation');
    end loop;
    perform public.queue_umrah_pool_notice(rid, 'received');
  end loop;

  if d.formation_status = 'forming' and (select booked_seats = total_seats from public.umrah_package_departures where id = d.id) then
    update public.umrah_package_departures
       set formation_status = 'activation_pending',
           confirmation_deadline = payment_cutoff_at - payment_window_hours * interval '1 hour'
     where id = d.id;
    insert into public.umrah_pool_events (departure_id, kind, event_key, actor_id) values (d.id, 'activate', d.id::text || ':activate', uid)
      on conflict (event_key) do update set processed_at = null, last_error = null;
    perform public._notify_platform_admins('umrah_pool_full', 'Pool ready for confirmation',
      p.name || ' — ' || to_char(d.departure_date, 'DD Mon YYYY'),
      jsonb_build_object('href', '/admin/umrah/pool/' || d.package_id, 'departure_id', d.id));
  end if;
  return (select jsonb_agg(jsonb_build_object('id', id, 'reference', reference) order by created_at, id) from public.umrah_pool_requests where submission_id = sub.id);
end $$;
revoke all on function public.submit_umrah_pool_requests_v2(uuid, uuid, jsonb, boolean, text, uuid, uuid) from public, anon;
grant execute on function public.submit_umrah_pool_requests_v2(uuid, uuid, jsonb, boolean, text, uuid, uuid) to authenticated;

-- Older clients: context is inferred only when it is unambiguous.
create or replace function public.submit_umrah_pool_requests(p_departure_id uuid, p_key uuid, p_parties jsonb, p_terms_accepted boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare agencies uuid[]; has_customer boolean; v_version uuid;
begin
  select coalesce(array_agg(agency_id), '{}') into agencies from public.agency_members
   where profile_id = auth.uid() and status = 'active' and role_in_agency in ('owner', 'admin', 'booking_staff');
  has_customer := jsonb_typeof(p_parties) = 'array' and exists (select 1 from jsonb_array_elements(p_parties) x where coalesce(x->>'agencyCustomerId', '') <> '');
  select version_id into v_version from public.umrah_package_departures where id = p_departure_id;
  if not has_customer then
    return public.submit_umrah_pool_requests_v2(p_departure_id, p_key, p_parties, p_terms_accepted, 'direct', null, v_version);
  end if;
  if cardinality(agencies) <> 1 then
    raise exception 'Select the agency for this request.' using detail = 'INVALID_CONTEXT';
  end if;
  return public.submit_umrah_pool_requests_v2(p_departure_id, p_key, p_parties, p_terms_accepted, 'agency', agencies[1], v_version);
end $$;

-- ----------------------------------------------------------------------------
-- 5. Activation copies channel, owner and version to the booking
-- ----------------------------------------------------------------------------
create or replace function public.activate_umrah_pool_request(p_request uuid, p_due timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare r public.umrah_pool_requests; d public.umrah_package_departures; bid uuid; oid uuid;
begin
  select * into r from public.umrah_pool_requests where id = p_request for update;
  if r.status <> 'requested' then return; end if;
  select * into d from public.umrah_package_departures where id = r.departure_id;
  if d.formation_status not in ('activation_pending', 'payment_open') or p_due > d.payment_cutoff_at or p_due <= now() then
    raise exception 'Pool activation is not ready.';
  end if;
  insert into public.umrah_bookings (package_id, departure_id, customer_id, booked_by, agency_id, num_pilgrims, total_price, currency, room_sharing,
    special_requests, pool_request_id, channel, fulfillment_owner_type, package_version_id, current_version_id)
  values (d.package_id, d.id, r.customer_id, r.booked_by, r.agency_id, r.num_pilgrims, r.subtotal, r.currency, r.room_sharing,
    r.special_requests, r.id, r.channel, r.fulfillment_owner_type, r.package_version_id, r.current_version_id)
  returning id into bid;
  insert into public.umrah_pilgrims (booking_id, full_name, gender, date_of_birth, nationality, passport_number, passport_expiry, mahram_name, mahram_relation)
  select bid, full_name, gender, date_of_birth, nationality, passport_number, passport_expiry, mahram_name, mahram_relation
    from public.umrah_pool_request_travelers where request_id = r.id;
  insert into public.orders (customer_id, booked_by, agency_id, agency_customer_id, currency, subtotal, markup_amount, total)
  values (r.customer_id, r.booked_by, r.agency_id, r.agency_customer_id, r.currency, r.subtotal, r.markup_amount, r.total) returning id into oid;
  insert into public.order_items (order_id, item_type, umrah_booking_id, unit_price, quantity, total_price) values (oid, 'umrah', bid, r.subtotal, 1, r.subtotal);
  update public.orders set balance_due_at = (p_due at time zone 'Africa/Mogadishu')::date, min_first_payment = r.total where id = oid;
  update public.umrah_pool_requests set status = 'payment_due', booking_id = bid, order_id = oid, payment_due_at = p_due where id = r.id;
  perform public.queue_umrah_pool_notice(r.id, 'payment_due');
end $$;
revoke all on function public.activate_umrah_pool_request(uuid, timestamptz) from public, anon, authenticated;
