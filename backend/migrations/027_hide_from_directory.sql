-- =============================================================================
-- Migration 027: Member Directory Visibility Opt-Out
-- Project: EDC AITR (Entrepreneurship Development Cell, AITR)
-- =============================================================================

-- Allow EDC members (director, advisor, core_team) to optionally hide their
-- name/card from the public Core Team page (/team) and Workspace Anchors page
-- (/workspace/team). Default is false (non-opted / visible).
alter table public.profiles
  add column if not exists hide_from_directory boolean not null default false;

-- Update get_public_team_profiles() to exclude members who opted to hide
create or replace function public.get_public_team_profiles()
returns table (
  id             uuid,
  full_name      text,
  bio            text,
  designation    text,
  linkedin_url   text,
  avatar_ref     text,
  role           public.app_role,
  effective_from date,
  display_order  integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.full_name,
    p.bio,
    p.designation,
    p.linkedin_url,
    p.avatar_ref,
    m.role,
    m.effective_from,
    p.display_order
  from public.profiles p
  join public.org_memberships m
    on m.user_id = p.id
  where p.is_public = true
    and coalesce(p.hide_from_directory, false) = false
    and m.status = 'approved'
    and (m.effective_from is null or m.effective_from <= current_date)
    and m.role in ('director', 'advisor', 'core_team')
    and (m.effective_until is null or m.effective_until > current_date)
  order by
    case m.role
      when 'director'  then 1
      when 'advisor'   then 2
      when 'core_team' then 3
      else 4
    end,
    p.display_order asc,
    p.full_name asc;
$$;
