-- Migration 029: Per-Event Email Templates & Designer Access
-- Adds email_templates JSONB column to events and helper RPC can_edit_event_email_templates.

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS email_templates JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.can_edit_event_email_templates(
  p_event_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.can_manage_event(p_event_id, p_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.event_team_members etm
      WHERE etm.event_id = p_event_id
        AND etm.user_id = p_user_id
        AND etm.team_code = 'DESIGN'
        AND public.is_core_team_or_above(p_user_id)
    );
$$;

REVOKE ALL ON FUNCTION public.can_edit_event_email_templates(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_edit_event_email_templates(uuid, uuid) TO authenticated, service_role;
