-- Umrah v2 catalog: structured travel plan, immutable published versions and
-- per-departure audience.
--
-- Additive only. Departures that existed before this migration keep the
-- legacy lifecycle (offer_model = 'legacy'); every departure created from now
-- on is 'versioned' and opens enrollment only through a published version.

-- ----------------------------------------------------------------------------
-- 1. Hotel stay details
-- ----------------------------------------------------------------------------
alter table public.umrah_package_hotels
  add column if not exists address text,
  add column if not exists stay_start_day smallint check (stay_start_day between 1 and 120),
  add column if not exists room_description text,
  add column if not exists meal_plan text check (meal_plan in ('room_only', 'breakfast', 'half_board', 'full_board', 'all_inclusive')),
  add column if not exists amenities text[] not null default '{}',
  add column if not exists accessibility_info text,
  add column if not exists check_in_time time,
  add column if not exists check_out_time time,
  add column if not exists property_basis text not null default 'named' check (property_basis in ('named', 'equivalent'));

-- ----------------------------------------------------------------------------
-- 2. Flight plans: advertised legs, not tickets. Times are local clock times
--    in the airport's IANA zone, relative to the departure (outbound) or
--    return (return) date, so one plan serves every dated departure and the
--    published version resolves them to real UTC instants.
-- ----------------------------------------------------------------------------
create table public.umrah_package_flight_plans (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.umrah_packages (id) on delete cascade,
  direction text not null check (direction in ('outbound', 'return')),
  leg_no smallint not null default 1 check (leg_no between 1 and 6),
  origin_iata text not null check (origin_iata ~ '^[A-Z]{3}$'),
  destination_iata text not null check (destination_iata ~ '^[A-Z]{3}$'),
  origin_tz text not null,
  destination_tz text not null,
  depart_day_offset smallint not null default 0 check (depart_day_offset between -2 and 3),
  depart_local_time time,
  arrive_day_offset smallint not null default 0 check (arrive_day_offset between -2 and 4),
  arrive_local_time time,
  schedule_pending boolean not null default false,
  airline text,
  flight_number text,
  cabin_class text not null default 'economy' check (cabin_class in ('economy', 'premium_economy', 'business', 'first')),
  baggage_note text,
  inclusion text not null default 'included' check (inclusion in ('included', 'optional')),
  substitution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (package_id, direction, leg_no),
  check (origin_iata <> destination_iata),
  check (schedule_pending or (depart_local_time is not null and arrive_local_time is not null))
);
create index umrah_flight_plans_package_idx on public.umrah_package_flight_plans (package_id, direction, leg_no);

-- ----------------------------------------------------------------------------
-- 3. Ground transfers
-- ----------------------------------------------------------------------------
create table public.umrah_package_transfers (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.umrah_packages (id) on delete cascade,
  kind text not null check (kind in ('arrival_pickup', 'departure_drop', 'intercity', 'hotel_transfer', 'tour')),
  sort_order smallint not null default 0,
  day_number smallint check (day_number between 1 and 120),
  from_location text not null check (length(btrim(from_location)) between 2 and 160),
  to_location text not null check (length(btrim(to_location)) between 2 and 160),
  local_time time,
  timezone text not null default 'Asia/Riyadh',
  operator_name text,
  operator_pending boolean not null default false,
  vehicle_type text not null check (vehicle_type in ('coach', 'minibus', 'van', 'car', 'train', 'other')),
  vehicle_count smallint not null default 1 check (vehicle_count between 1 and 50),
  seat_capacity smallint not null check (seat_capacity between 1 and 120),
  luggage_capacity smallint check (luggage_capacity between 0 and 400),
  air_conditioned boolean not null default true,
  accessible boolean not null default false,
  notes text,
  inclusion text not null default 'included' check (inclusion in ('included', 'optional')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (operator_pending or length(btrim(coalesce(operator_name, ''))) >= 2)
);
create index umrah_transfers_package_idx on public.umrah_package_transfers (package_id, sort_order);

-- ----------------------------------------------------------------------------
-- 4. Media tied to one hotel or one vehicle. The package gallery stays in
--    umrah_packages.images. A row referenced by a published version is
--    archived instead of deleted, so accepted offers keep their photos.
-- ----------------------------------------------------------------------------
create table public.umrah_package_media (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.umrah_packages (id) on delete cascade,
  hotel_id uuid references public.umrah_package_hotels (id) on delete cascade,
  transfer_id uuid references public.umrah_package_transfers (id) on delete cascade,
  purpose text not null check (purpose in ('hotel', 'vehicle')),
  storage_path text not null unique,
  alt_text text not null check (length(btrim(alt_text)) between 2 and 200),
  sort_order smallint not null default 0,
  uploaded_by uuid references public.profiles (id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  check ((purpose = 'hotel' and hotel_id is not null and transfer_id is null)
      or (purpose = 'vehicle' and transfer_id is not null and hotel_id is null))
);
create index umrah_media_hotel_idx on public.umrah_package_media (hotel_id) where archived_at is null;
create index umrah_media_transfer_idx on public.umrah_package_media (transfer_id) where archived_at is null;

-- The subject must belong to the same package.
create function public.guard_umrah_media_subject() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.hotel_id is not null and not exists (select 1 from public.umrah_package_hotels h where h.id = new.hotel_id and h.package_id = new.package_id) then
    raise exception 'Select a hotel on this package.';
  end if;
  if new.transfer_id is not null and not exists (select 1 from public.umrah_package_transfers t where t.id = new.transfer_id and t.package_id = new.package_id) then
    raise exception 'Select a transfer on this package.';
  end if;
  return new;
end $$;
create trigger guard_umrah_media_subject before insert or update on public.umrah_package_media
  for each row execute function public.guard_umrah_media_subject();

-- ----------------------------------------------------------------------------
-- 5. Departure audience, offer model and versions
-- ----------------------------------------------------------------------------
create table public.umrah_package_versions (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.umrah_packages (id),
  departure_id uuid not null references public.umrah_package_departures (id),
  version_no integer not null check (version_no > 0),
  source text not null default 'publish' check (source in ('publish', 'amendment', 'legacy_import')),
  snapshot jsonb not null,
  content_hash text not null,
  published_by uuid references public.profiles (id),
  published_at timestamptz not null default now(),
  unique (package_id, version_no)
);
create index umrah_versions_departure_idx on public.umrah_package_versions (departure_id, version_no desc);

create function public.protect_umrah_package_version() returns trigger
language plpgsql set search_path = public as $$
begin
  raise exception 'Published Umrah versions are immutable.';
end $$;
create trigger protect_umrah_package_version before update or delete on public.umrah_package_versions
  for each row execute function public.protect_umrah_package_version();

alter table public.umrah_package_departures
  add column if not exists offer_model text not null default 'versioned' check (offer_model in ('legacy', 'versioned')),
  add column if not exists version_id uuid references public.umrah_package_versions (id),
  add column if not exists audience text not null default 'public' check (audience in ('public', 'selected_agencies')),
  add column if not exists direct_enrollment boolean not null default true,
  add column if not exists agency_enrollment text not null default 'all_eligible' check (agency_enrollment in ('none', 'all_eligible', 'selected')),
  add column if not exists confirmation_deadline timestamptz,
  add column if not exists revision integer not null default 0;

-- Everything that already exists stays on the old lifecycle.
update public.umrah_package_departures set offer_model = 'legacy';

update public.umrah_package_departures d
   set audience = 'selected_agencies', direct_enrollment = false, agency_enrollment = 'selected'
  from public.umrah_packages p
 where p.id = d.package_id and p.pool_visibility = 'private';

alter table public.umrah_package_departures
  add constraint umrah_departure_audience_rules check (
    (audience = 'public' and (direct_enrollment or agency_enrollment <> 'none'))
    or (audience = 'selected_agencies' and not direct_enrollment and agency_enrollment = 'selected')
  );

comment on column public.umrah_package_departures.outbound_departs_at is
  'Legacy wall-clock value tagged UTC. Not a real instant; versioned departures use umrah_package_flight_plans.';
comment on column public.umrah_package_departures.return_departs_at is
  'Legacy wall-clock value tagged UTC. Not a real instant; versioned departures use umrah_package_flight_plans.';

create table public.umrah_departure_agencies (
  departure_id uuid not null references public.umrah_package_departures (id) on delete cascade,
  agency_id uuid not null references public.agencies (id),
  added_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (departure_id, agency_id)
);
create index umrah_departure_agencies_agency_idx on public.umrah_departure_agencies (agency_id);

insert into public.umrah_departure_agencies (departure_id, agency_id)
select d.id, a.agency_id
  from public.umrah_package_departures d
  join public.umrah_package_agencies a on a.package_id = d.package_id
 where d.audience = 'selected_agencies'
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 6. Offer amendments
-- ----------------------------------------------------------------------------
create table public.umrah_offer_amendments (
  id uuid primary key default gen_random_uuid(),
  departure_id uuid not null references public.umrah_package_departures (id),
  from_version_id uuid not null references public.umrah_package_versions (id),
  to_version_id uuid references public.umrah_package_versions (id),
  proposed_snapshot jsonb not null,
  old_schedule jsonb not null,
  new_schedule jsonb not null,
  reason text not null check (length(btrim(reason)) between 5 and 2000),
  affected_request_ids uuid[] not null default '{}',
  acceptance_deadline timestamptz not null,
  status text not null default 'proposed' check (status in ('proposed', 'applied', 'withdrawn')),
  proposed_by uuid not null references public.profiles (id),
  applied_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index umrah_amendments_one_open on public.umrah_offer_amendments (departure_id) where status = 'proposed';

create table public.umrah_offer_amendment_responses (
  amendment_id uuid not null references public.umrah_offer_amendments (id),
  request_id uuid not null references public.umrah_pool_requests (id),
  decision text not null check (decision in ('accepted', 'declined')),
  decided_by uuid not null references public.profiles (id),
  decided_at timestamptz not null default now(),
  primary key (amendment_id, request_id)
);

alter table public.umrah_pool_requests
  add column if not exists package_version_id uuid references public.umrah_package_versions (id),
  add column if not exists current_version_id uuid references public.umrah_package_versions (id);

-- ----------------------------------------------------------------------------
-- 7. RLS
-- ----------------------------------------------------------------------------
alter table public.umrah_package_flight_plans enable row level security;
alter table public.umrah_package_transfers enable row level security;
alter table public.umrah_package_media enable row level security;
alter table public.umrah_package_versions enable row level security;
alter table public.umrah_departure_agencies enable row level security;
alter table public.umrah_offer_amendments enable row level security;
alter table public.umrah_offer_amendment_responses enable row level security;

revoke all on public.umrah_package_flight_plans, public.umrah_package_transfers, public.umrah_package_media,
  public.umrah_package_versions, public.umrah_departure_agencies, public.umrah_offer_amendments,
  public.umrah_offer_amendment_responses from anon, authenticated;
grant select on public.umrah_package_flight_plans, public.umrah_package_transfers, public.umrah_package_media to anon, authenticated;
grant insert, update, delete on public.umrah_package_flight_plans, public.umrah_package_transfers, public.umrah_package_media to authenticated;
grant select on public.umrah_package_versions, public.umrah_departure_agencies, public.umrah_offer_amendments,
  public.umrah_offer_amendment_responses to authenticated;
grant all on public.umrah_package_flight_plans, public.umrah_package_transfers, public.umrah_package_media,
  public.umrah_package_versions, public.umrah_departure_agencies, public.umrah_offer_amendments,
  public.umrah_offer_amendment_responses to service_role;

-- Same rule as hotels/itinerary: visible with the published package (whose
-- own policy already hides agency-only packages).
create policy "umrah_flight_plans: read with package" on public.umrah_package_flight_plans for select to anon, authenticated
  using (exists (select 1 from public.umrah_packages p where p.id = package_id and p.status = 'published'));
create policy "umrah_flight_plans: admin manage" on public.umrah_package_flight_plans for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "umrah_transfers: read with package" on public.umrah_package_transfers for select to anon, authenticated
  using (exists (select 1 from public.umrah_packages p where p.id = package_id and p.status = 'published'));
create policy "umrah_transfers: admin manage" on public.umrah_package_transfers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "umrah_media: read with package" on public.umrah_package_media for select to anon, authenticated
  using (archived_at is null and exists (select 1 from public.umrah_packages p where p.id = package_id and p.status = 'published'));
create policy "umrah_media: admin manage" on public.umrah_package_media for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Agencies eligible to enroll in one departure. Security definer so a policy
-- can call it without exposing the agency list.
create function public.umrah_agency_eligible(p_departure uuid, p_agency uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.umrah_package_departures d
      join public.agencies a on a.id = p_agency
     where d.id = p_departure
       and a.status = 'active'
       and (coalesce(array_length(a.allowed_products, 1), 0) = 0 or 'umrah' = any (a.allowed_products))
       and (
         (d.offer_model = 'versioned' and (
            d.agency_enrollment = 'all_eligible'
            or (d.agency_enrollment = 'selected' and exists (select 1 from public.umrah_departure_agencies x where x.departure_id = d.id and x.agency_id = p_agency))))
         or (d.offer_model = 'legacy' and (
            exists (select 1 from public.umrah_packages p where p.id = d.package_id and p.pool_visibility = 'public')
            or exists (select 1 from public.umrah_package_agencies x where x.package_id = d.package_id and x.agency_id = p_agency)))
       )
  );
$$;
revoke all on function public.umrah_agency_eligible(uuid, uuid) from public, anon;
grant execute on function public.umrah_agency_eligible(uuid, uuid) to authenticated, service_role;

create function public.umrah_departure_visible(p_departure uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.umrah_package_departures d
     where d.id = p_departure
       and (d.audience = 'public'
            or public.is_admin()
            or exists (select 1 from unnest(public.my_agency_ids()) m(agency_id) where public.umrah_agency_eligible(d.id, m.agency_id))
            or exists (select 1 from public.umrah_pool_requests r where r.departure_id = d.id
                         and ((r.agency_id is null and r.customer_id = auth.uid()) or r.agency_id = any (public.my_agency_ids())))
            or exists (select 1 from public.umrah_bookings b where b.departure_id = d.id
                         and (b.customer_id = auth.uid() or b.booked_by = auth.uid() or b.agency_id = any (public.my_agency_ids()))))
  );
$$;
revoke all on function public.umrah_departure_visible(uuid) from public;
grant execute on function public.umrah_departure_visible(uuid) to anon, authenticated, service_role;

drop policy if exists "umrah_departures: public reads for published packages" on public.umrah_package_departures;
create policy "umrah_departures: public reads for published packages" on public.umrah_package_departures
  for select to anon, authenticated
  using (exists (select 1 from public.umrah_packages p where p.id = package_id and p.status = 'published')
         and public.umrah_departure_visible(id));

-- Versions: whoever may see the departure, or holds a request/booking on it.
create policy "umrah_versions: read" on public.umrah_package_versions for select to authenticated
  using (public.umrah_departure_visible(departure_id));
create policy "umrah_versions: anon reads public" on public.umrah_package_versions for select to anon
  using (exists (select 1 from public.umrah_package_departures d join public.umrah_packages p on p.id = d.package_id
                  where d.id = departure_id and d.audience = 'public' and d.version_id = umrah_package_versions.id and p.status = 'published'));
grant select on public.umrah_package_versions to anon;

create policy "umrah_departure_agencies: admin or member" on public.umrah_departure_agencies for select to authenticated
  using ((select public.is_admin()) or agency_id = any ((select public.my_agency_ids())::uuid[]));

create policy "umrah_amendments: read" on public.umrah_offer_amendments for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.umrah_pool_requests r where r.id = any (affected_request_ids)
      and ((r.agency_id is null and r.customer_id = auth.uid()) or r.agency_id = any ((select public.my_agency_ids())::uuid[]))));
create policy "umrah_amendment_responses: read" on public.umrah_offer_amendment_responses for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.umrah_pool_requests r where r.id = request_id
      and ((r.agency_id is null and r.customer_id = auth.uid()) or r.agency_id = any ((select public.my_agency_ids())::uuid[]))));

-- ----------------------------------------------------------------------------
-- 8. Drafts may be incomplete. Structured completeness is checked when a
--    versioned departure is published; legacy text completeness still gates
--    publishing a package that has only legacy departures.
-- ----------------------------------------------------------------------------
create or replace function public.validate_public_umrah_package()
returns trigger language plpgsql set search_path = public as $$
declare v_versioned boolean;
begin
  if new.package_type <> 'group' then return new; end if;
  if jsonb_typeof(new.agent_contacts)<>'array' or jsonb_array_length(new.agent_contacts)>20 then raise exception 'Enter valid public agent contacts.'; end if;
  if exists(select 1 from jsonb_array_elements(new.agent_contacts) c where
    jsonb_typeof(c)<>'object' or length(btrim(coalesce(c->>'name','')))<2
    or coalesce(c->>'phone','') !~ '^\+?[0-9 ()-]{7,40}$'
    or length(regexp_replace(coalesce(c->>'phone',''),'[^0-9]','','g'))<7) then
    raise exception 'Enter the agent name and a valid phone number.';
  end if;
  new.public_setup_complete :=
    length(btrim(new.name)) >= 2 and length(btrim(coalesce(new.description,''))) > 0
    and new.duration_days between 2 and 120 and new.base_price > 0
    and jsonb_array_length(new.includes) > 0
    and length(btrim(coalesce(new.contact_person_name,''))) >= 2
    and coalesce(new.contact_person_phone,'') ~ '^\+?[0-9 ()-]{7,40}$'
    and length(regexp_replace(coalesce(new.contact_person_phone,''),'[^0-9]','','g')) >= 7
    and length(btrim(coalesce(new.facilities,''))) > 0
    and length(btrim(coalesce(new.accommodation_details,''))) > 0
    and length(btrim(coalesce(new.flight_details,''))) > 0
    and length(btrim(coalesce(new.transport_details,''))) > 0
    and length(btrim(coalesce(new.meals_note,''))) > 0
    and ((new.nights_makkah is null and new.nights_madinah is null)
      or (coalesce(new.nights_makkah,0) >= 0 and coalesce(new.nights_madinah,0) >= 0
        and coalesce(new.nights_makkah,0) + coalesce(new.nights_madinah,0) between 1 and new.duration_days - 1));
  new.public_setup_complete := coalesce(new.public_setup_complete, false);
  new.deposit_percent := 100;
  new.full_payment_before_documents := true;
  v_versioned := tg_op = 'UPDATE' and exists (
    select 1 from public.umrah_package_departures d
     where d.package_id = new.id and d.offer_model = 'versioned' and d.booking_mode = 'request_then_pay');
  if new.status = 'published' and not v_versioned then
    if not new.public_setup_complete then
      raise exception 'Complete the package, stay, facilities, meals, flights, transport and responsible person details.';
    end if;
  end if;
  if new.status = 'published' then
    if exists(select 1 from public.umrah_package_departures d where d.package_id=new.id and d.status='open'
      and d.return_date-d.departure_date+1<>new.duration_days) then
      raise exception 'Departure dates must match the package duration.';
    end if;
    if not exists (select 1 from public.umrah_package_departures d where d.package_id=new.id
      and d.status='open' and d.departure_date-d.sales_close_days>current_date
      and d.return_date-d.departure_date+1=new.duration_days and d.total_seats>0) then
      raise exception 'Add an open future departure with seats and dates matching the package duration.';
    end if;
  end if;
  return new;
end $$;

-- Package-level publish flips only legacy request-first drafts to forming.
-- Versioned departures open through admin_publish_umrah_departure.
create or replace function public.publish_umrah_request_pool() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' then
    update public.umrah_package_departures set formation_status = 'forming'
     where package_id = new.id and booking_mode = 'request_then_pay' and formation_status = 'draft' and offer_model = 'legacy';
  end if;
  return new;
end $$;

-- ----------------------------------------------------------------------------
-- 9. Publication blockers. Returns [{field, message}], empty when publishable.
-- ----------------------------------------------------------------------------
create function public.umrah_departure_publication_blockers(p_departure uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d public.umrah_package_departures;
  p public.umrah_packages;
  b jsonb := '[]'::jsonb;
  h record;
  f record;
  t record;
  inc text[];
  n integer;
begin
  if not public.is_admin() and current_user not in ('postgres', 'service_role') then raise exception 'Admin access required.'; end if;
  select * into d from public.umrah_package_departures where id = p_departure;
  if not found then return jsonb_build_array(jsonb_build_object('field', 'departure', 'message', 'Departure not found.')); end if;
  select * into p from public.umrah_packages where id = d.package_id;
  select coalesce(array_agg(x), '{}') into inc from jsonb_array_elements_text(p.includes) x;

  if d.booking_mode <> 'request_then_pay' or d.offer_model <> 'versioned' then
    b := b || jsonb_build_object('field', 'departure', 'message', 'Configure this departure as a request-first pool.');
  end if;
  if length(btrim(p.name)) < 2 then b := b || jsonb_build_object('field', 'overview.name', 'message', 'Enter the package name.'); end if;
  if length(btrim(coalesce(p.description, ''))) = 0 then b := b || jsonb_build_object('field', 'overview.description', 'message', 'Enter the package description.'); end if;
  if length(btrim(coalesce(p.contact_person_name, ''))) < 2 or coalesce(p.contact_person_phone, '') !~ '^\+?[0-9 ()-]{7,40}$' then
    b := b || jsonb_build_object('field', 'overview.contact', 'message', 'Enter the responsible person and phone.');
  end if;
  if coalesce(p.contact_person_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    b := b || jsonb_build_object('field', 'overview.contact', 'message', 'Enter the organizer contact email.');
  end if;
  if coalesce(jsonb_array_length(p.images), 0) = 0 then b := b || jsonb_build_object('field', 'overview.gallery', 'message', 'Upload a cover image.'); end if;
  if cardinality(inc) = 0 then b := b || jsonb_build_object('field', 'itinerary.includes', 'message', 'Select the included services.'); end if;
  if d.departure_date - d.sales_close_days <= current_date then b := b || jsonb_build_object('field', 'overview.dates', 'message', 'Choose a future departure date.'); end if;
  if d.return_date - d.departure_date + 1 <> p.duration_days then b := b || jsonb_build_object('field', 'overview.dates', 'message', 'Dates must match the package duration.'); end if;
  if d.total_seats < 1 then b := b || jsonb_build_object('field', 'overview.capacity', 'message', 'Enter the capacity.'); end if;
  if d.formation_closes_at is null or d.formation_closes_at <= now() then b := b || jsonb_build_object('field', 'terms.formation', 'message', 'Choose a future formation deadline.'); end if;
  if d.payment_cutoff_at is null or d.formation_closes_at + d.payment_window_hours * interval '1 hour' > d.payment_cutoff_at then
    b := b || jsonb_build_object('field', 'terms.payment', 'message', 'The payment cutoff must follow the formation deadline and payment window.');
  end if;
  if length(btrim(coalesce(d.request_terms, ''))) < 10 then b := b || jsonb_build_object('field', 'terms.text', 'message', 'Enter the request terms.'); end if;
  if not exists (select 1 from public.umrah_package_pricing where package_id = p.id) and p.base_price <= 0 then
    b := b || jsonb_build_object('field', 'terms.price', 'message', 'Add a price.');
  end if;

  -- Audience
  if d.audience = 'selected_agencies' or d.agency_enrollment = 'selected' then
    if not exists (select 1 from public.umrah_departure_agencies x join public.agencies a on a.id = x.agency_id
                    where x.departure_id = d.id and a.status = 'active') then
      b := b || jsonb_build_object('field', 'audience.agencies', 'message', 'Select at least one active agency.');
    end if;
    if exists (select 1 from public.umrah_departure_agencies x join public.agencies a on a.id = x.agency_id
                where x.departure_id = d.id and a.status <> 'active') then
      b := b || jsonb_build_object('field', 'audience.agencies', 'message', 'Remove inactive agencies.');
    end if;
  end if;

  -- Hotels
  if 'hotel' = any (inc) then
    if not exists (select 1 from public.umrah_package_hotels where package_id = p.id) then
      b := b || jsonb_build_object('field', 'hotels', 'message', 'Add the hotel stays.');
    end if;
    for h in select * from public.umrah_package_hotels where package_id = p.id order by sort_order, created_at loop
      if h.nights is null or h.stay_start_day is null then
        b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': enter the first night and number of nights.');
      elsif h.stay_start_day + h.nights > p.duration_days then
        b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': the stay ends after the return date.');
      end if;
      if h.meal_plan is null then b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': select the meal plan.'); end if;
      if length(btrim(coalesce(h.room_description, h.room_type, ''))) = 0 then b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': describe the room.'); end if;
      if length(btrim(coalesce(h.address, ''))) = 0 then b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': enter the address.'); end if;
      if not exists (select 1 from public.umrah_package_media m where m.hotel_id = h.id and m.archived_at is null) then
        b := b || jsonb_build_object('field', 'hotels.' || h.id, 'message', h.name || ': add a photo.');
      end if;
    end loop;
    select count(*) into n from public.umrah_package_hotels a join public.umrah_package_hotels c
      on a.package_id = c.package_id and a.id < c.id
     where a.package_id = p.id and a.stay_start_day is not null and c.stay_start_day is not null and a.nights is not null and c.nights is not null
       and int4range(a.stay_start_day, a.stay_start_day + a.nights) && int4range(c.stay_start_day, c.stay_start_day + c.nights);
    if n > 0 then b := b || jsonb_build_object('field', 'hotels', 'message', 'Hotel stays overlap.'); end if;
  end if;

  -- Flights
  if 'flights' = any (inc) then
    if not exists (select 1 from public.umrah_package_flight_plans where package_id = p.id and direction = 'outbound') then
      b := b || jsonb_build_object('field', 'flights.outbound', 'message', 'Add the outbound flight.');
    end if;
    if not exists (select 1 from public.umrah_package_flight_plans where package_id = p.id and direction = 'return') then
      b := b || jsonb_build_object('field', 'flights.return', 'message', 'Add the return flight.');
    end if;
    for f in select * from public.umrah_package_flight_plans where package_id = p.id loop
      if not exists (select 1 from pg_timezone_names where name = f.origin_tz) or not exists (select 1 from pg_timezone_names where name = f.destination_tz) then
        b := b || jsonb_build_object('field', 'flights.' || f.id, 'message', f.origin_iata || '–' || f.destination_iata || ': select valid time zones.');
      end if;
      if not f.schedule_pending and length(btrim(coalesce(f.airline, ''))) = 0 then
        b := b || jsonb_build_object('field', 'flights.' || f.id, 'message', f.origin_iata || '–' || f.destination_iata || ': enter the airline.');
      end if;
    end loop;
  end if;

  -- Transfers
  if 'transport' = any (inc) then
    if not exists (select 1 from public.umrah_package_transfers where package_id = p.id and kind = 'arrival_pickup') then
      b := b || jsonb_build_object('field', 'transfers.arrival', 'message', 'Add the arrival pickup.');
    end if;
    if not exists (select 1 from public.umrah_package_transfers where package_id = p.id and kind = 'departure_drop') then
      b := b || jsonb_build_object('field', 'transfers.departure', 'message', 'Add the departure drop.');
    end if;
    if exists (select 1 from public.umrah_package_hotels where package_id = p.id and city = 'makkah')
       and exists (select 1 from public.umrah_package_hotels where package_id = p.id and city = 'madinah')
       and not exists (select 1 from public.umrah_package_transfers where package_id = p.id and kind = 'intercity') then
      b := b || jsonb_build_object('field', 'transfers.intercity', 'message', 'Add the Makkah–Madinah transfer.');
    end if;
    for t in select * from public.umrah_package_transfers where package_id = p.id loop
      if t.vehicle_count * t.seat_capacity < d.total_seats and t.inclusion = 'included' then
        b := b || jsonb_build_object('field', 'transfers.' || t.id, 'message', t.from_location || ' – ' || t.to_location || ': seats are below the pool capacity.');
      end if;
      if not exists (select 1 from pg_timezone_names where name = t.timezone) then
        b := b || jsonb_build_object('field', 'transfers.' || t.id, 'message', t.from_location || ' – ' || t.to_location || ': select a valid time zone.');
      end if;
    end loop;
  end if;

  -- Itinerary
  if not exists (select 1 from public.umrah_itinerary_days where package_id = p.id) then
    b := b || jsonb_build_object('field', 'itinerary.days', 'message', 'Add the day-by-day plan.');
  elsif exists (select 1 from public.umrah_itinerary_days where package_id = p.id and day_number > p.duration_days) then
    b := b || jsonb_build_object('field', 'itinerary.days', 'message', 'Itinerary days exceed the duration.');
  end if;

  return b;
end $$;
revoke all on function public.umrah_departure_publication_blockers(uuid) from public, anon;
grant execute on function public.umrah_departure_publication_blockers(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 10. Offer snapshot. Public offer only: no passengers, no supplier costs.
-- ----------------------------------------------------------------------------
create function public._umrah_local_instant(p_date date, p_offset integer, p_time time, p_tz text)
returns timestamptz language sql immutable as $$
  select case when p_time is null then null else ((p_date + p_offset) + p_time) at time zone p_tz end;
$$;
revoke all on function public._umrah_local_instant(date, integer, time, text) from public, anon, authenticated;

create function public._umrah_offer_snapshot(p_departure uuid, p_departure_date date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d public.umrah_package_departures;
  p public.umrah_packages;
  dep date;
  ret date;
  inc text[];
  hotels jsonb;
  flights jsonb;
  transfers jsonb;
  services jsonb := '[]'::jsonb;
begin
  select * into d from public.umrah_package_departures where id = p_departure;
  select * into p from public.umrah_packages where id = d.package_id;
  dep := coalesce(p_departure_date, d.departure_date);
  ret := dep + p.duration_days - 1;
  select coalesce(array_agg(x), '{}') into inc from jsonb_array_elements_text(p.includes) x;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', h.id, 'city', h.city, 'name', h.name, 'starRating', h.star_rating, 'distanceToHaramM', h.distance_to_haram_m,
      'nights', h.nights, 'startDay', h.stay_start_day,
      'checkIn', dep + (h.stay_start_day - 1), 'checkOut', dep + (h.stay_start_day - 1) + h.nights,
      'roomType', h.room_type, 'roomDescription', h.room_description, 'mealPlan', h.meal_plan,
      'amenities', to_jsonb(h.amenities), 'accessibility', h.accessibility_info,
      'checkInTime', h.check_in_time, 'checkOutTime', h.check_out_time, 'basis', h.property_basis, 'address', h.address,
      'photos', coalesce((select jsonb_agg(jsonb_build_object('path', m.storage_path, 'alt', m.alt_text) order by m.sort_order, m.created_at)
                            from public.umrah_package_media m where m.hotel_id = h.id and m.archived_at is null), '[]'::jsonb)
    ) order by h.stay_start_day nulls last, h.sort_order), '[]'::jsonb)
    into hotels from public.umrah_package_hotels h where h.package_id = p.id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', f.id, 'direction', f.direction, 'legNo', f.leg_no, 'origin', f.origin_iata, 'destination', f.destination_iata,
      'originTz', f.origin_tz, 'destinationTz', f.destination_tz,
      'departsAt', public._umrah_local_instant(case when f.direction = 'outbound' then dep else ret end, f.depart_day_offset, f.depart_local_time, f.origin_tz),
      'arrivesAt', public._umrah_local_instant(case when f.direction = 'outbound' then dep else ret end, f.arrive_day_offset, f.arrive_local_time, f.destination_tz),
      'schedulePending', f.schedule_pending, 'airline', f.airline, 'flightNumber', f.flight_number, 'cabin', f.cabin_class,
      'baggage', f.baggage_note, 'inclusion', f.inclusion, 'substitution', f.substitution_note
    ) order by f.direction, f.leg_no), '[]'::jsonb)
    into flights from public.umrah_package_flight_plans f where f.package_id = p.id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'kind', t.kind, 'day', t.day_number,
      'date', case when t.day_number is not null then dep + (t.day_number - 1) when t.kind = 'arrival_pickup' then dep when t.kind = 'departure_drop' then ret end,
      'from', t.from_location, 'to', t.to_location, 'localTime', t.local_time, 'timezone', t.timezone,
      'operator', t.operator_name, 'operatorPending', t.operator_pending, 'vehicleType', t.vehicle_type,
      'vehicleCount', t.vehicle_count, 'seatCapacity', t.seat_capacity, 'luggageCapacity', t.luggage_capacity,
      'airConditioned', t.air_conditioned, 'accessible', t.accessible, 'notes', t.notes, 'inclusion', t.inclusion,
      'photos', coalesce((select jsonb_agg(jsonb_build_object('path', m.storage_path, 'alt', m.alt_text) order by m.sort_order, m.created_at)
                            from public.umrah_package_media m where m.transfer_id = t.id and m.archived_at is null), '[]'::jsonb)
    ) order by t.sort_order, t.day_number nulls first, t.created_at), '[]'::jsonb)
    into transfers from public.umrah_package_transfers t where t.package_id = p.id;

  -- Required services: what fulfillment must evidence for this offer.
  if 'flights' = any (inc) then
    if exists (select 1 from public.umrah_package_flight_plans where package_id = p.id and direction = 'outbound' and inclusion = 'included') then
      services := services || jsonb_build_object('key', 'flight:outbound', 'kind', 'outbound_flight', 'title', 'Outbound flight');
    end if;
    if exists (select 1 from public.umrah_package_flight_plans where package_id = p.id and direction = 'return' and inclusion = 'included') then
      services := services || jsonb_build_object('key', 'flight:return', 'kind', 'return_flight', 'title', 'Return flight');
    end if;
  end if;
  if 'hotel' = any (inc) then
    select services || coalesce(jsonb_agg(jsonb_build_object(
        'key', 'hotel:' || h.id, 'kind', 'hotel_stay', 'title', h.name, 'nights', h.nights,
        'checkIn', dep + (h.stay_start_day - 1), 'checkOut', dep + (h.stay_start_day - 1) + h.nights,
        'propertyName', h.name, 'basis', h.property_basis) order by h.stay_start_day nulls last, h.sort_order), '[]'::jsonb)
      into services from public.umrah_package_hotels h where h.package_id = p.id;
  end if;
  if 'transport' = any (inc) then
    select services || coalesce(jsonb_agg(jsonb_build_object(
        'key', 'transfer:' || t.id, 'kind', 'transfer', 'title', t.from_location || ' – ' || t.to_location,
        'transferKind', t.kind) order by t.sort_order, t.day_number nulls first), '[]'::jsonb)
      into services from public.umrah_package_transfers t where t.package_id = p.id and t.inclusion = 'included';
  end if;
  if 'visa' = any (inc) then
    services := services || jsonb_build_object('key', 'visa', 'kind', 'visa', 'title', 'Umrah visa');
  end if;

  return jsonb_build_object(
    'schema', 1,
    'package', jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'name', p.name, 'tagline', p.tagline, 'description', p.description,
      'durationDays', p.duration_days, 'organizer', p.organizer_name, 'origin', p.origin_iata, 'destination', p.destination_iata,
      'contact', jsonb_build_object('name', p.contact_person_name, 'phone', p.contact_person_phone, 'email', p.contact_person_email),
      'includes', p.includes, 'mealsNote', p.meals_note, 'facilities', p.facilities, 'images', p.images, 'currency', p.currency),
    'departure', jsonb_build_object(
      'id', d.id, 'departureDate', dep, 'returnDate', ret, 'totalSeats', d.total_seats,
      'formationClosesAt', d.formation_closes_at, 'paymentCutoffAt', d.payment_cutoff_at,
      'paymentWindowHours', d.payment_window_hours, 'terms', d.request_terms, 'audience', d.audience),
    'pricing', jsonb_build_object(
      'basePrice', coalesce(d.price_override, p.base_price),
      'sharing', coalesce((select jsonb_agg(jsonb_build_object('sharing', x.sharing, 'price', x.price) order by x.sharing)
                             from public.umrah_package_pricing x where x.package_id = p.id), '[]'::jsonb)),
    'hotels', hotels,
    'flights', flights,
    'transfers', transfers,
    'itinerary', coalesce((select jsonb_agg(jsonb_build_object('day', i.day_number, 'title', i.title, 'description', i.description) order by i.day_number)
                             from public.umrah_itinerary_days i where i.package_id = p.id), '[]'::jsonb),
    'requiredServices', services
  );
end $$;
revoke all on function public._umrah_offer_snapshot(uuid, date) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 11. Publish a versioned departure
-- ----------------------------------------------------------------------------
create function public._umrah_insert_version(p_departure uuid, p_snapshot jsonb, p_source text, p_actor uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_pkg uuid; v_no integer; v_id uuid;
begin
  select package_id into v_pkg from public.umrah_package_departures where id = p_departure;
  -- Serialise version numbering per package.
  perform pg_advisory_xact_lock(hashtextextended('umrah_version:' || v_pkg::text, 0));
  select coalesce(max(version_no), 0) + 1 into v_no from public.umrah_package_versions where package_id = v_pkg;
  insert into public.umrah_package_versions (package_id, departure_id, version_no, source, snapshot, content_hash, published_by)
  values (v_pkg, p_departure, v_no, p_source, p_snapshot, md5(p_snapshot::text), p_actor)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public._umrah_insert_version(uuid, jsonb, text, uuid) from public, anon, authenticated;

create function public.admin_publish_umrah_departure(p_departure uuid, p_expected_revision integer)
returns uuid language plpgsql security definer set search_path = public as $$
declare d public.umrah_package_departures; p public.umrah_packages; blockers jsonb; snap jsonb; v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into d from public.umrah_package_departures where id = p_departure for update;
  if not found then raise exception 'Departure not found.' using detail = 'NOT_FOUND'; end if;
  select * into p from public.umrah_packages where id = d.package_id for update;
  if d.revision <> p_expected_revision then raise exception 'This pool changed. Reload and try again.' using detail = 'REVISION_CONFLICT'; end if;
  if d.offer_model <> 'versioned' then raise exception 'Legacy pools publish with the package.' using detail = 'POOL_CLOSED'; end if;
  if exists (select 1 from public.umrah_pool_requests where departure_id = d.id) then
    raise exception 'This pool has requests. Propose an amendment instead.' using detail = 'VERSION_CHANGED';
  end if;
  if d.formation_status not in ('draft', 'forming') or d.status <> 'open' then
    raise exception 'This pool cannot be published.' using detail = 'POOL_CLOSED';
  end if;
  blockers := public.umrah_departure_publication_blockers(d.id);
  if jsonb_array_length(blockers) > 0 then
    raise exception '%', blockers->0->>'message' using detail = 'PUBLICATION_INCOMPLETE';
  end if;
  snap := public._umrah_offer_snapshot(d.id);
  -- Republishing identical content keeps the current version.
  if d.version_id is not null and exists (select 1 from public.umrah_package_versions v where v.id = d.version_id and v.content_hash = md5(snap::text)) then
    v_id := d.version_id;
  else
    v_id := public._umrah_insert_version(d.id, snap, 'publish', auth.uid());
  end if;
  update public.umrah_package_departures
     set version_id = v_id, formation_status = 'forming', revision = revision + 1
   where id = d.id;
  if p.status <> 'published' then
    update public.umrah_packages set status = 'published', updated_at = now() where id = p.id;
  end if;
  insert into public.umrah_pool_events (departure_id, event_key, kind, actor_id, processed_at)
  values (d.id, 'publish:' || v_id::text, 'published', auth.uid(), now()) on conflict (event_key) do nothing;
  return v_id;
end $$;
revoke all on function public.admin_publish_umrah_departure(uuid, integer) from public, anon;
grant execute on function public.admin_publish_umrah_departure(uuid, integer) to authenticated;

-- Configuring a request-first departure works for both audiences; the
-- audience itself is set by admin_set_umrah_departure_audience.
create or replace function public.configure_umrah_request_pool(p_departure_id uuid,p_closes_at timestamptz,p_cutoff_at timestamptz,p_window integer,p_terms text)
returns void language plpgsql security definer set search_path=public as $$
declare d public.umrah_package_departures; p public.umrah_packages;
begin
 if not public.is_admin() then raise exception 'Admin access required.'; end if;
 if not coalesce((select value='true'::jsonb from public.platform_settings where key='umrah_request_pools_enabled'),false) then raise exception 'Request-first pools are not enabled.'; end if;
 select * into d from public.umrah_package_departures where id=p_departure_id for update;
 select * into p from public.umrah_packages where id=d.package_id;
 if d.id is null or p.package_type<>'group' then raise exception 'Select a group departure.'; end if;
 if d.booked_seats<>0 or d.offline_seats<>0 or exists(select 1 from public.umrah_pool_requests where departure_id=d.id) or exists(select 1 from public.umrah_bookings where departure_id=d.id) then raise exception 'Configure a departure without bookings.'; end if;
 if d.offer_model='legacy' and p.status='published' then raise exception 'Configure an unpublished departure without bookings.'; end if;
 if d.offer_model='versioned' and d.version_id is not null then raise exception 'Published pools change through an amendment.' using detail='POOL_CLOSED'; end if;
 if d.formation_status not in ('draft','forming') then raise exception 'This pool can no longer be configured.'; end if;
 if p_closes_at is null or p_closes_at<=now() then raise exception 'Choose a future formation deadline.'; end if;
 update public.umrah_package_departures set booking_mode='request_then_pay',
   formation_status=case when offer_model='versioned' then 'draft' else formation_status end,
   formation_closes_at=p_closes_at,payment_cutoff_at=p_cutoff_at,payment_window_hours=p_window,request_terms=p_terms,
   revision=revision+1 where id=d.id;
end $$;

-- ----------------------------------------------------------------------------
-- 12. Audience. Replaces eligibility atomically; existing bookings keep their
--     agency ownership because they reference agency_id directly.
-- ----------------------------------------------------------------------------
create function public.admin_set_umrah_departure_audience(
  p_departure uuid, p_audience text, p_direct boolean, p_agency_policy text, p_agency_ids uuid[], p_expected_revision integer)
returns void language plpgsql security definer set search_path = public as $$
declare d public.umrah_package_departures; ids uuid[] := coalesce(p_agency_ids, '{}'); bad integer; v_pkg_private boolean;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into d from public.umrah_package_departures where id = p_departure for update;
  if not found then raise exception 'Departure not found.' using detail = 'NOT_FOUND'; end if;
  if d.revision <> p_expected_revision then raise exception 'This pool changed. Reload and try again.' using detail = 'REVISION_CONFLICT'; end if;
  if p_audience not in ('public', 'selected_agencies') or p_agency_policy not in ('none', 'all_eligible', 'selected') then
    raise exception 'Choose a valid audience.' using detail = 'INVALID_AUDIENCE';
  end if;
  if p_audience = 'selected_agencies' and (p_direct or p_agency_policy <> 'selected') then
    raise exception 'Selected-agency pools accept only the selected agencies.' using detail = 'INVALID_AUDIENCE';
  end if;
  if p_audience = 'public' and not p_direct and p_agency_policy = 'none' then
    raise exception 'Allow direct customers or agencies.' using detail = 'INVALID_AUDIENCE';
  end if;
  if p_agency_policy = 'selected' and cardinality(ids) = 0 then
    raise exception 'Select at least one agency.' using detail = 'AGENCY_NOT_ELIGIBLE';
  end if;
  if cardinality(ids) > 200 then raise exception 'Select at most 200 agencies.'; end if;
  select count(*) into bad from unnest(ids) x(id)
   where not exists (select 1 from public.agencies a where a.id = x.id and a.status = 'active'
                       and (coalesce(array_length(a.allowed_products, 1), 0) = 0 or 'umrah' = any (a.allowed_products)));
  if bad > 0 then raise exception 'Every selected agency must be active and allowed to sell Umrah.' using detail = 'AGENCY_NOT_ELIGIBLE'; end if;
  -- Narrowing the audience after enrollment would strand applicants.
  if exists (select 1 from public.umrah_pool_requests r where r.departure_id = d.id and r.status in ('requested', 'payment_due', 'paid')
               and ((r.agency_id is null and not p_direct)
                    or (r.agency_id is not null and p_agency_policy = 'none')
                    or (r.agency_id is not null and p_agency_policy = 'selected' and not (r.agency_id = any (ids))))) then
    raise exception 'Existing applicants must stay eligible.' using detail = 'AGENCY_NOT_ELIGIBLE';
  end if;

  update public.umrah_package_departures
     set audience = p_audience, direct_enrollment = p_direct, agency_enrollment = p_agency_policy, revision = revision + 1
   where id = d.id;
  delete from public.umrah_departure_agencies where departure_id = d.id and not (agency_id = any (ids));
  insert into public.umrah_departure_agencies (departure_id, agency_id, added_by)
  select d.id, x.id, auth.uid() from unnest(ids) x(id)
  on conflict do nothing;
  if p_agency_policy <> 'selected' then delete from public.umrah_departure_agencies where departure_id = d.id; end if;

  -- Keep the package-level read policy aligned: private only when every
  -- departure is agency-only; linked agencies are the union of departures.
  select bool_and(audience = 'selected_agencies') into v_pkg_private from public.umrah_package_departures where package_id = d.package_id;
  perform set_config('sts.umrah_audience_sync', d.package_id::text, true);
  update public.umrah_packages set pool_visibility = case when v_pkg_private then 'private' else 'public' end where id = d.package_id
    and pool_visibility is distinct from case when v_pkg_private then 'private' else 'public' end;
  insert into public.umrah_package_agencies (package_id, agency_id)
  select d.package_id, x.agency_id from public.umrah_departure_agencies x
    join public.umrah_package_departures y on y.id = x.departure_id
   where y.package_id = d.package_id
  on conflict do nothing;
  perform set_config('sts.umrah_audience_sync', '', true);

  insert into public.umrah_pool_events (departure_id, event_key, kind, actor_id, processed_at)
  values (d.id, gen_random_uuid()::text, 'audience_changed', auth.uid(), now());
end $$;
revoke all on function public.admin_set_umrah_departure_audience(uuid, text, boolean, text, uuid[], integer) from public, anon;
grant execute on function public.admin_set_umrah_departure_audience(uuid, text, boolean, text, uuid[], integer) to authenticated;

-- Pool visibility is an accepted term, except when it is only being kept in
-- step with departure audiences above.
create or replace function public.guard_umrah_pool_package() returns trigger
language plpgsql security definer set search_path = public as $$
begin
 if exists(select 1 from public.umrah_package_departures d join public.umrah_pool_requests r on r.departure_id=d.id where d.package_id=old.id)
 and (new.base_price,new.currency,new.duration_days,new.package_type,new.origin_iata,new.destination_iata,new.includes,new.accommodation_details,new.meals_note,new.flight_details,new.transport_details,new.nights_makkah,new.nights_madinah)
 is distinct from (old.base_price,old.currency,old.duration_days,old.package_type,old.origin_iata,old.destination_iata,old.includes,old.accommodation_details,old.meals_note,old.flight_details,old.transport_details,old.nights_makkah,old.nights_madinah) then
  raise exception 'Accepted package terms are locked.';
 end if;
 if new.pool_visibility is distinct from old.pool_visibility
    and coalesce(current_setting('sts.umrah_audience_sync', true), '') <> old.id::text
    and exists(select 1 from public.umrah_package_departures d join public.umrah_pool_requests r on r.departure_id=d.id where d.package_id=old.id) then
  raise exception 'Accepted package terms are locked.';
 end if;
 if new.status='published' and exists(select 1 from public.umrah_package_departures where package_id=new.id and booking_mode='request_then_pay') then
  if coalesce(jsonb_array_length(new.images),0)=0 then raise exception 'Upload a cover image before publishing.'; end if;
  if exists(select 1 from public.umrah_package_departures where package_id=new.id and booking_mode='request_then_pay' and formation_status='draft' and offer_model='legacy' and formation_closes_at<=now()) then raise exception 'Choose a future formation deadline.'; end if;
 end if;
 return new;
end $$;

-- Package-level agency links: one atomic replacement. Agencies holding
-- requests or bookings on a selected-agency departure stay linked.
create function public.admin_replace_umrah_package_agencies(p_package uuid, p_agency_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare ids uuid[] := coalesce(p_agency_ids, '{}'); bad integer; p public.umrah_packages;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into p from public.umrah_packages where id = p_package for update;
  if not found then raise exception 'Package not found.' using detail = 'NOT_FOUND'; end if;
  if cardinality(ids) > 200 then raise exception 'Select at most 200 agencies.'; end if;
  select count(*) into bad from unnest(ids) x(id) where not exists (select 1 from public.agencies a where a.id = x.id and a.status = 'active');
  if bad > 0 then raise exception 'Every selected agency must be active.' using detail = 'AGENCY_NOT_ELIGIBLE'; end if;
  if p.pool_visibility = 'private' and p.status = 'published' and cardinality(ids) = 0 then
    raise exception 'Assign an agency before publishing a private Umrah pool.' using detail = 'AGENCY_NOT_ELIGIBLE';
  end if;
  if exists (select 1 from public.umrah_departure_agencies x join public.umrah_package_departures d on d.id = x.departure_id
               where d.package_id = p.id and not (x.agency_id = any (ids))
                 and exists (select 1 from public.umrah_pool_requests r where r.departure_id = d.id and r.agency_id = x.agency_id
                               and r.status in ('requested', 'payment_due', 'paid'))) then
    raise exception 'An agency with active requests cannot be removed.' using detail = 'AGENCY_NOT_ELIGIBLE';
  end if;
  delete from public.umrah_package_agencies where package_id = p.id and not (agency_id = any (ids));
  insert into public.umrah_package_agencies (package_id, agency_id) select p.id, x.id from unnest(ids) x(id) on conflict do nothing;
end $$;
revoke all on function public.admin_replace_umrah_package_agencies(uuid, uuid[]) from public, anon;
grant execute on function public.admin_replace_umrah_package_agencies(uuid, uuid[]) to authenticated;

-- Any edit to a departure's configuration bumps its revision, so a stale
-- editor gets REVISION_CONFLICT instead of silently overwriting.
create function public.bump_umrah_departure_revision() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.departure_date, new.return_date, new.total_seats, new.price_override, new.sales_close_days, new.status)
     is distinct from (old.departure_date, old.return_date, old.total_seats, old.price_override, old.sales_close_days, old.status)
     and new.revision = old.revision then
    new.revision := old.revision + 1;
  end if;
  return new;
end $$;
create trigger bump_umrah_departure_revision before update on public.umrah_package_departures
  for each row execute function public.bump_umrah_departure_revision();
