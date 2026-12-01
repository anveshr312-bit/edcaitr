-- =============================================================================
-- Migration 018: Allow any approved Core Team, Advisor, or Director to scan QR
-- =============================================================================

create or replace function public.is_rd_or_manager(p_event_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_manage_event(p_event_id, p_user_id)
      or public.is_core_team_or_above(p_user_id);
$$;

create or replace function public.checkin_by_qr(
  p_event_id   uuid,
  p_qr_token   uuid,
  p_scanner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event   record;
  v_ticket  record;
  v_reg     record;
  v_profile record;
  v_att     record;
begin
  if not public.is_rd_or_manager(p_event_id, p_scanner_id) then
    raise exception 'Only approved Core Team, Advisors, or Directors can scan tickets.';
  end if;

  select id, status, google_sheet_id into v_event
  from public.events
  where id = p_event_id;

  if not found then
    raise exception 'Event not found.';
  end if;

  if v_event.status in ('closed', 'archived', 'cancelled') then
    raise exception 'Event is closed. Check-ins are disabled.';
  end if;

  select * into v_ticket
  from public.tickets
  where qr_token = p_qr_token;

  if not found then
    raise exception 'Invalid ticket QR code.';
  end if;

  if v_ticket.event_id <> p_event_id then
    raise exception 'Wrong event: this ticket belongs to a different event.';
  end if;

  select * into v_reg
  from public.registrations
  where id = v_ticket.registration_id
  for update;

  if v_reg.status <> 'confirmed' then
    raise exception 'Registration is % and cannot be checked in.', v_reg.status;
  end if;

  select full_name, college into v_profile
  from public.profiles
  where id = v_reg.user_id;

  select * into v_att
  from public.attendance_logs
  where registration_id = v_reg.id;

  if found then
    return jsonb_build_object(
      'already_checked_in', true,
      'checked_in_at', v_att.checked_in_at,
      'ticket_code', v_ticket.ticket_code,
      'participant_name', coalesce(v_profile.full_name, 'Participant')
    );
  end if;

  insert into public.attendance_logs (registration_id, event_id, checked_in_by)
  values (v_reg.id, p_event_id, p_scanner_id)
  returning * into v_att;

  return jsonb_build_object(
    'already_checked_in', false,
    'attendance_id', v_att.id,
    'checked_in_at', v_att.checked_in_at,
    'ticket_code', v_ticket.ticket_code,
    'participant_name', coalesce(v_profile.full_name, 'Participant'),
    'participant_category', v_reg.participant_category,
    'organization', coalesce(v_reg.organization, v_profile.college, ''),
    'google_sheet_id', v_event.google_sheet_id
  );
end;
$$;

revoke all on function public.checkin_by_qr(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.checkin_by_qr(uuid, uuid, uuid) to service_role;
