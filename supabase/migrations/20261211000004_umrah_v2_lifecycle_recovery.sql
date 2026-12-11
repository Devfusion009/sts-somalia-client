-- Umrah v2 lifecycle: bounded payment holds, confirmation deadlines,
-- offer amendments with applicant consent, pool and operations summaries.

-- ----------------------------------------------------------------------------
-- 1. Expiry sweep.
--    - Bank instructions with no proof expire with the invitation.
--    - Submitted proof gets a bounded review window, then an admin alert.
--    - A provider attempt with an unknown outcome is escalated for
--      reconciliation; the place is never released while money may exist.
--    - A full pool waiting for confirmation alerts admin before and after
--      its confirmation deadline instead of stranding silently.
-- ----------------------------------------------------------------------------
create or replace function public.expire_umrah_pool_requests()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  d record; r public.umrah_pool_requests; n int := 0; alerts int := 0;
  v_review_hours numeric;
  has_succeeded boolean; has_review boolean; has_processing boolean;
begin
  begin
    v_review_hours := (public.umrah_setting('paymentReviewHours'))::text::numeric;
  exception when others then
    v_review_hours := null;
  end;
  v_review_hours := coalesce(v_review_hours, 48);

  -- Forming requests have no orders. Cancel only unactivated groups.
  for d in select id from public.umrah_package_departures where booking_mode = 'request_then_pay' and formation_status = 'forming'
            and formation_closes_at <= now() for update skip locked loop
    for r in select * from public.umrah_pool_requests where departure_id = d.id and status = 'requested' order by id for update loop
      update public.umrah_pool_requests set status = 'cancelled', closed_reason = 'The group did not fill before its formation deadline.' where id = r.id;
      perform public.queue_umrah_pool_notice(r.id, 'cancelled'); n := n + 1;
    end loop;
    update public.umrah_package_departures set formation_status = 'cancelled' where id = d.id;
  end loop;

  -- Full pools awaiting confirmation.
  for d in select x.id, x.package_id, x.departure_date,
                  coalesce(x.confirmation_deadline, x.payment_cutoff_at - x.payment_window_hours * interval '1 hour') as deadline
             from public.umrah_package_departures x
            where x.booking_mode = 'request_then_pay' and x.formation_status = 'activation_pending' loop
    if now() > d.deadline then
      update public.umrah_package_departures set activation_error = 'Confirmation deadline passed. Cancel the pool or propose new dates.'
       where id = d.id and activation_error is distinct from 'Confirmation deadline passed. Cancel the pool or propose new dates.';
      insert into public.umrah_pool_events (departure_id, event_key, kind, processed_at) values (d.id, d.id || ':confirm_overdue', 'confirmation_overdue', now())
        on conflict (event_key) do nothing;
      if found then
        perform public._notify_platform_admins('umrah_pool_confirmation_overdue', 'Pool confirmation overdue',
          (select name from public.umrah_packages where id = d.package_id) || ' — ' || to_char(d.departure_date, 'DD Mon YYYY'),
          jsonb_build_object('href', '/admin/umrah/pool/' || d.package_id, 'departure_id', d.id));
        alerts := alerts + 1;
      end if;
    elsif now() > d.deadline - interval '24 hours' then
      insert into public.umrah_pool_events (departure_id, event_key, kind, processed_at) values (d.id, d.id || ':confirm_due', 'confirmation_due', now())
        on conflict (event_key) do nothing;
      if found then
        perform public._notify_platform_admins('umrah_pool_confirmation_due', 'Pool confirmation due within 24 hours',
          (select name from public.umrah_packages where id = d.package_id) || ' — ' || to_char(d.departure_date, 'DD Mon YYYY'),
          jsonb_build_object('href', '/admin/umrah/pool/' || d.package_id, 'departure_id', d.id));
        alerts := alerts + 1;
      end if;
    end if;
  end loop;

  -- Lock orders before requests/departures, matching provider settlement.
  for d in select o.id from public.orders o join public.umrah_pool_requests q on q.order_id = o.id
            where q.status = 'payment_due' and q.payment_due_at <= now() order by o.id for update of o skip locked loop
    select * into r from public.umrah_pool_requests where order_id = d.id for update;
    if r.status <> 'payment_due' then continue; end if;
    has_succeeded := exists (select 1 from public.payments where order_id = d.id and status = 'succeeded');
    if has_succeeded then continue; end if;

    -- Instructions that were never acted on expire with the invitation.
    update public.payments p set status = 'failed', updated_at = now()
     where p.order_id = d.id and p.status = 'requires_action'
       and not exists (select 1 from public.payment_proofs pp where pp.payment_id = p.id and pp.status = 'submitted');

    has_review := exists (select 1 from public.payments p join public.payment_proofs pp on pp.payment_id = p.id
                           where p.order_id = d.id and p.status = 'requires_action' and pp.status = 'submitted');
    has_processing := exists (select 1 from public.payments where order_id = d.id and status = 'processing');

    if has_review then
      if r.payment_due_at + v_review_hours * interval '1 hour' < now() then
        insert into public.umrah_pool_events (departure_id, request_id, event_key, kind, last_error)
        values (r.departure_id, r.id, 'review-overdue:' || r.id, 'payment_review_overdue', 'Bank transfer proof awaiting review past the hold window.')
        on conflict (event_key) do nothing;
        if found then
          perform public._notify_platform_admins('umrah_payment_review_overdue', 'Umrah payment proof overdue', r.reference,
            jsonb_build_object('href', '/admin/umrah/bookings/requests/' || r.id, 'request_id', r.id));
          alerts := alerts + 1;
        end if;
      end if;
      continue;
    end if;
    if has_processing then
      insert into public.umrah_pool_events (departure_id, request_id, event_key, kind, last_error)
      values (r.departure_id, r.id, 'processing-stuck:' || r.id, 'payment_reconciliation', 'Provider outcome unknown after the payment deadline.')
      on conflict (event_key) do nothing;
      if found then
        perform public._notify_platform_admins('umrah_payment_reconciliation', 'Umrah payment needs reconciliation', r.reference,
          jsonb_build_object('href', '/admin/umrah/bookings/requests/' || r.id, 'request_id', r.id));
        alerts := alerts + 1;
      end if;
      continue;
    end if;

    update public.umrah_pool_requests set status = 'expired', closed_reason = 'Payment deadline expired.' where id = r.id;
    perform public._apply_order_cancellation(d.id, 'Umrah payment deadline expired.');
    perform public.queue_umrah_pool_notice(r.id, 'expired'); n := n + 1;
  end loop;

  -- One reminder per invitation, only while unpaid and nothing is in flight.
  for r in select * from public.umrah_pool_requests q where status = 'payment_due' and payment_due_at > now() and payment_due_at <= now() + interval '24 hours'
            and not exists (select 1 from public.payments where order_id = q.order_id and status in ('succeeded', 'processing', 'requires_action')) loop
    perform public.queue_umrah_pool_notice(r.id, 'reminder');
  end loop;
  return jsonb_build_object('expired', n, 'alerts', alerts);
end $$;
revoke all on function public.expire_umrah_pool_requests() from public, anon, authenticated;
grant execute on function public.expire_umrah_pool_requests() to service_role;

-- Admin resolves a reconciliation or review alert once the money is clear.
create function public.admin_resolve_umrah_pool_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  update public.umrah_pool_events set processed_at = now(), actor_id = auth.uid()
   where id = p_event and kind in ('payment_reconciliation', 'payment_review_overdue') and processed_at is null;
  if not found then raise exception 'Alert not found.' using detail = 'NOT_FOUND'; end if;
end $$;
revoke all on function public.admin_resolve_umrah_pool_event(uuid) from public, anon;
grant execute on function public.admin_resolve_umrah_pool_event(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Agreed dates are evidence. Versioned pools change them only through an
--    applied amendment; legacy pools keep their previous behaviour.
-- ----------------------------------------------------------------------------
create or replace function public.sync_umrah_pool_schedule() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.offer_model = 'versioned' then return new; end if;
  update public.umrah_pool_requests set quote_snapshot = quote_snapshot || jsonb_build_object('departureDate', new.departure_date, 'returnDate', new.return_date)
   where departure_id = new.id and status = 'requested';
  return new;
end $$;

create or replace function public.guard_umrah_pool_configuration() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('sts.umrah_amendment', true), '') = old.id::text then
    return new;
  end if;
  if public.is_admin() and old.offer_model = 'legacy' and old.booking_mode = 'request_then_pay' and old.formation_status = 'activation_pending'
     and old.booked_seats = old.total_seats and old.total_seats > 0
     and (new.booking_mode, new.total_seats, new.price_override, new.payment_window_hours, new.request_terms, new.package_id)
       is not distinct from (old.booking_mode, old.total_seats, old.price_override, old.payment_window_hours, old.request_terms, old.package_id)
     and new.departure_date > (now() at time zone 'Africa/Mogadishu')::date
     and new.payment_cutoff_at >= now() + new.payment_window_hours * interval '1 hour'
     and not exists (select 1 from public.umrah_pool_requests where departure_id = old.id and status in ('payment_due', 'paid')) then
    return new;
  end if;
  if exists (select 1 from public.umrah_pool_requests r where r.departure_id = old.id) and
     (new.booking_mode, new.total_seats, new.departure_date, new.return_date, new.price_override, new.formation_closes_at, new.payment_cutoff_at,
      new.payment_window_hours, new.request_terms, new.package_id, new.version_id, new.offer_model)
     is distinct from (old.booking_mode, old.total_seats, old.departure_date, old.return_date, old.price_override, old.formation_closes_at, old.payment_cutoff_at,
      old.payment_window_hours, old.request_terms, old.package_id, old.version_id, old.offer_model) then
    raise exception 'This pool already has requests. Its capacity, dates and terms are locked.';
  end if;
  return new;
end $$;

create or replace function public.admin_confirm_umrah_pool(p_departure uuid, p_departure_date date default null)
returns integer language plpgsql security definer set search_path = public as $$
declare d public.umrah_package_departures; days integer; cutoff timestamptz;
begin
  if not public.is_admin() then raise exception 'Admin access required.'; end if;
  select * into d from public.umrah_package_departures where id = p_departure for update;
  if not found or d.booking_mode <> 'request_then_pay' or d.formation_status <> 'activation_pending' then raise exception 'This pool is not awaiting confirmation.'; end if;
  if d.booked_seats <> d.total_seats or d.total_seats < 1 then raise exception 'The pool must reach its seat target first.'; end if;
  if d.offer_model = 'versioned' then
    if p_departure_date is not null and p_departure_date <> d.departure_date then
      raise exception 'Propose an amendment to change the dates.' using detail = 'VERSION_CHANGED';
    end if;
    if exists (select 1 from public.umrah_offer_amendments where departure_id = d.id and status = 'proposed') then
      raise exception 'Resolve the open amendment first.' using detail = 'VERSION_CHANGED';
    end if;
    if exists (select 1 from public.umrah_pool_requests where departure_id = d.id and status = 'requested' and current_version_id is distinct from d.version_id) then
      raise exception 'Every applicant must be on the current offer.' using detail = 'VERSION_CHANGED';
    end if;
    return public.admin_confirm_umrah_pool_before_schedule(p_departure);
  end if;
  if p_departure_date is not null then
    cutoff := (p_departure_date::timestamp at time zone 'Africa/Mogadishu') - interval '1 second';
    if p_departure_date <= (now() at time zone 'Africa/Mogadishu')::date or cutoff < now() + d.payment_window_hours * interval '1 hour' then
      raise exception 'Choose a departure date after the full payment window.';
    end if;
    select duration_days into days from public.umrah_packages where id = d.package_id;
    update public.umrah_package_departures set departure_date = p_departure_date, return_date = p_departure_date + days - 1,
      formation_closes_at = least(formation_closes_at, now()), payment_cutoff_at = cutoff where id = d.id;
  end if;
  return public.admin_confirm_umrah_pool_before_schedule(p_departure);
end $$;

-- ----------------------------------------------------------------------------
-- 3. Amendments: proposed by admin, accepted per request by its owner,
--    applied only when every active applicant has accepted.
-- ----------------------------------------------------------------------------
create function public.admin_propose_umrah_amendment(p_departure uuid, p_new_departure_date date, p_reason text, p_acceptance_deadline timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare d public.umrah_package_departures; p public.umrah_packages; v_id uuid; snap jsonb; ids uuid[]; v_date date; r record;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into d from public.umrah_package_departures where id = p_departure for update;
  if not found or d.offer_model <> 'versioned' or d.version_id is null then raise exception 'Select a published pool.' using detail = 'NOT_FOUND'; end if;
  if d.formation_status in ('cancelled', 'completed') or d.status <> 'open' then raise exception 'This pool is closed.' using detail = 'POOL_CLOSED'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'Enter the reason.' using detail = 'INVALID_REQUEST'; end if;
  if p_acceptance_deadline is null or p_acceptance_deadline <= now() then raise exception 'Choose a future response deadline.' using detail = 'INVALID_REQUEST'; end if;
  select * into p from public.umrah_packages where id = d.package_id;
  v_date := coalesce(p_new_departure_date, d.departure_date);
  if v_date <= (now() at time zone 'Africa/Mogadishu')::date then raise exception 'Choose a future departure date.' using detail = 'INVALID_REQUEST'; end if;
  if v_date <> d.departure_date and d.formation_status in ('activation_pending', 'forming')
     and (v_date::timestamp at time zone 'Africa/Mogadishu') < now() + d.payment_window_hours * interval '1 hour' then
    raise exception 'Choose a departure date after the full payment window.' using detail = 'INVALID_REQUEST';
  end if;
  snap := public._umrah_offer_snapshot(d.id, v_date);
  if md5(snap::text) = (select content_hash from public.umrah_package_versions where id = d.version_id) then
    raise exception 'Nothing changed from the current offer.' using detail = 'INVALID_REQUEST';
  end if;
  select coalesce(array_agg(id order by id), '{}') into ids from public.umrah_pool_requests
   where departure_id = d.id and status in ('requested', 'payment_due', 'paid');
  begin
    insert into public.umrah_offer_amendments (departure_id, from_version_id, proposed_snapshot, old_schedule, new_schedule, reason,
      affected_request_ids, acceptance_deadline, proposed_by)
    values (d.id, d.version_id, snap,
      jsonb_build_object('departureDate', d.departure_date, 'returnDate', d.return_date),
      jsonb_build_object('departureDate', v_date, 'returnDate', v_date + p.duration_days - 1),
      btrim(p_reason), ids, p_acceptance_deadline, auth.uid())
    returning id into v_id;
  exception when unique_violation then
    raise exception 'An amendment is already open for this pool.' using detail = 'VERSION_CHANGED';
  end;
  for r in select * from public.umrah_pool_requests where id = any (ids) loop
    insert into public.notifications (profile_id, type, title, body, data)
    select distinct x.profile_id, 'umrah_pool_amendment', 'Umrah offer change needs your response', r.reference,
      jsonb_build_object('href', case when r.agency_id is null then '/account/umrah/requests/' else '/agent/umrah/requests/' end || r.id,
                         'request_id', r.id, 'amendment_id', v_id)
      from (select r.booked_by as profile_id
            union select m.profile_id from public.agency_members m where r.agency_id is not null and m.agency_id = r.agency_id
              and m.status = 'active' and m.role_in_agency in ('owner', 'admin', 'booking_staff')) x;
  end loop;
  return v_id;
end $$;

create function public.respond_umrah_amendment(p_amendment uuid, p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a public.umrah_offer_amendments; r public.umrah_pool_requests;
begin
  select * into a from public.umrah_offer_amendments where id = p_amendment for update;
  select * into r from public.umrah_pool_requests where id = p_request;
  if a.id is null or r.id is null or not (r.id = any (a.affected_request_ids))
     or not ((r.agency_id is null and r.customer_id = auth.uid()) or (r.agency_id is not null and public.is_agency_booker(r.agency_id))) then
    raise exception 'Amendment not found.' using detail = 'NOT_FOUND';
  end if;
  if a.status <> 'proposed' then raise exception 'This amendment is closed.' using detail = 'VERSION_CHANGED'; end if;
  if a.acceptance_deadline <= now() then raise exception 'The response deadline has passed.' using detail = 'VERSION_CHANGED'; end if;
  insert into public.umrah_offer_amendment_responses (amendment_id, request_id, decision, decided_by)
  values (a.id, r.id, case when p_accept then 'accepted' else 'declined' end, auth.uid())
  on conflict (amendment_id, request_id) do update set decision = excluded.decision, decided_by = excluded.decided_by, decided_at = now();
  insert into public.umrah_pool_events (departure_id, request_id, event_key, kind, actor_id, processed_at)
  values (a.departure_id, r.id, gen_random_uuid()::text, case when p_accept then 'amendment_accepted' else 'amendment_declined' end, auth.uid(), now());
end $$;

create function public.admin_apply_umrah_amendment(p_amendment uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare a public.umrah_offer_amendments; d public.umrah_package_departures; v_id uuid; missing integer; c record;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into a from public.umrah_offer_amendments where id = p_amendment;
  if a.id is null then raise exception 'Amendment not found.' using detail = 'NOT_FOUND'; end if;
  select * into d from public.umrah_package_departures where id = a.departure_id for update;
  select * into a from public.umrah_offer_amendments where id = p_amendment for update;
  if a.status <> 'proposed' then raise exception 'This amendment is closed.' using detail = 'VERSION_CHANGED'; end if;
  if d.version_id is distinct from a.from_version_id then raise exception 'The offer changed after this proposal.' using detail = 'VERSION_CHANGED'; end if;
  select count(*) into missing from public.umrah_pool_requests r
   where r.id = any (a.affected_request_ids) and r.status in ('requested', 'payment_due', 'paid')
     and not exists (select 1 from public.umrah_offer_amendment_responses x where x.amendment_id = a.id and x.request_id = r.id and x.decision = 'accepted');
  if missing > 0 then
    raise exception '% applicants have not accepted.', missing using detail = 'AMENDMENT_NOT_ACCEPTED';
  end if;
  if exists (select 1 from public.umrah_pool_requests r where r.departure_id = d.id and r.status in ('requested', 'payment_due', 'paid')
               and not (r.id = any (a.affected_request_ids))) then
    raise exception 'New applicants joined after this proposal.' using detail = 'VERSION_CHANGED';
  end if;

  v_id := public._umrah_insert_version(d.id, a.proposed_snapshot, 'amendment', auth.uid());
  perform set_config('sts.umrah_amendment', d.id::text, true);
  update public.umrah_package_departures
     set departure_date = (a.new_schedule->>'departureDate')::date, return_date = (a.new_schedule->>'returnDate')::date,
         version_id = v_id, revision = revision + 1
   where id = d.id;
  update public.umrah_pool_requests
     set current_version_id = v_id,
         quote_snapshot = quote_snapshot || jsonb_build_object('departureDate', a.new_schedule->>'departureDate', 'returnDate', a.new_schedule->>'returnDate',
                                                               'versionId', v_id, 'amendmentId', a.id)
   where id = any (a.affected_request_ids) and status in ('requested', 'payment_due', 'paid');
  update public.umrah_bookings set current_version_id = v_id
   where pool_request_id = any (a.affected_request_ids) and status not in ('cancelled', 'refunded', 'failed');
  for c in select * from public.umrah_fulfillment_cases where departure_id = d.id and status not in ('approved', 'cancelled') loop
    update public.umrah_fulfillment_cases set version_id = v_id, revision = revision + 1, updated_at = now() where id = c.id;
    insert into public.umrah_fulfillment_events (case_id, booking_id, actor_id, event_type, event_key, summary)
    values (c.id, c.booking_id, auth.uid(), 'offer_amended', 'amended:' || c.id || ':' || v_id, jsonb_build_object('amendment', a.id));
  end loop;
  perform set_config('sts.umrah_amendment', '', true);
  update public.umrah_offer_amendments set status = 'applied', to_version_id = v_id, applied_by = auth.uid(), decided_at = now() where id = a.id;
  return v_id;
end $$;

create function public.admin_withdraw_umrah_amendment(p_amendment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  update public.umrah_offer_amendments set status = 'withdrawn', decided_at = now() where id = p_amendment and status = 'proposed';
  if not found then raise exception 'This amendment is closed.' using detail = 'VERSION_CHANGED'; end if;
end $$;

revoke all on function public.admin_propose_umrah_amendment(uuid, date, text, timestamptz), public.respond_umrah_amendment(uuid, uuid, boolean),
  public.admin_apply_umrah_amendment(uuid), public.admin_withdraw_umrah_amendment(uuid) from public, anon;
grant execute on function public.admin_propose_umrah_amendment(uuid, date, text, timestamptz), public.respond_umrah_amendment(uuid, uuid, boolean),
  public.admin_apply_umrah_amendment(uuid), public.admin_withdraw_umrah_amendment(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Receipt copy: payment is not travel confirmation.
-- ----------------------------------------------------------------------------
create or replace function public.notify_customer_order_paid()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_umrah boolean;
begin
  if new.status = 'paid' and new.agency_id is null and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    v_umrah := exists (select 1 from public.umrah_pool_requests r where r.order_id = new.id);
    insert into public.notifications (profile_id, type, title, body, data)
    values (new.customer_id, 'order_paid', 'Payment received',
      case when v_umrah then 'Payment for ' || new.order_number || ' is complete. Travel arrangements are in progress.'
           else 'Payment for ' || new.order_number || ' is complete. Your booking is confirmed.' end,
      jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'total', new.total, 'currency', new.currency));
  end if;
  return new;
end $$;

-- ----------------------------------------------------------------------------
-- 5. Pool summary: allocated, paid and ready places by channel and agency.
-- ----------------------------------------------------------------------------
create function public.admin_umrah_pool_summary(p_departure uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d public.umrah_package_departures; result jsonb;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  select * into d from public.umrah_package_departures where id = p_departure;
  if not found then raise exception 'Departure not found.' using detail = 'NOT_FOUND'; end if;
  with req as (
    select r.*, c.status as case_status
      from public.umrah_pool_requests r
      left join public.umrah_fulfillment_cases c on c.booking_id = r.booking_id
     where r.departure_id = d.id and r.status in ('requested', 'payment_due', 'paid')
  )
  select jsonb_build_object(
    'totalSeats', d.total_seats,
    'allocated', d.booked_seats,
    'remaining', greatest(d.total_seats - d.booked_seats - d.offline_seats, 0),
    'paid', coalesce((select sum(num_pilgrims) from req where status = 'paid'), 0),
    'ready', coalesce((select sum(num_pilgrims) from req where case_status = 'approved'), 0),
    'direct', jsonb_build_object(
      'allocated', coalesce((select sum(num_pilgrims) from req where agency_id is null), 0),
      'paid', coalesce((select sum(num_pilgrims) from req where agency_id is null and status = 'paid'), 0),
      'ready', coalesce((select sum(num_pilgrims) from req where agency_id is null and case_status = 'approved'), 0)),
    'agencies', coalesce((select jsonb_agg(jsonb_build_object('agencyId', g.agency_id, 'name', a.name, 'allocated', g.allocated, 'paid', g.paid, 'ready', g.ready) order by a.name)
        from (select agency_id, sum(num_pilgrims) allocated, sum(num_pilgrims) filter (where status = 'paid') paid,
                     sum(num_pilgrims) filter (where case_status = 'approved') ready
                from req where agency_id is not null group by agency_id) g
        join public.agencies a on a.id = g.agency_id), '[]'::jsonb),
    'cases', coalesce((select jsonb_object_agg(status, n) from (select c.status, count(*) n from public.umrah_fulfillment_cases c where c.departure_id = d.id group by c.status) s), '{}'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.admin_umrah_pool_summary(uuid) from public, anon;
grant execute on function public.admin_umrah_pool_summary(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Operations monitor.
-- ----------------------------------------------------------------------------
create function public.admin_umrah_ops_monitor() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using detail = 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'poolsAwaitingConfirmation', (select count(*) from public.umrah_package_departures where formation_status = 'activation_pending'),
    'confirmationOverdue', (select count(*) from public.umrah_package_departures where formation_status = 'activation_pending'
        and now() > coalesce(confirmation_deadline, payment_cutoff_at - payment_window_hours * interval '1 hour')),
    'paymentReviewsOverdue', (select count(*) from public.umrah_pool_events where kind = 'payment_review_overdue' and processed_at is null),
    'reconciliationOpen', (select count(*) from public.umrah_pool_events where kind = 'payment_reconciliation' and processed_at is null),
    'unassignedPaidCases', (select count(*) from public.umrah_fulfillment_cases where status = 'unassigned'),
    'unacceptedAssignments', (select count(*) from public.umrah_setter_assignments where ended_at is null and accepted_at is null and assigned_at < now() - interval '24 hours'),
    'awaitingReview', (select count(*) from public.umrah_fulfillment_cases where status = 'submitted_for_review' and owner_type = 'sts'),
    'openExceptions', (select count(*) from public.umrah_fulfillment_cases where exception_open),
    'payablesPending', (select count(*) from public.umrah_supplier_payables where status in ('submitted', 'approved')),
    'emailFailed', (select count(*) from public.umrah_pool_email_jobs where status = 'failed')
                   + (select count(*) from public.notifications where email_status = 'failed' and created_at > now() - interval '7 days'),
    'oldestPendingEmailAt', least((select min(created_at) from public.umrah_pool_email_jobs where status in ('pending', 'sending')),
                                  (select min(created_at) from public.notifications where email_status in ('pending', 'sending') and created_at > now() - interval '3 days'))
  );
end $$;
revoke all on function public.admin_umrah_ops_monitor() from public, anon;
grant execute on function public.admin_umrah_ops_monitor() to authenticated;
