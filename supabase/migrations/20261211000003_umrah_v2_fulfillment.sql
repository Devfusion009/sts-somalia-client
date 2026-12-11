-- Umrah v2 fulfillment: one case per paid versioned booking, owned by STS
-- (setter workflow, admin review) or by the booking agency (agency workflow,
-- agency review). Final travel confirmation is derived from an approved case
-- whose evidence passes the readiness gate.
--
-- Lock order for every command here: umrah_bookings -> umrah_fulfillment_cases.
-- Cancellation already holds the booking row when its trigger reaches the
-- case, so the two paths cannot deadlock.

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------
create table public.umrah_fulfillment_cases (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.umrah_bookings (id),
  departure_id uuid not null references public.umrah_package_departures (id),
  version_id uuid not null references public.umrah_package_versions (id),
  owner_type text not null check (owner_type in ('sts', 'agency')),
  agency_id uuid references public.agencies (id),
  status text not null check (status in ('unassigned', 'assigned', 'queued', 'in_progress', 'submitted_for_review',
                                          'changes_requested', 'approved', 'blocked', 'cancelled')),
  revision integer not null default 0,
  due_at timestamptz,
  exception_open boolean not null default false,
  blocker_summary text,
  review_note text,
  submitted_at timestamptz,
  submitted_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  approved_at timestamptz,
  approved_by uuid references public.profiles (id),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((owner_type = 'sts' and agency_id is null and status <> 'queued')
      or (owner_type = 'agency' and agency_id is not null and status not in ('unassigned', 'assigned')))
);
create index umrah_cases_owner_status_idx on public.umrah_fulfillment_cases (owner_type, status, created_at);
create index umrah_cases_agency_idx on public.umrah_fulfillment_cases (agency_id, status) where agency_id is not null;
create index umrah_cases_departure_idx on public.umrah_fulfillment_cases (departure_id);

create table public.umrah_setter_assignments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.umrah_fulfillment_cases (id),
  setter_id uuid not null references public.profiles (id),
  assigned_by uuid not null references public.profiles (id),
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  ended_by uuid references public.profiles (id),
  end_reason text check (end_reason in ('reassigned', 'revoked', 'case_closed')),
  check ((ended_at is null and end_reason is null) or (ended_at is not null and end_reason is not null))
);
create unique index umrah_setter_one_active on public.umrah_setter_assignments (case_id) where ended_at is null;
create index umrah_setter_active_by_setter on public.umrah_setter_assignments (setter_id) where ended_at is null;

create table public.umrah_fulfillment_items (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.umrah_fulfillment_cases (id),
  booking_id uuid not null references public.umrah_bookings (id),
  service_key text not null,
  kind text not null check (kind in ('outbound_flight', 'return_flight', 'hotel_stay', 'transfer', 'visa', 'insurance', 'other')),
  required boolean not null default false,
  title text not null check (length(btrim(title)) between 2 and 200),
  status text not null default 'pending' check (status in ('pending', 'arranging', 'reserved', 'confirmed', 'failed', 'unknown', 'cancelled')),
  supplier_name text,
  property_name text,
  confirmation_ref text,
  service_date date,
  end_date date,
  nights smallint check (nights between 0 and 120),
  starts_at timestamptz,
  ends_at timestamptz,
  origin text,
  destination text,
  origin_tz text,
  destination_tz text,
  carrier text,
  flight_number text,
  vehicle_type text,
  vehicle_count smallint check (vehicle_count between 1 and 50),
  seat_capacity smallint check (seat_capacity between 1 and 120),
  luggage_capacity smallint check (luggage_capacity between 0 and 400),
  room_count smallint check (room_count between 1 and 60),
  cost_amount numeric(12, 2) check (cost_amount >= 0),
  cost_currency text check (cost_currency ~ '^[A-Z]{3}$'),
  notes text,
  revision integer not null default 0,
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, service_key),
  check (end_date is null or service_date is null or end_date >= service_date),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
create index umrah_items_booking_idx on public.umrah_fulfillment_items (booking_id);

create table public.umrah_fulfillment_item_pilgrims (
  item_id uuid not null references public.umrah_fulfillment_items (id) on delete cascade,
  pilgrim_id uuid not null references public.umrah_pilgrims (id),
  booking_id uuid not null references public.umrah_bookings (id),
  ticket_number text,
  room_label text,
  primary key (item_id, pilgrim_id)
);
create index umrah_item_pilgrims_pilgrim_idx on public.umrah_fulfillment_item_pilgrims (pilgrim_id);

create function public.guard_umrah_item_pilgrim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.umrah_fulfillment_items i where i.id = new.item_id and i.booking_id = new.booking_id)
     or not exists (select 1 from public.umrah_pilgrims p where p.id = new.pilgrim_id and p.booking_id = new.booking_id) then
    raise exception 'The pilgrim is not on this booking.';
  end if;
  return new;
end $$;
create trigger guard_umrah_item_pilgrim before insert or update on public.umrah_fulfillment_item_pilgrims
  for each row execute function public.guard_umrah_item_pilgrim();

create table public.umrah_fulfillment_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.umrah_fulfillment_cases (id),
  booking_id uuid not null references public.umrah_bookings (id),
  actor_id uuid references public.profiles (id),
  event_type text not null,
  event_key text not null unique,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index umrah_case_events_case_idx on public.umrah_fulfillment_events (case_id, created_at desc);

create table public.umrah_supplier_payables (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.umrah_fulfillment_cases (id),
  item_id uuid not null references public.umrah_fulfillment_items (id),
  booking_id uuid not null references public.umrah_bookings (id),
  payee_kind text not null check (payee_kind in ('supplier', 'agency_reimbursement')),
  payee_name text not null check (length(btrim(payee_name)) between 2 and 160),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  supplier_reference text not null check (length(btrim(supplier_reference)) between 2 and 120),
  invoice_document_id uuid,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected', 'settled', 'cancelled')),
  over_budget boolean not null default false,
  idempotency_key uuid not null,
  submitted_by uuid not null references public.profiles (id),
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decision_note text,
  settled_by uuid references public.profiles (id),
  settled_at timestamptz,
  settlement_reference text,
  unique (submitted_by, idempotency_key)
);
create unique index umrah_payables_settlement_ref on public.umrah_supplier_payables (settlement_reference) where settlement_reference is not null;
create unique index umrah_payables_one_active_ref on public.umrah_supplier_payables (item_id, lower(btrim(supplier_reference)))
  where status in ('submitted', 'approved', 'settled');
create index umrah_payables_status_idx on public.umrah_supplier_payables (status, submitted_at);

-- Evidence and release on the existing documents table.
alter table public.umrah_booking_documents drop constraint if exists umrah_booking_documents_doc_type_check;
alter table public.umrah_booking_documents add constraint umrah_booking_documents_doc_type_check
  check (doc_type in ('visa', 'e_ticket', 'hotel_voucher', 'itinerary', 'insurance', 'other',
                      'passport_copy', 'photo', 'vaccination', 'national_id', 'transfer_voucher', 'supplier_invoice'));
alter table public.umrah_booking_documents
  add column if not exists fulfillment_item_id uuid references public.umrah_fulfillment_items (id),
  add column if not exists visibility text not null default 'customer' check (visibility in ('customer', 'internal')),
  add column if not exists released_at timestamptz;
alter table public.umrah_booking_documents add constraint umrah_documents_invoice_internal
  check (doc_type <> 'supplier_invoice' or visibility = 'internal');
create index if not exists umrah_documents_item_idx on public.umrah_booking_documents (fulfillment_item_id) where fulfillment_item_id is not null;
alter table public.umrah_supplier_payables add constraint umrah_payables_invoice_fk
  foreign key (invoice_document_id) references public.umrah_booking_documents (id);

-- ----------------------------------------------------------------------------
-- 2. Authorization helpers (resolved at operation time)
-- ----------------------------------------------------------------------------
create function public.is_current_umrah_setter(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_staff_role('umrah_setter') and exists (
    select 1 from public.umrah_fulfillment_cases c
      join public.umrah_setter_assignments a on a.case_id = c.id and a.ended_at is null
     where c.id = p_case and c.owner_type = 'sts' and a.setter_id = auth.uid() and c.status <> 'cancelled');
$$;

create function public.is_umrah_setter_for_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_staff_role('umrah_setter') and exists (
    select 1 from public.umrah_fulfillment_cases c
      join public.umrah_setter_assignments a on a.case_id = c.id and a.ended_at is null
     where c.booking_id = p_booking and c.owner_type = 'sts' and a.setter_id = auth.uid() and c.status <> 'cancelled');
$$;

create function public.can_read_umrah_case(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_current_umrah_setter(p_case) or exists (
    select 1 from public.umrah_fulfillment_cases c where c.id = p_case and c.owner_type = 'agency' and public.is_agency_member(c.agency_id));
$$;

create function public.can_work_umrah_case(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_current_umrah_setter(p_case) or exists (
    select 1 from public.umrah_fulfillment_cases c where c.id = p_case and c.owner_type = 'agency' and public.is_agency_booker(c.agency_id));
$$;

create function public.can_approve_umrah_case(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.umrah_fulfillment_cases c where c.id = p_case and (
      (c.owner_type = 'sts' and public.is_admin())
      or (c.owner_type = 'agency' and public.is_agency_owner_or_admin(c.agency_id))));
$$;

revoke all on function public.is_current_umrah_setter(uuid), public.is_umrah_setter_for_booking(uuid),
  public.can_read_umrah_case(uuid), public.can_work_umrah_case(uuid), public.can_approve_umrah_case(uuid) from public, anon;
grant execute on function public.is_current_umrah_setter(uuid), public.is_umrah_setter_for_booking(uuid),
  public.can_read_umrah_case(uuid), public.can_work_umrah_case(uuid), public.can_approve_umrah_case(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. RLS. No direct writes: every change goes through a command below.
-- ----------------------------------------------------------------------------
alter table public.umrah_fulfillment_cases enable row level security;
alter table public.umrah_setter_assignments enable row level security;
alter table public.umrah_fulfillment_items enable row level security;
alter table public.umrah_fulfillment_item_pilgrims enable row level security;
alter table public.umrah_fulfillment_events enable row level security;
alter table public.umrah_supplier_payables enable row level security;
revoke all on public.umrah_fulfillment_cases, public.umrah_setter_assignments, public.umrah_fulfillment_items,
  public.umrah_fulfillment_item_pilgrims, public.umrah_fulfillment_events, public.umrah_supplier_payables from anon, authenticated;
grant select on public.umrah_fulfillment_cases, public.umrah_setter_assignments, public.umrah_fulfillment_items,
  public.umrah_fulfillment_item_pilgrims, public.umrah_fulfillment_events, public.umrah_supplier_payables to authenticated;
grant all on public.umrah_fulfillment_cases, public.umrah_setter_assignments, public.umrah_fulfillment_items,
  public.umrah_fulfillment_item_pilgrims, public.umrah_fulfillment_events, public.umrah_supplier_payables to service_role;

create policy "umrah_cases: scoped read" on public.umrah_fulfillment_cases for select to authenticated
  using (public.can_read_umrah_case(id));
create policy "umrah_setter_assignments: scoped read" on public.umrah_setter_assignments for select to authenticated
  using ((select public.is_admin()) or (setter_id = (select auth.uid()) and ended_at is null and public.has_staff_role('umrah_setter')));
create policy "umrah_items: scoped read" on public.umrah_fulfillment_items for select to authenticated
  using (public.can_read_umrah_case(case_id));
create policy "umrah_item_pilgrims: scoped read" on public.umrah_fulfillment_item_pilgrims for select to authenticated
  using (exists (select 1 from public.umrah_fulfillment_items i where i.id = item_id and public.can_read_umrah_case(i.case_id)));
create policy "umrah_case_events: scoped read" on public.umrah_fulfillment_events for select to authenticated
  using (public.can_read_umrah_case(case_id));
create policy "umrah_payables: scoped read" on public.umrah_supplier_payables for select to authenticated
  using (public.can_read_umrah_case(case_id));

-- Assigned setters read only their booking, its pilgrims and its documents.
create policy "umrah_bookings: assigned setter reads" on public.umrah_bookings for select to authenticated
  using (public.is_umrah_setter_for_booking(id));
create policy "umrah_pilgrims: assigned setter reads" on public.umrah_pilgrims for select to authenticated
  using (public.is_umrah_setter_for_booking(booking_id));
create policy "umrah_booking_documents: assigned setter reads" on public.umrah_booking_documents for select to authenticated
  using (public.is_umrah_setter_for_booking(booking_id));
create policy "umrah_versions: case readers" on public.umrah_package_versions for select to authenticated
  using (exists (select 1 from public.umrah_fulfillment_cases c where c.version_id = umrah_package_versions.id and public.can_read_umrah_case(c.id)));

-- Customers see only customer-visible documents, and fulfillment evidence
-- only after release. The booking agency (the operational owner of its own
-- bookings) sees all of its bookings' documents.
drop policy if exists "umrah_booking_documents: read via parent booking" on public.umrah_booking_documents;
create policy "umrah_booking_documents: read via parent booking"
  on public.umrah_booking_documents for select to authenticated
  using (
    exists (
      select 1 from public.umrah_bookings b
      where b.id = umrah_booking_documents.booking_id
        and (b.agency_id = any ((select public.my_agency_ids())::uuid[])
             or ((b.customer_id = (select auth.uid()) or b.booked_by = (select auth.uid()))
                 and umrah_booking_documents.visibility = 'customer'
                 and (umrah_booking_documents.fulfillment_item_id is null or umrah_booking_documents.released_at is not null)))
    )
    and public.umrah_document_released(booking_id, doc_type, source)
  );

create function public.umrah_storage_object_readable(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_booking uuid; doc public.umrah_booking_documents; b public.umrah_bookings;
begin
  if public.is_admin() then return true; end if;
  begin
    v_booking := split_part(p_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  select * into b from public.umrah_bookings where id = v_booking;
  if not found then return false; end if;
  select * into doc from public.umrah_booking_documents where storage_path = p_name limit 1;
  if public.is_umrah_setter_for_booking(v_booking) then return true; end if;
  if b.agency_id is not null and b.agency_id = any (public.my_agency_ids()) then
    return doc.id is null or public.umrah_document_released(doc.booking_id, doc.doc_type, doc.source);
  end if;
  if b.customer_id = auth.uid() or b.booked_by = auth.uid() then
    if doc.id is null then return split_part(p_name, '/', 2) = 'customer'; end if;
    return doc.visibility = 'customer' and (doc.fulfillment_item_id is null or doc.released_at is not null)
      and public.umrah_document_released(doc.booking_id, doc.doc_type, doc.source);
  end if;
  return false;
end $$;
revoke all on function public.umrah_storage_object_readable(text) from public, anon;
grant execute on function public.umrah_storage_object_readable(text) to authenticated;

drop policy if exists "umrah_documents_bucket: read via booking access" on storage.objects;
create policy "umrah_documents_bucket: read via booking access" on storage.objects for select to authenticated
  using (bucket_id = 'umrah-documents' and public.umrah_storage_object_readable(name));

-- Evidence files: {booking_id}/fulfillment/{item_id}/{file}. Only the current
-- operational owner writes there; released evidence is never removed.
create function public.umrah_evidence_path_writable(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare it public.umrah_fulfillment_items;
begin
  if split_part(p_name, '/', 2) <> 'fulfillment' then return false; end if;
  begin
    select * into it from public.umrah_fulfillment_items where id = split_part(p_name, '/', 3)::uuid;
  exception when others then
    return false;
  end;
  if it.id is null or it.booking_id::text <> split_part(p_name, '/', 1) then return false; end if;
  if not public.can_work_umrah_case(it.case_id) then return false; end if;
  return not exists (select 1 from public.umrah_fulfillment_cases c where c.id = it.case_id and c.status in ('submitted_for_review', 'approved', 'cancelled'))
     and not exists (select 1 from public.umrah_booking_documents d where d.storage_path = p_name and d.released_at is not null);
end $$;
revoke all on function public.umrah_evidence_path_writable(text) from public, anon;
grant execute on function public.umrah_evidence_path_writable(text) to authenticated;

create policy "umrah_documents_bucket: case owner writes evidence" on storage.objects for insert to authenticated
  with check (bucket_id = 'umrah-documents' and public.umrah_evidence_path_writable(name));
create policy "umrah_documents_bucket: case owner removes evidence" on storage.objects for delete to authenticated
  using (bucket_id = 'umrah-documents' and public.umrah_evidence_path_writable(name));

-- Evidence uploads notify at release, not on upload.
create or replace function public.umrah_documents_notify_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare bk public.umrah_bookings; v_order_id uuid; v_label text;
begin
  if new.source <> 'staff' or new.fulfillment_item_id is not null or new.visibility <> 'customer'
     or not public.umrah_document_released(new.booking_id, new.doc_type, new.source) then
    return new;
  end if;
  select * into bk from public.umrah_bookings where id = new.booking_id;
  select o.id into v_order_id from public.order_items oi join public.orders o on o.id = oi.order_id
   where oi.umrah_booking_id = bk.id order by o.created_at desc limit 1;
  v_label := case new.doc_type
    when 'visa' then 'Visa uploaded' when 'e_ticket' then 'E-ticket uploaded' when 'hotel_voucher' then 'Hotel voucher uploaded'
    when 'itinerary' then 'Itinerary uploaded' when 'insurance' then 'Insurance uploaded' else 'Document uploaded' end;
  insert into public.notifications (profile_id, type, title, body, data)
  select distinct r.profile_id, 'umrah_document_added', v_label, new.title,
         jsonb_build_object('bookingId', bk.id, 'orderId', v_order_id, 'documentId', new.id)
  from (select bk.customer_id as profile_id union select bk.booked_by
        union select m.profile_id from public.agency_members m where bk.agency_id is not null and m.agency_id = bk.agency_id and m.status = 'active') r
  where r.profile_id is not null;
  return new;
end $$;

-- ----------------------------------------------------------------------------
-- 4. Events and notifications
-- ----------------------------------------------------------------------------
create function public._umrah_case_event(p_case public.umrah_fulfillment_cases, p_type text, p_key text, p_summary jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.umrah_fulfillment_events (case_id, booking_id, actor_id, event_type, event_key, summary)
  values (p_case.id, p_case.booking_id, auth.uid(), p_type, coalesce(p_key, gen_random_uuid()::text), coalesce(p_summary, '{}'::jsonb))
  on conflict (event_key) do nothing;
  return found;
end $$;

-- Audiences: admins, setter (current), agency_workers (bookers),
-- agency_reviewers (owner/admin). Each recipient gets the link for the
-- portal they work in.
create function public._umrah_case_notify(p_case public.umrah_fulfillment_cases, p_audience text, p_type text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_data jsonb := jsonb_build_object('case_id', p_case.id, 'booking_id', p_case.booking_id);
begin
  if p_audience = 'admins' then
    perform public._notify_platform_admins(p_type, p_title, p_body, v_data || jsonb_build_object('href', '/admin/umrah/fulfillment/' || p_case.id));
  elsif p_audience = 'setter' then
    insert into public.notifications (profile_id, type, title, body, data)
    select a.setter_id, p_type, p_title, p_body, v_data || jsonb_build_object('href', '/umrah-setter/cases/' || p_case.id)
      from public.umrah_setter_assignments a where a.case_id = p_case.id and a.ended_at is null;
  elsif p_audience in ('agency_workers', 'agency_reviewers') and p_case.agency_id is not null then
    insert into public.notifications (profile_id, type, title, body, data)
    select m.profile_id, p_type, p_title, p_body, v_data || jsonb_build_object('href', '/agent/umrah/fulfillment/' || p_case.id)
      from public.agency_members m
     where m.agency_id = p_case.agency_id and m.status = 'active'
       and m.role_in_agency = any (case when p_audience = 'agency_reviewers' then array['owner', 'admin']::public.agency_role[]
                                        else array['owner', 'admin', 'booking_staff']::public.agency_role[] end);
  end if;
end $$;
revoke all on function public._umrah_case_event(public.umrah_fulfillment_cases, text, text, jsonb),
  public._umrah_case_notify(public.umrah_fulfillment_cases, text, text, text, text) from public, anon, authenticated;

create function public._umrah_booking_label(p_booking uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select r.reference from public.umrah_pool_requests r where r.booking_id = p_booking), 'Umrah booking')
      || ' · ' || coalesce((select p.name from public.umrah_bookings b join public.umrah_packages p on p.id = b.package_id where b.id = p_booking), '');
$$;
revoke all on function public._umrah_booking_label(uuid) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Case creation on verified settlement (request reaches 'paid')
-- ----------------------------------------------------------------------------
create function public._create_umrah_fulfillment_case(p_booking uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  b public.umrah_bookings; v public.umrah_package_versions; d public.umrah_package_departures; c public.umrah_fulfillment_cases;
  svc jsonb; f jsonb; t jsonb;
begin
  select * into b from public.umrah_bookings where id = p_booking;
  if b.id is null or b.current_version_id is null or b.fulfillment_owner_type is null then return null; end if;
  select * into v from public.umrah_package_versions where id = b.current_version_id;
  select * into d from public.umrah_package_departures where id = b.departure_id;
  insert into public.umrah_fulfillment_cases (booking_id, departure_id, version_id, owner_type, agency_id, status, due_at)
  values (b.id, b.departure_id, v.id, b.fulfillment_owner_type, b.agency_id,
          case when b.fulfillment_owner_type = 'sts' then 'unassigned' else 'queued' end,
          ((v.snapshot->'departure'->>'departureDate')::date - 7)::timestamp at time zone 'Africa/Mogadishu')
  on conflict (booking_id) do nothing
  returning * into c;
  if c.id is null then
    select id into c.id from public.umrah_fulfillment_cases where booking_id = b.id;
    return c.id;
  end if;

  for svc in select value from jsonb_array_elements(coalesce(v.snapshot->'requiredServices', '[]'::jsonb)) loop
    if svc->>'kind' in ('outbound_flight', 'return_flight') then
      select value into f from jsonb_array_elements(v.snapshot->'flights')
       where value->>'direction' = case when svc->>'kind' = 'outbound_flight' then 'outbound' else 'return' end
       order by (value->>'legNo')::int limit 1;
      insert into public.umrah_fulfillment_items (case_id, booking_id, service_key, kind, required, title, starts_at, ends_at, origin, destination,
        origin_tz, destination_tz, carrier, flight_number, service_date)
      values (c.id, b.id, svc->>'key', svc->>'kind', true, svc->>'title', (f->>'departsAt')::timestamptz, (f->>'arrivesAt')::timestamptz, f->>'origin', f->>'destination',
        f->>'originTz', f->>'destinationTz', f->>'airline', f->>'flightNumber',
        case when svc->>'kind' = 'outbound_flight' then (v.snapshot->'departure'->>'departureDate')::date else (v.snapshot->'departure'->>'returnDate')::date end);
    elsif svc->>'kind' = 'hotel_stay' then
      insert into public.umrah_fulfillment_items (case_id, booking_id, service_key, kind, required, title, property_name, service_date, end_date, nights)
      values (c.id, b.id, svc->>'key', 'hotel_stay', true, svc->>'title', svc->>'propertyName',
        (svc->>'checkIn')::date, (svc->>'checkOut')::date, (svc->>'nights')::smallint);
    elsif svc->>'kind' = 'transfer' then
      select value into t from jsonb_array_elements(v.snapshot->'transfers') where 'transfer:' || (value->>'id') = svc->>'key';
      insert into public.umrah_fulfillment_items (case_id, booking_id, service_key, kind, required, title, service_date, origin, destination,
        vehicle_type, vehicle_count, seat_capacity, luggage_capacity, supplier_name)
      values (c.id, b.id, svc->>'key', 'transfer', true, svc->>'title', (t->>'date')::date, t->>'from', t->>'to',
        t->>'vehicleType', (t->>'vehicleCount')::smallint, (t->>'seatCapacity')::smallint, (t->>'luggageCapacity')::smallint, case when coalesce((t->>'operatorPending')::boolean, false) then null else t->>'operator' end);
    else
      insert into public.umrah_fulfillment_items (case_id, booking_id, service_key, kind, required, title)
      values (c.id, b.id, svc->>'key', svc->>'kind', true, svc->>'title');
    end if;
  end loop;

  perform public._umrah_case_event(c, 'case_created', 'case_created:' || b.id, jsonb_build_object('owner', c.owner_type));
  if c.owner_type = 'sts' then
    perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_unassigned', 'Paid booking ready for assignment', public._umrah_booking_label(b.id));
  else
    perform public._umrah_case_notify(c, 'agency_workers', 'umrah_fulfillment_queued', 'Umrah booking ready to arrange', public._umrah_booking_label(b.id));
  end if;
  return c.id;
end $$;
revoke all on function public._create_umrah_fulfillment_case(uuid) from public, anon, authenticated;

create function public.open_umrah_case_on_paid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' and new.booking_id is not null and new.current_version_id is not null then
    perform public._create_umrah_fulfillment_case(new.booking_id);
  end if;
  return new;
end $$;
create trigger zz_open_umrah_case_on_paid after update of status on public.umrah_pool_requests
  for each row execute function public.open_umrah_case_on_paid();

-- ----------------------------------------------------------------------------
-- 6. Readiness gate. Returns [{code, message, itemId?}]; empty = ready.
-- ----------------------------------------------------------------------------
create function public.umrah_case_readiness(p_case uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c public.umrah_fulfillment_cases; b public.umrah_bookings; v public.umrah_package_versions;
  r public.umrah_pool_requests; ord public.order_status;
  out jsonb := '[]'::jsonb; svc jsonb; it public.umrah_fulfillment_items; pilgrims integer; covered integer; n integer;
begin
  if not public.can_read_umrah_case(p_case) and current_user not in ('postgres', 'service_role') then
    raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED';
  end if;
  select * into c from public.umrah_fulfillment_cases where id = p_case;
  select * into b from public.umrah_bookings where id = c.booking_id;
  select * into v from public.umrah_package_versions where id = c.version_id;
  select * into r from public.umrah_pool_requests where booking_id = b.id;
  select o.status into ord from public.order_items oi join public.orders o on o.id = oi.order_id
   where oi.umrah_booking_id = b.id order by o.created_at desc limit 1;
  select count(*) into pilgrims from public.umrah_pilgrims where booking_id = b.id;

  if b.status in ('cancelled', 'refunded', 'failed') or c.status = 'cancelled' then
    return jsonb_build_array(jsonb_build_object('code', 'BOOKING_CLOSED', 'message', 'This booking is cancelled.'));
  end if;
  if ord is null or ord not in ('paid', 'processing', 'completed') or r.status is distinct from 'paid' then
    out := out || jsonb_build_object('code', 'PAYMENT_NOT_SETTLED', 'message', 'Payment is not settled.');
  end if;
  if exists (select 1 from public.umrah_pool_events e where e.request_id = r.id and e.kind = 'payment_reconciliation' and e.processed_at is null) then
    out := out || jsonb_build_object('code', 'RECONCILIATION_OPEN', 'message', 'A payment needs reconciliation.');
  end if;
  if c.exception_open then
    out := out || jsonb_build_object('code', 'OPEN_EXCEPTION', 'message', coalesce('Open issue: ' || c.blocker_summary, 'An issue is open.'));
  end if;
  if pilgrims <> b.num_pilgrims then
    out := out || jsonb_build_object('code', 'PILGRIMS_MISMATCH', 'message', 'Pilgrim list does not match the booking.');
  end if;

  for svc in select value from jsonb_array_elements(coalesce(v.snapshot->'requiredServices', '[]'::jsonb)) loop
    select * into it from public.umrah_fulfillment_items where case_id = c.id and service_key = svc->>'key';
    if it.id is null then
      out := out || jsonb_build_object('code', 'MISSING_ITEM', 'message', (svc->>'title') || ': not arranged.');
      continue;
    end if;
    if it.status <> 'confirmed' then
      out := out || jsonb_build_object('code', 'ITEM_NOT_CONFIRMED', 'message', it.title || ': not confirmed.', 'itemId', it.id);
      continue;
    end if;
    if length(btrim(coalesce(it.confirmation_ref, ''))) = 0 then
      out := out || jsonb_build_object('code', 'MISSING_REFERENCE', 'message', it.title || ': add the confirmation reference.', 'itemId', it.id);
    end if;
    select count(*) into covered from public.umrah_fulfillment_item_pilgrims where item_id = it.id;
    if covered < pilgrims then
      out := out || jsonb_build_object('code', 'PASSENGERS_NOT_COVERED', 'message',
        it.title || ': ' || (pilgrims - covered) || ' of ' || pilgrims || ' pilgrims not covered.', 'itemId', it.id);
    end if;

    if it.kind in ('outbound_flight', 'return_flight') then
      select count(*) into n from public.umrah_fulfillment_item_pilgrims where item_id = it.id and length(btrim(coalesce(ticket_number, ''))) = 0;
      if n > 0 then
        out := out || jsonb_build_object('code', 'TICKETS_MISSING', 'message', it.title || ': ' || n || ' ticket numbers missing.', 'itemId', it.id);
      end if;
      if it.starts_at is null or it.ends_at is null or length(btrim(coalesce(it.carrier, ''))) = 0 then
        out := out || jsonb_build_object('code', 'FLIGHT_DETAILS', 'message', it.title || ': add airline, departure and arrival times.', 'itemId', it.id);
      elsif (it.starts_at at time zone coalesce(it.origin_tz, 'UTC'))::date not between it.service_date - 1 and it.service_date + 1 then
        out := out || jsonb_build_object('code', 'FLIGHT_DATE', 'message', it.title || ': the flight date does not match the accepted offer.', 'itemId', it.id);
      end if;
      if not exists (select 1 from public.umrah_booking_documents d where d.fulfillment_item_id = it.id and d.doc_type = 'e_ticket') then
        out := out || jsonb_build_object('code', 'EVIDENCE_MISSING', 'message', it.title || ': upload the e-tickets.', 'itemId', it.id);
      end if;
    elsif it.kind = 'hotel_stay' then
      if it.service_date is distinct from (svc->>'checkIn')::date or it.end_date is distinct from (svc->>'checkOut')::date then
        out := out || jsonb_build_object('code', 'HOTEL_NIGHTS', 'message', it.title || ': nights do not match the accepted stay.', 'itemId', it.id);
      end if;
      if svc->>'basis' = 'named' and lower(btrim(coalesce(it.property_name, ''))) <> lower(btrim(coalesce(svc->>'propertyName', ''))) then
        out := out || jsonb_build_object('code', 'HOTEL_SUBSTITUTED', 'message', it.title || ': the hotel differs from the accepted offer.', 'itemId', it.id);
      end if;
      if coalesce(it.room_count, 0) < 1 then
        out := out || jsonb_build_object('code', 'ROOMS_MISSING', 'message', it.title || ': enter the rooms booked.', 'itemId', it.id);
      end if;
      if not exists (select 1 from public.umrah_booking_documents d where d.fulfillment_item_id = it.id and d.doc_type = 'hotel_voucher') then
        out := out || jsonb_build_object('code', 'EVIDENCE_MISSING', 'message', it.title || ': upload the hotel voucher.', 'itemId', it.id);
      end if;
    elsif it.kind = 'transfer' then
      if coalesce(it.vehicle_count, 0) * coalesce(it.seat_capacity, 0) < pilgrims then
        out := out || jsonb_build_object('code', 'CAPACITY_SHORT', 'message', it.title || ': vehicle seats are below the party size.', 'itemId', it.id);
      end if;
      if it.luggage_capacity is not null and it.luggage_capacity * coalesce(it.vehicle_count, 1) < pilgrims then
        out := out || jsonb_build_object('code', 'LUGGAGE_SHORT', 'message', it.title || ': luggage space is below the party size.', 'itemId', it.id);
      end if;
      if length(btrim(coalesce(it.supplier_name, ''))) = 0 then
        out := out || jsonb_build_object('code', 'OPERATOR_MISSING', 'message', it.title || ': enter the transport operator.', 'itemId', it.id);
      end if;
    elsif it.kind = 'visa' then
      if not exists (select 1 from public.umrah_booking_documents d where d.fulfillment_item_id = it.id and d.doc_type = 'visa') then
        out := out || jsonb_build_object('code', 'EVIDENCE_MISSING', 'message', it.title || ': upload the visas.', 'itemId', it.id);
      end if;
      if exists (select 1 from public._umrah_pilgrim_readiness(b.id) pr where cardinality(pr.missing) > 0) then
        out := out || jsonb_build_object('code', 'PILGRIM_DETAILS', 'message', 'Pilgrim passport details are incomplete.', 'itemId', it.id);
      end if;
    end if;
  end loop;

  -- Optional extras that were started must not be left half-done.
  if exists (select 1 from public.umrah_fulfillment_items where case_id = c.id and not required and status in ('arranging', 'reserved', 'unknown')) then
    out := out || jsonb_build_object('code', 'EXTRA_OPEN', 'message', 'An additional service is still in progress.');
  end if;
  return out;
end $$;
revoke all on function public.umrah_case_readiness(uuid) from public, anon;
grant execute on function public.umrah_case_readiness(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Commands
-- ----------------------------------------------------------------------------
create function public._lock_umrah_case(p_case uuid, p_expected_revision integer) returns public.umrah_fulfillment_cases
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases; v_booking uuid;
begin
  select booking_id into v_booking from public.umrah_fulfillment_cases where id = p_case;
  if v_booking is null then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  perform 1 from public.umrah_bookings where id = v_booking for update;
  select * into c from public.umrah_fulfillment_cases where id = p_case for update;
  if p_expected_revision is not null and c.revision <> p_expected_revision then
    raise exception 'This case changed. Reload and try again.' using detail = 'REVISION_CONFLICT';
  end if;
  return c;
end $$;
revoke all on function public._lock_umrah_case(uuid, integer) from public, anon, authenticated;

-- Assign or reassign (admin, direct cases only). Authorized per case.
create function public.admin_assign_umrah_setter(p_case_ids uuid[], p_setter uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare cid uuid; c public.umrah_fulfillment_cases; b public.umrah_bookings; prev public.umrah_setter_assignments; done integer := 0;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  if coalesce(cardinality(p_case_ids), 0) = 0 or cardinality(p_case_ids) > 100 then raise exception 'Select 1 to 100 bookings.'; end if;
  if not exists (select 1 from public.platform_staff_roles where profile_id = p_setter and role_code = 'umrah_setter' and status = 'active') then
    raise exception 'Select an active Umrah setter.' using detail = 'SETTER_INACTIVE';
  end if;
  for cid in select distinct x from unnest(p_case_ids) x order by x loop
    c := public._lock_umrah_case(cid, null);
    select * into b from public.umrah_bookings where id = c.booking_id;
    if c.owner_type <> 'sts' or b.channel is distinct from 'direct' then
      raise exception 'Agency bookings are arranged by their agency.' using detail = 'CASE_NOT_ASSIGNABLE';
    end if;
    if c.status not in ('unassigned', 'assigned', 'in_progress', 'changes_requested', 'blocked') then
      raise exception 'This case cannot be reassigned now.' using detail = 'CASE_NOT_ASSIGNABLE';
    end if;
    select * into prev from public.umrah_setter_assignments where case_id = c.id and ended_at is null for update;
    if prev.setter_id = p_setter then continue; end if;
    if prev.id is not null then
      perform public._umrah_case_notify(c, 'setter', 'umrah_setter_unassigned', 'Umrah booking reassigned', public._umrah_booking_label(c.booking_id));
      update public.umrah_setter_assignments set ended_at = now(), ended_by = auth.uid(), end_reason = 'reassigned' where id = prev.id;
    end if;
    insert into public.umrah_setter_assignments (case_id, setter_id, assigned_by) values (c.id, p_setter, auth.uid());
    update public.umrah_fulfillment_cases set status = case when status = 'blocked' then status else 'assigned' end,
      revision = revision + 1, updated_at = now() where id = c.id returning * into c;
    perform public._umrah_case_event(c, case when prev.id is null then 'assigned' else 'reassigned' end, null,
      jsonb_build_object('setter', p_setter, 'previous', prev.setter_id));
    perform public._umrah_case_notify(c, 'setter', 'umrah_setter_assigned', 'Umrah booking assigned to you', public._umrah_booking_label(c.booking_id));
    done := done + 1;
  end loop;
  return done;
end $$;

create function public.setter_accept_umrah_case(p_case uuid, p_expected_revision integer) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases;
begin
  if not public.is_current_umrah_setter(p_case) then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  c := public._lock_umrah_case(p_case, p_expected_revision);
  if c.status <> 'assigned' then raise exception 'This case is not awaiting acceptance.' using detail = 'CASE_LOCKED'; end if;
  update public.umrah_setter_assignments set accepted_at = now() where case_id = c.id and ended_at is null;
  update public.umrah_fulfillment_cases set status = case when review_note is not null and submitted_at is not null then 'changes_requested' else 'in_progress' end,
    revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'accepted', null);
end $$;

-- Shared worker gate for item/evidence/payable/submit commands.
create function public._umrah_case_for_work(p_case uuid, p_expected_revision integer) returns public.umrah_fulfillment_cases
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases;
begin
  if not public.can_work_umrah_case(p_case) then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  c := public._lock_umrah_case(p_case, p_expected_revision);
  if c.status in ('submitted_for_review', 'approved', 'cancelled') then
    raise exception 'This case is locked.' using detail = 'CASE_LOCKED';
  end if;
  if c.owner_type = 'sts' and not public.is_admin() then
    if c.status not in ('in_progress', 'changes_requested', 'blocked')
       or not exists (select 1 from public.umrah_setter_assignments where case_id = c.id and ended_at is null and accepted_at is not null) then
      raise exception 'Accept the assignment first.' using detail = 'CASE_NOT_ACCEPTED';
    end if;
  end if;
  if c.status in ('unassigned', 'assigned') and not public.is_admin() then
    raise exception 'Accept the assignment first.' using detail = 'CASE_NOT_ACCEPTED';
  end if;
  return c;
end $$;
revoke all on function public._umrah_case_for_work(uuid, integer) from public, anon, authenticated;

create function public.save_umrah_fulfillment_item(p_case uuid, p_expected_revision integer, p_item jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c public.umrah_fulfillment_cases; it public.umrah_fulfillment_items; v_id uuid := nullif(p_item->>'id', '')::uuid;
  cov jsonb; v_status text := coalesce(p_item->>'status', 'pending');
begin
  c := public._umrah_case_for_work(p_case, p_expected_revision);
  if v_status not in ('pending', 'arranging', 'reserved', 'confirmed', 'failed', 'unknown', 'cancelled') then
    raise exception 'Choose a valid status.' using detail = 'INVALID_ITEM';
  end if;
  if coalesce(p_item->>'originTz', '') <> '' and not exists (select 1 from pg_timezone_names where name = p_item->>'originTz')
     or coalesce(p_item->>'destinationTz', '') <> '' and not exists (select 1 from pg_timezone_names where name = p_item->>'destinationTz') then
    raise exception 'Select a valid time zone.' using detail = 'INVALID_ITEM';
  end if;
  if v_id is null then
    if coalesce(p_item->>'kind', '') not in ('insurance', 'other') then raise exception 'Choose the service type.' using detail = 'INVALID_ITEM'; end if;
    insert into public.umrah_fulfillment_items (case_id, booking_id, service_key, kind, required, title)
    values (c.id, c.booking_id, 'extra:' || gen_random_uuid(), p_item->>'kind', false, btrim(coalesce(p_item->>'title', '')))
    returning * into it;
  else
    select * into it from public.umrah_fulfillment_items where id = v_id and case_id = c.id for update;
    if it.id is null then raise exception 'Service not found.' using detail = 'INVALID_ITEM'; end if;
    if it.required and v_status = 'cancelled' then raise exception 'A required service cannot be cancelled.' using detail = 'INVALID_ITEM'; end if;
  end if;
  if (p_item ? 'expectedItemRevision') and (p_item->>'expectedItemRevision')::int <> it.revision then
    raise exception 'This service changed. Reload and try again.' using detail = 'REVISION_CONFLICT';
  end if;

  update public.umrah_fulfillment_items set
    title = case when required then title else coalesce(nullif(btrim(p_item->>'title'), ''), title) end,
    status = v_status,
    supplier_name = nullif(btrim(p_item->>'supplierName'), ''),
    property_name = case when kind = 'hotel_stay' then nullif(btrim(p_item->>'propertyName'), '') else property_name end,
    confirmation_ref = nullif(btrim(p_item->>'confirmationRef'), ''),
    service_date = coalesce(nullif(p_item->>'serviceDate', '')::date, case when p_item ? 'serviceDate' then null else service_date end),
    end_date = coalesce(nullif(p_item->>'endDate', '')::date, case when p_item ? 'endDate' then null else end_date end),
    nights = case when nullif(p_item->>'endDate', '') is not null and nullif(p_item->>'serviceDate', '') is not null
                  then (p_item->>'endDate')::date - (p_item->>'serviceDate')::date else nights end,
    starts_at = nullif(p_item->>'startsAt', '')::timestamptz,
    ends_at = nullif(p_item->>'endsAt', '')::timestamptz,
    origin = nullif(btrim(p_item->>'origin'), ''),
    destination = nullif(btrim(p_item->>'destination'), ''),
    origin_tz = nullif(p_item->>'originTz', ''),
    destination_tz = nullif(p_item->>'destinationTz', ''),
    carrier = nullif(btrim(p_item->>'carrier'), ''),
    flight_number = nullif(btrim(p_item->>'flightNumber'), ''),
    vehicle_type = nullif(btrim(p_item->>'vehicleType'), ''),
    vehicle_count = nullif(p_item->>'vehicleCount', '')::smallint,
    seat_capacity = nullif(p_item->>'seatCapacity', '')::smallint,
    luggage_capacity = nullif(p_item->>'luggageCapacity', '')::smallint,
    room_count = nullif(p_item->>'roomCount', '')::smallint,
    cost_amount = nullif(p_item->>'costAmount', '')::numeric,
    cost_currency = nullif(upper(p_item->>'costCurrency'), ''),
    notes = left(nullif(btrim(p_item->>'notes'), ''), 2000),
    revision = revision + 1, updated_by = auth.uid(), updated_at = now()
  where id = it.id returning * into it;

  if jsonb_typeof(p_item->'coverage') = 'array' then
    delete from public.umrah_fulfillment_item_pilgrims where item_id = it.id;
    for cov in select value from jsonb_array_elements(p_item->'coverage') loop
      insert into public.umrah_fulfillment_item_pilgrims (item_id, pilgrim_id, booking_id, ticket_number, room_label)
      values (it.id, (cov->>'pilgrimId')::uuid, c.booking_id, nullif(btrim(cov->>'ticketNumber'), ''), nullif(btrim(cov->>'roomLabel'), ''));
    end loop;
  end if;

  update public.umrah_fulfillment_cases set status = case when status = 'queued' then 'in_progress' else status end,
    revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'item_saved', null, jsonb_build_object('item', it.id, 'kind', it.kind, 'status', it.status));
  return jsonb_build_object('itemId', it.id, 'itemRevision', it.revision, 'caseRevision', c.revision);
end $$;

create function public.delete_umrah_fulfillment_item(p_case uuid, p_expected_revision integer, p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases; it public.umrah_fulfillment_items;
begin
  c := public._umrah_case_for_work(p_case, p_expected_revision);
  select * into it from public.umrah_fulfillment_items where id = p_item and case_id = c.id for update;
  if it.id is null or it.required then raise exception 'Only additional services can be removed.' using detail = 'INVALID_ITEM'; end if;
  if exists (select 1 from public.umrah_booking_documents where fulfillment_item_id = it.id)
     or exists (select 1 from public.umrah_supplier_payables where item_id = it.id) then
    raise exception 'Remove its documents and payables first.' using detail = 'INVALID_ITEM';
  end if;
  delete from public.umrah_fulfillment_items where id = it.id;
  update public.umrah_fulfillment_cases set revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'item_removed', null, jsonb_build_object('kind', it.kind));
end $$;

-- Evidence: the API uploads the file (service role) only after this command
-- authorises the path; the row is written here.
create function public.attach_umrah_fulfillment_evidence(
  p_item uuid, p_path text, p_file_name text, p_size integer, p_content_type text,
  p_doc_type text, p_title text, p_visibility text, p_pilgrim uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare it public.umrah_fulfillment_items; c public.umrah_fulfillment_cases; v_id uuid;
begin
  select * into it from public.umrah_fulfillment_items where id = p_item;
  if it.id is null then raise exception 'Service not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  c := public._umrah_case_for_work(it.case_id, null);
  if p_doc_type not in ('e_ticket', 'hotel_voucher', 'transfer_voucher', 'visa', 'insurance', 'itinerary', 'supplier_invoice', 'other') then
    raise exception 'Choose a document type.' using detail = 'INVALID_DOCUMENT';
  end if;
  if p_visibility not in ('customer', 'internal') or (p_doc_type = 'supplier_invoice' and p_visibility <> 'internal') then
    raise exception 'Supplier invoices stay internal.' using detail = 'INVALID_DOCUMENT';
  end if;
  if p_path not like it.booking_id::text || '/fulfillment/' || it.id::text || '/%' then raise exception 'Invalid file path.' using detail = 'INVALID_DOCUMENT'; end if;
  if p_size is null or p_size <= 0 or p_size > 10 * 1024 * 1024 then raise exception 'Files must be 10 MB or smaller.' using detail = 'INVALID_DOCUMENT'; end if;
  if p_content_type not in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp') then raise exception 'Upload a PDF, JPG, PNG or WebP file.' using detail = 'INVALID_DOCUMENT'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 2 and 120 then raise exception 'Enter a title.' using detail = 'INVALID_DOCUMENT'; end if;
  if p_pilgrim is not null and not exists (select 1 from public.umrah_pilgrims where id = p_pilgrim and booking_id = it.booking_id) then
    raise exception 'The pilgrim is not on this booking.' using detail = 'INVALID_DOCUMENT';
  end if;
  insert into public.umrah_booking_documents (booking_id, pilgrim_id, doc_type, title, storage_path, file_name, file_size, content_type,
    uploaded_by, source, review_status, fulfillment_item_id, visibility)
  values (it.booking_id, p_pilgrim, p_doc_type, btrim(p_title), p_path, left(p_file_name, 200), p_size, p_content_type,
    auth.uid(), 'staff', 'accepted', it.id, p_visibility)
  returning id into v_id;
  update public.umrah_fulfillment_cases set revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'evidence_added', null, jsonb_build_object('item', it.id, 'docType', p_doc_type));
  return v_id;
end $$;

create function public.remove_umrah_fulfillment_evidence(p_document uuid) returns text
language plpgsql security definer set search_path = public as $$
declare doc public.umrah_booking_documents; it public.umrah_fulfillment_items; c public.umrah_fulfillment_cases;
begin
  select * into doc from public.umrah_booking_documents where id = p_document;
  if doc.id is null or doc.fulfillment_item_id is null then raise exception 'Document not found.' using detail = 'INVALID_DOCUMENT'; end if;
  select * into it from public.umrah_fulfillment_items where id = doc.fulfillment_item_id;
  c := public._umrah_case_for_work(it.case_id, null);
  if doc.released_at is not null then raise exception 'Released documents cannot be removed.' using detail = 'CASE_LOCKED'; end if;
  if exists (select 1 from public.umrah_supplier_payables where invoice_document_id = doc.id and status <> 'cancelled') then
    raise exception 'This invoice is attached to a payable.' using detail = 'INVALID_DOCUMENT';
  end if;
  delete from public.umrah_booking_documents where id = doc.id;
  update public.umrah_fulfillment_cases set revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'evidence_removed', null, jsonb_build_object('item', it.id, 'docType', doc.doc_type));
  return doc.storage_path;
end $$;

create function public.submit_umrah_case(p_case uuid, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases; blockers jsonb;
begin
  c := public._umrah_case_for_work(p_case, p_expected_revision);
  if c.status not in ('in_progress', 'changes_requested') then raise exception 'This case cannot be submitted now.' using detail = 'CASE_LOCKED'; end if;
  blockers := public.umrah_case_readiness(c.id);
  if jsonb_array_length(blockers) > 0 then
    return jsonb_build_object('submitted', false, 'blockers', blockers);
  end if;
  update public.umrah_fulfillment_cases set status = 'submitted_for_review', submitted_at = now(), submitted_by = auth.uid(),
    revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'submitted', null);
  if c.owner_type = 'sts' then
    perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_submitted', 'Umrah fulfillment ready for review', public._umrah_booking_label(c.booking_id));
  else
    perform public._umrah_case_notify(c, 'agency_reviewers', 'umrah_fulfillment_submitted', 'Umrah fulfillment ready for review', public._umrah_booking_label(c.booking_id));
  end if;
  return jsonb_build_object('submitted', true, 'blockers', '[]'::jsonb, 'caseRevision', c.revision);
end $$;

create function public.request_changes_umrah_case(p_case uuid, p_expected_revision integer, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases;
begin
  if not public.can_approve_umrah_case(p_case) then raise exception 'Review access required.' using detail = 'FORBIDDEN'; end if;
  if length(btrim(coalesce(p_note, ''))) not between 3 and 2000 then raise exception 'Enter what needs to change.' using detail = 'INVALID_REQUEST'; end if;
  c := public._lock_umrah_case(p_case, p_expected_revision);
  if c.status <> 'submitted_for_review' then raise exception 'This case is not awaiting review.' using detail = 'CASE_LOCKED'; end if;
  update public.umrah_fulfillment_cases set status = 'changes_requested', review_note = btrim(p_note), reviewed_at = now(), reviewed_by = auth.uid(),
    revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'changes_requested', null, jsonb_build_object('note', left(btrim(p_note), 500)));
  perform public._umrah_case_notify(c, case when c.owner_type = 'sts' then 'setter' else 'agency_workers' end,
    'umrah_fulfillment_changes', 'Changes requested', public._umrah_booking_label(c.booking_id));
end $$;

-- Approval: the only path to travel_confirmed / documents_ready for a
-- booking with a fulfillment case.
create function public.approve_umrah_case(p_case uuid, p_expected_revision integer) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases; b public.umrah_bookings; blockers jsonb; released integer;
begin
  if not public.can_approve_umrah_case(p_case) then raise exception 'Review access required.' using detail = 'FORBIDDEN'; end if;
  c := public._lock_umrah_case(p_case, null);
  if c.status = 'approved' then return; end if;
  if c.revision <> p_expected_revision then raise exception 'This case changed. Reload and try again.' using detail = 'REVISION_CONFLICT'; end if;
  if c.status <> 'submitted_for_review' then raise exception 'This case is not awaiting review.' using detail = 'CASE_LOCKED'; end if;
  blockers := public.umrah_case_readiness(c.id);
  if jsonb_array_length(blockers) > 0 then
    raise exception '%', blockers->0->>'message' using detail = 'FULFILLMENT_INCOMPLETE';
  end if;
  select * into b from public.umrah_bookings where id = c.booking_id;
  update public.umrah_fulfillment_cases set status = 'approved', approved_at = now(), approved_by = auth.uid(), reviewed_at = now(),
    reviewed_by = auth.uid(), review_note = null, revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  update public.umrah_booking_documents set released_at = now()
   where booking_id = b.id and fulfillment_item_id is not null and visibility = 'customer' and released_at is null;
  get diagnostics released = row_count;

  perform set_config('sts.umrah_case_approval', b.id::text, true);
  if b.fulfillment_stage < 'travel_confirmed' then
    perform public.apply_umrah_stage_transition_internal(b.id, 'travel_confirmed', auth.uid(), null);
  end if;
  if released > 0 and (select fulfillment_stage from public.umrah_bookings where id = b.id) < 'documents_ready' then
    perform public.apply_umrah_stage_transition_internal(b.id, 'documents_ready', auth.uid(), null);
  end if;
  perform set_config('sts.umrah_case_approval', '', true);

  perform public._umrah_case_event(c, 'approved', 'approved:' || c.id);
  if c.owner_type = 'sts' then
    perform public._umrah_case_notify(c, 'setter', 'umrah_fulfillment_approved', 'Fulfillment approved', public._umrah_booking_label(c.booking_id));
    perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_approved', 'Direct booking travel confirmed', public._umrah_booking_label(c.booking_id));
  else
    perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_approved', 'Agency booking travel confirmed', public._umrah_booking_label(c.booking_id));
  end if;
end $$;

-- Stage guard: travel confirmation and document release for a case-managed
-- booking only through approve_umrah_case.
create function public.guard_umrah_case_stage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.fulfillment_stage is distinct from old.fulfillment_stage
     and new.fulfillment_stage in ('travel_confirmed', 'documents_ready')
     and exists (select 1 from public.umrah_fulfillment_cases c where c.booking_id = new.id)
     and coalesce(current_setting('sts.umrah_case_approval', true), '') <> new.id::text then
    raise exception 'Travel confirmation follows fulfillment approval.';
  end if;
  return new;
end $$;
create trigger guard_umrah_case_stage before update of fulfillment_stage on public.umrah_bookings
  for each row execute function public.guard_umrah_case_stage();

create function public.report_umrah_case_exception(p_case uuid, p_summary text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases;
begin
  if not public.can_work_umrah_case(p_case) then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  if length(btrim(coalesce(p_summary, ''))) not between 3 and 1000 then raise exception 'Describe the issue.' using detail = 'INVALID_REQUEST'; end if;
  c := public._lock_umrah_case(p_case, null);
  if c.status in ('approved', 'cancelled') then raise exception 'This case is closed.' using detail = 'CASE_LOCKED'; end if;
  update public.umrah_fulfillment_cases set exception_open = true, blocker_summary = btrim(p_summary), revision = revision + 1, updated_at = now()
   where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'exception_reported', null, jsonb_build_object('summary', left(btrim(p_summary), 500)));
  perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_exception', 'Umrah fulfillment issue', public._umrah_booking_label(c.booking_id));
  if c.owner_type = 'agency' then
    perform public._umrah_case_notify(c, 'agency_reviewers', 'umrah_fulfillment_exception', 'Umrah fulfillment issue', public._umrah_booking_label(c.booking_id));
  end if;
end $$;

create function public.resolve_umrah_case_exception(p_case uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases;
begin
  if not public.can_work_umrah_case(p_case) then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  c := public._lock_umrah_case(p_case, null);
  if not c.exception_open then return; end if;
  update public.umrah_fulfillment_cases set exception_open = false, revision = revision + 1, updated_at = now() where id = c.id returning * into c;
  perform public._umrah_case_event(c, 'exception_resolved', null);
end $$;

-- Cancellation closes the case once; confirmed supplier work is flagged for
-- cleanup instead of being silently dropped.
create function public.close_umrah_case_on_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.umrah_fulfillment_cases; held integer;
begin
  if new.status in ('cancelled', 'refunded', 'failed') and old.status not in ('cancelled', 'refunded', 'failed') then
    select * into c from public.umrah_fulfillment_cases where booking_id = new.id for update;
    if c.id is null or c.status = 'cancelled' then return new; end if;
    select count(*) into held from public.umrah_fulfillment_items where case_id = c.id and status in ('reserved', 'confirmed', 'unknown');
    update public.umrah_fulfillment_items set status = 'cancelled', revision = revision + 1, updated_at = now()
     where case_id = c.id and status in ('pending', 'arranging', 'failed');
    perform public._umrah_case_notify(c, case when c.owner_type = 'sts' then 'setter' else 'agency_workers' end,
      'umrah_fulfillment_cancelled', 'Umrah booking cancelled', public._umrah_booking_label(c.booking_id));
    update public.umrah_setter_assignments set ended_at = now(), end_reason = 'case_closed' where case_id = c.id and ended_at is null;
    update public.umrah_fulfillment_cases set status = 'cancelled', cancelled_at = now(), exception_open = held > 0,
      blocker_summary = case when held > 0 then held || ' supplier reservations need cancelling.' else blocker_summary end,
      revision = revision + 1, updated_at = now() where id = c.id returning * into c;
    perform public._umrah_case_event(c, 'cancelled', 'cancelled:' || c.id, jsonb_build_object('supplierCleanup', held));
    if held > 0 then
      perform public._umrah_case_notify(c, 'admins', 'umrah_fulfillment_exception', 'Supplier cleanup required', public._umrah_booking_label(c.booking_id));
    end if;
  end if;
  return new;
end $$;
create trigger close_umrah_case_on_cancel after update of status on public.umrah_bookings
  for each row execute function public.close_umrah_case_on_cancel();

-- ----------------------------------------------------------------------------
-- 8. Supplier payables (manual, auditable; no provider transfer)
-- ----------------------------------------------------------------------------
create function public.submit_umrah_supplier_payable(
  p_item uuid, p_key uuid, p_payee_kind text, p_payee_name text, p_amount numeric, p_currency text,
  p_reference text, p_invoice_document uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare it public.umrah_fulfillment_items; c public.umrah_fulfillment_cases; existing public.umrah_supplier_payables;
  v_id uuid; v_total numeric; v_committed numeric; v_currency text;
begin
  if p_key is null then raise exception 'Missing request key.' using detail = 'INVALID_REQUEST'; end if;
  select * into existing from public.umrah_supplier_payables where submitted_by = auth.uid() and idempotency_key = p_key;
  if existing.id is not null then
    if (existing.item_id, existing.amount, existing.currency, existing.payee_kind, existing.supplier_reference)
       is distinct from (p_item, round(p_amount, 2), upper(p_currency), p_payee_kind, btrim(p_reference)) then
      raise exception 'This request key was already used with different details.' using detail = 'IDEMPOTENCY_CONFLICT';
    end if;
    return existing.id;
  end if;
  select * into it from public.umrah_fulfillment_items where id = p_item;
  if it.id is null then raise exception 'Service not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  if not public.can_work_umrah_case(it.case_id) then raise exception 'Case not found.' using detail = 'CASE_NOT_ASSIGNED'; end if;
  c := public._lock_umrah_case(it.case_id, null);
  if c.status = 'cancelled' and p_payee_kind <> 'supplier' then raise exception 'This case is closed.' using detail = 'CASE_LOCKED'; end if;
  if p_payee_kind not in ('supplier', 'agency_reimbursement') or (p_payee_kind = 'agency_reimbursement' and c.owner_type <> 'agency') then
    raise exception 'Choose who is paid.' using detail = 'INVALID_PAYABLE';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then raise exception 'Enter the amount.' using detail = 'INVALID_PAYABLE'; end if;
  if p_invoice_document is not null and not exists (select 1 from public.umrah_booking_documents
       where id = p_invoice_document and booking_id = it.booking_id and visibility = 'internal') then
    raise exception 'Attach an internal invoice from this booking.' using detail = 'INVALID_PAYABLE';
  end if;
  select total_price, currency into v_total, v_currency from public.umrah_bookings where id = it.booking_id;
  select coalesce(sum(amount), 0) into v_committed from public.umrah_supplier_payables
   where booking_id = it.booking_id and currency = upper(p_currency) and status in ('submitted', 'approved', 'settled');
  begin
    insert into public.umrah_supplier_payables (case_id, item_id, booking_id, payee_kind, payee_name, amount, currency, supplier_reference,
      invoice_document_id, over_budget, idempotency_key, submitted_by)
    values (c.id, it.id, it.booking_id, p_payee_kind, btrim(p_payee_name), p_amount, upper(p_currency), btrim(p_reference),
      p_invoice_document, upper(p_currency) = v_currency and v_committed + p_amount > v_total, p_key, auth.uid())
    returning id into v_id;
  exception when unique_violation then
    raise exception 'A payable with this reference already exists.' using detail = 'DUPLICATE_PAYABLE';
  end;
  perform public._umrah_case_event(c, 'payable_submitted', null, jsonb_build_object('payable', v_id, 'amount', p_amount, 'currency', upper(p_currency)));
  perform public._umrah_case_notify(c, 'admins', 'umrah_payable_submitted', 'Supplier payable submitted', public._umrah_booking_label(c.booking_id));
  return v_id;
end $$;

create function public.withdraw_umrah_supplier_payable(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.umrah_supplier_payables;
begin
  select * into pay from public.umrah_supplier_payables where id = p_id for update;
  if pay.id is null or not public.can_work_umrah_case(pay.case_id) then raise exception 'Payable not found.' using detail = 'NOT_FOUND'; end if;
  if pay.status <> 'submitted' then raise exception 'Only submitted payables can be withdrawn.' using detail = 'PAYABLE_LOCKED'; end if;
  update public.umrah_supplier_payables set status = 'cancelled' where id = p_id;
end $$;

create function public.admin_decide_umrah_payable(p_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.umrah_supplier_payables;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into pay from public.umrah_supplier_payables where id = p_id for update;
  if pay.id is null then raise exception 'Payable not found.' using detail = 'NOT_FOUND'; end if;
  if pay.status <> 'submitted' then raise exception 'This payable was already decided.' using detail = 'PAYABLE_LOCKED'; end if;
  if pay.submitted_by = auth.uid() then raise exception 'You cannot approve your own payable.' using detail = 'FORBIDDEN'; end if;
  if p_approve and pay.over_budget and length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Add a note to approve an amount above the booking value.' using detail = 'OVER_BUDGET';
  end if;
  if not p_approve and length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'Enter the reason.' using detail = 'INVALID_REQUEST'; end if;
  update public.umrah_supplier_payables set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(p_note), '') where id = p_id;
  insert into public.notifications (profile_id, type, title, body, data)
  values (pay.submitted_by, 'umrah_payable_decided', case when p_approve then 'Payable approved' else 'Payable rejected' end,
          pay.supplier_reference, jsonb_build_object('case_id', pay.case_id, 'payable_id', pay.id));
end $$;

create function public.admin_record_umrah_payable_settlement(p_id uuid, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.umrah_supplier_payables;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  if length(btrim(coalesce(p_reference, ''))) < 3 then raise exception 'Enter the payment reference.' using detail = 'INVALID_REQUEST'; end if;
  select * into pay from public.umrah_supplier_payables where id = p_id for update;
  if pay.id is null then raise exception 'Payable not found.' using detail = 'NOT_FOUND'; end if;
  if pay.status = 'settled' then
    if pay.settlement_reference = btrim(p_reference) then return; end if;
    raise exception 'This payable is already settled.' using detail = 'PAYABLE_LOCKED';
  end if;
  if pay.status <> 'approved' then raise exception 'Approve the payable first.' using detail = 'PAYABLE_LOCKED'; end if;
  begin
    update public.umrah_supplier_payables set status = 'settled', settled_by = auth.uid(), settled_at = now(), settlement_reference = btrim(p_reference) where id = p_id;
  exception when unique_violation then
    raise exception 'This payment reference is already recorded.' using detail = 'DUPLICATE_SETTLEMENT';
  end;
  insert into public.notifications (profile_id, type, title, body, data)
  values (pay.submitted_by, 'umrah_payable_settled', 'Payable settled', pay.supplier_reference,
          jsonb_build_object('case_id', pay.case_id, 'payable_id', pay.id));
end $$;

-- ----------------------------------------------------------------------------
-- 9. Revoking a setter ends every active assignment at once.
-- ----------------------------------------------------------------------------
create function public.admin_revoke_staff_role(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.platform_staff_roles; a record;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into r from public.platform_staff_roles where id = p_id for update;
  if r.id is null then raise exception 'Role not found.' using detail = 'NOT_FOUND'; end if;
  if r.status = 'revoked' then return; end if;
  update public.platform_staff_roles set status = 'revoked', revoked_at = now(), revoked_by = auth.uid(), revoke_reason = nullif(btrim(p_reason), '') where id = r.id;
  if r.role_code = 'umrah_setter' then
    for a in select x.id, x.case_id from public.umrah_setter_assignments x where x.setter_id = r.profile_id and x.ended_at is null order by x.case_id loop
      update public.umrah_setter_assignments set ended_at = now(), ended_by = auth.uid(), end_reason = 'revoked' where id = a.id;
      update public.umrah_fulfillment_cases set status = case when status in ('assigned', 'in_progress', 'changes_requested') then 'unassigned' else status end,
        revision = revision + 1, updated_at = now() where id = a.case_id;
    end loop;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 10. Grants
-- ----------------------------------------------------------------------------
revoke all on function public.admin_assign_umrah_setter(uuid[], uuid), public.setter_accept_umrah_case(uuid, integer),
  public.save_umrah_fulfillment_item(uuid, integer, jsonb), public.delete_umrah_fulfillment_item(uuid, integer, uuid),
  public.attach_umrah_fulfillment_evidence(uuid, text, text, integer, text, text, text, text, uuid),
  public.remove_umrah_fulfillment_evidence(uuid), public.submit_umrah_case(uuid, integer),
  public.request_changes_umrah_case(uuid, integer, text), public.approve_umrah_case(uuid, integer),
  public.report_umrah_case_exception(uuid, text), public.resolve_umrah_case_exception(uuid),
  public.submit_umrah_supplier_payable(uuid, uuid, text, text, numeric, text, text, uuid),
  public.withdraw_umrah_supplier_payable(uuid), public.admin_decide_umrah_payable(uuid, boolean, text),
  public.admin_record_umrah_payable_settlement(uuid, text), public.admin_revoke_staff_role(uuid, text) from public, anon;
grant execute on function public.admin_assign_umrah_setter(uuid[], uuid), public.setter_accept_umrah_case(uuid, integer),
  public.save_umrah_fulfillment_item(uuid, integer, jsonb), public.delete_umrah_fulfillment_item(uuid, integer, uuid),
  public.attach_umrah_fulfillment_evidence(uuid, text, text, integer, text, text, text, text, uuid),
  public.remove_umrah_fulfillment_evidence(uuid), public.submit_umrah_case(uuid, integer),
  public.request_changes_umrah_case(uuid, integer, text), public.approve_umrah_case(uuid, integer),
  public.report_umrah_case_exception(uuid, text), public.resolve_umrah_case_exception(uuid),
  public.submit_umrah_supplier_payable(uuid, uuid, text, text, numeric, text, text, uuid),
  public.withdraw_umrah_supplier_payable(uuid), public.admin_decide_umrah_payable(uuid, boolean, text),
  public.admin_record_umrah_payable_settlement(uuid, text), public.admin_revoke_staff_role(uuid, text) to authenticated;

-- Booking references for the cases the caller can read. Setters see a case
-- but not the customer's pool request, so the reference comes through here.
create or replace function public.umrah_case_references(p_booking_ids uuid[])
returns table (booking_id uuid, reference text)
language sql stable security definer set search_path = public as $$
  select r.booking_id, r.reference
  from public.umrah_pool_requests r
  join public.umrah_fulfillment_cases c on c.booking_id = r.booking_id
  where r.booking_id = any(p_booking_ids) and public.can_read_umrah_case(c.id);
$$;
revoke all on function public.umrah_case_references(uuid[]) from public, anon;
grant execute on function public.umrah_case_references(uuid[]) to authenticated;
