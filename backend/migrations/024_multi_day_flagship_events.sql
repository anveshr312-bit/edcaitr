-- =============================================================================
-- Migration 024: Multi-Day & Flagship Events
-- =============================================================================

-- 1. Flagship / Sub-Event / Multi-Day columns on events
alter table public.events
  add column if not exists parent_event_id uuid references public.events(id) on delete set null,
  add column if not exists event_kind text not null default 'standalone'
    check (event_kind in ('standalone', 'flagship', 'sub_event')),
  add column if not exists day_number integer,
  add column if not exists access_mode text not null default 'separate_registration'
    check (access_mode in ('included_in_parent', 'separate_registration'));

create index if not exists idx_events_parent_event_id
  on public.events(parent_event_id)
  where parent_event_id is not null;

-- 2. Per-day attendance_logs
alter table public.attendance_logs
  drop constraint if exists attendance_logs_registration_id_key;

alter table public.attendance_logs
  add column if not exists attendance_date date not null default current_date,
  add column if not exists day_number integer;

create unique index if not exists idx_attendance_unique_per_day
  on public.attendance_logs(registration_id, event_id, attendance_date);

-- 3. Per-day food_coupons (guarded in case food_coupons migration has not been applied)
do $$
begin
  if to_regclass('public.food_coupons') is not null then
    alter table public.food_coupons
      add column if not exists day_number integer,
      add column if not exists redemption_date date;

    create unique index if not exists idx_food_coupons_unique_per_day
      on public.food_coupons(registration_id, meal_type, redemption_date);
  end if;
end $$;

-- 4. Inherit SPOC management from parent flagship event
create or replace function public.can_manage_event(p_event_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_advisor_or_above(p_user_id)
      or public.is_event_spoc(p_event_id, p_user_id)
      or exists (
        select 1
        from public.events e
        where e.id = p_event_id
          and e.parent_event_id is not null
          and public.is_event_spoc(e.parent_event_id, p_user_id)
      );
$$;

-- 5. Multi-day + included_in_parent QR check-in
drop function if exists public.checkin_by_qr(uuid, uuid, uuid);

create or replace function public.checkin_by_qr(
  p_event_id   uuid,
  p_qr_token   uuid,
  p_scanner_id uuid,
  p_day_number integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event           record;
  v_ticket          record;
  v_reg             record;
  v_profile         record;
  v_att             record;
  v_attendance_date date;
  v_day_number      integer;
begin
  if not public.is_rd_or_manager(p_event_id, p_scanner_id) then
    raise exception 'Only approved Core Team, Advisors, or Directors can scan tickets.';
  end if;

  select id, status, google_sheet_id, starts_at, parent_event_id, access_mode, day_number
  into v_event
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

  if v_ticket.event_id <> p_event_id
     and not (
       v_event.access_mode = 'included_in_parent'
       and v_event.parent_event_id is not null
       and v_ticket.event_id = v_event.parent_event_id
     ) then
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

  v_attendance_date := (now() at time zone 'Asia/Kolkata')::date;
  v_day_number := coalesce(
    p_day_number,
    v_event.day_number,
    case
      when v_event.starts_at is not null then
        greatest(1, (v_attendance_date - (v_event.starts_at at time zone 'Asia/Kolkata')::date) + 1)
      else 1
    end
  );

  select * into v_att
  from public.attendance_logs
  where registration_id = v_reg.id
    and event_id = p_event_id
    and attendance_date = v_attendance_date;

  if found then
    return jsonb_build_object(
      'already_checked_in', true,
      'checked_in_at', v_att.checked_in_at,
      'attendance_date', v_att.attendance_date,
      'day_number', coalesce(v_att.day_number, v_day_number),
      'ticket_code', v_ticket.ticket_code,
      'participant_name', coalesce(v_profile.full_name, 'Participant')
    );
  end if;

  insert into public.attendance_logs (
    registration_id,
    event_id,
    checked_in_by,
    attendance_date,
    day_number
  )
  values (
    v_reg.id,
    p_event_id,
    p_scanner_id,
    v_attendance_date,
    v_day_number
  )
  returning * into v_att;

  return jsonb_build_object(
    'already_checked_in', false,
    'attendance_id', v_att.id,
    'checked_in_at', v_att.checked_in_at,
    'attendance_date', v_att.attendance_date,
    'day_number', v_att.day_number,
    'ticket_code', v_ticket.ticket_code,
    'participant_name', coalesce(v_profile.full_name, 'Participant'),
    'participant_category', v_reg.participant_category,
    'organization', coalesce(v_reg.organization, v_profile.college, ''),
    'google_sheet_id', v_event.google_sheet_id
  );
end;
$$;

revoke all on function public.checkin_by_qr(uuid, uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.checkin_by_qr(uuid, uuid, uuid, integer) to service_role;
