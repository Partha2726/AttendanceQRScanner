-- Each function here has to be all-or-nothing, so it lives in the database.

-- Records a check-in for the active round. Pass a QR token or a participant id.
-- request_id lets a phone repeat a request whose reply was lost and still get CHECKED_IN.
create function public.check_in(
  p_token uuid, p_participant uuid, p_by text, p_method text, p_request uuid
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_round public.rounds;
  v_person public.participants;
  v_log public.attendance_logs;
  v_result text := 'CHECKED_IN';
begin
  select * into v_person from public.participants
   where (p_token is not null and qr_token = p_token) or (p_token is null and id = p_participant);
  if not found then
    return jsonb_build_object('result', 'UNKNOWN');
  end if;

  select * into v_round from public.rounds where is_active for share;
  if not found then
    -- If an admin switched rounds while we waited for the lock, a second look finds the new one.
    select * into v_round from public.rounds where is_active for share;
  end if;
  if not found then
    return jsonb_build_object('result', 'NO_ACTIVE_ROUND');
  end if;

  insert into public.attendance_logs (participant_id, round_id, scanned_by, method, request_id)
  values (v_person.id, v_round.id, p_by, p_method, p_request)
  on conflict (participant_id, round_id) do nothing
  returning * into v_log;

  if not found then
    select * into v_log from public.attendance_logs
     where participant_id = v_person.id and round_id = v_round.id;
    if v_log.request_id is distinct from p_request or p_request is null then
      v_result := 'ALREADY';
    end if;
  end if;

  return jsonb_build_object(
    'result', v_result, 'participantId', v_person.id, 'name', v_person.name,
    'regNumber', v_person.reg_number, 'round', v_round.name,
    'checkedInAt', v_log.checked_in_at, 'scannedBy', v_log.scanned_by);
end $$;

-- Creates a person at the door, checks them in and queues their pass, or does none of it.
create function public.register_walk_in(
  p_name text, p_reg text, p_email text, p_by text, p_request uuid
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  perform 1 from public.rounds where is_active for share;
  if not found then
    perform 1 from public.rounds where is_active for share;
  end if;
  if not found then
    return jsonb_build_object('result', 'NO_ACTIVE_ROUND');
  end if;

  insert into public.participants (name, reg_number, email, is_walk_in, email_status)
  values (btrim(p_name), upper(btrim(p_reg)), lower(btrim(p_email)), true, 'QUEUED')
  on conflict (reg_number) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.participants where reg_number = upper(btrim(p_reg));
    -- A repeat of our own request whose reply was lost.
    if exists (select 1 from public.attendance_logs where participant_id = v_id and request_id = p_request) then
      return public.check_in(null, v_id, p_by, 'WALK_IN', p_request);
    end if;
    return (select jsonb_build_object('result', 'EXISTS', 'participantId', id, 'name', name, 'regNumber', reg_number)
              from public.participants where id = v_id);
  end if;

  return public.check_in(null, v_id, p_by, 'WALK_IN', p_request);
end $$;

create function public.activate_round(p_id uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  -- Serialises two admins activating different rounds at the same moment.
  perform 1 from public.app_state for update;
  if not exists (select 1 from public.rounds where id = p_id) then
    return false;
  end if;
  update public.rounds set is_active = false where is_active and id <> p_id;
  update public.rounds set is_active = true where id = p_id;
  return true;
end $$;

-- Hands out the next emails to send. Only one batch can be open at a time; one that stops
-- reporting is given up after p_lease_seconds and its people go back in the queue.
create function public.claim_email_batch(
  p_size int, p_bulk_cap int, p_walk_in_cap int, p_lease_seconds int
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_state public.app_state;
  v_sent int;
  v_batch uuid := gen_random_uuid();
  v_people jsonb;
  v_waiting int;
begin
  select * into v_state from public.app_state for update;
  if v_state.paused_reason is not null then
    return jsonb_build_object('result', 'PAUSED', 'reason', v_state.paused_reason);
  end if;
  if v_state.batch_until > clock_timestamp() then
    return jsonb_build_object('result', 'BUSY');
  end if;

  update public.participants set claimed_at = null where claimed_at is not null;
  select count(*) into v_sent from public.email_sends where sent_at > clock_timestamp() - interval '24 hours';

  with next as (
    select id, is_walk_in,
           row_number() over (order by is_walk_in desc, created_at, reg_number) as n
      from public.participants where email_status = 'QUEUED'
  ), chosen as (
    select id, n from next
     where n <= p_size and v_sent + n <= case when is_walk_in then p_walk_in_cap else p_bulk_cap end
  ), claimed as (
    update public.participants p set claimed_at = clock_timestamp()
      from chosen c where p.id = c.id
    returning p.id, p.name, p.reg_number, p.email, p.qr_token, p.attempts, c.n
  )
  select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'regNumber', reg_number,
                   'email', email, 'token', qr_token, 'attempts', attempts) order by n)
    into v_people from claimed;

  if v_people is null then
    select count(*) into v_waiting from public.participants where email_status = 'QUEUED';
    return jsonb_build_object('result', case when v_waiting > 0 then 'CAP_REACHED' else 'EMPTY' end);
  end if;

  update public.app_state set batch_id = v_batch,
         batch_until = clock_timestamp() + make_interval(secs => p_lease_seconds);
  return jsonb_build_object('result', 'CLAIMED', 'batchId', v_batch, 'people', v_people);
end $$;

-- Clears attendance. The three options are separate so nobody re-emails everyone by accident.
create function public.reset_event(p_reset_emails boolean, p_new_event boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_state public.app_state;
  v_logs int;
  v_people int := 0;
begin
  select * into v_state from public.app_state for update;
  if v_state.batch_until > clock_timestamp() then
    return jsonb_build_object('result', 'SENDING');
  end if;

  delete from public.attendance_logs where true;
  get diagnostics v_logs = row_count;

  if p_new_event then
    delete from public.participants where true;
    get diagnostics v_people = row_count;
    delete from public.rounds where true;
    delete from public.support_queries where true;
    delete from public.announcements where true;
    delete from public.push_subscriptions where true;
    update public.app_state set event_name = '', event_details = '', paused_reason = null where true;
  elsif p_reset_emails then
    update public.participants
       set email_status = 'PENDING', email_error = null, attempts = 0, claimed_at = null, sent_at = null
     where true;
  end if;
  return jsonb_build_object('result', 'DONE', 'checkIns', v_logs, 'participants', v_people);
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
