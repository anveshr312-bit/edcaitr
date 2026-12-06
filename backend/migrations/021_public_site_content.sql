-- =============================================================================
-- Migration 021: Persistent Public Website Content Store (CMS)
-- Project: EDC AITR (Entrepreneurship Development Cell, AITR)
-- Apply after: 020_profile_dob_and_birthdays.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.site_settings IS
  'Durable JSONB store for public website copy, initiatives, speakers, investors, partners, history milestones, contact channels, and footer links managed from Workspace Site Content Studio.';

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "site_settings_staff_insert" ON public.site_settings;
CREATE POLICY "site_settings_staff_insert"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.org_memberships m
      WHERE m.user_id = auth.uid()
        AND m.status = 'approved'
        AND m.role IN ('core_team', 'advisor', 'director')
    )
  );

DROP POLICY IF EXISTS "site_settings_staff_update" ON public.site_settings;
CREATE POLICY "site_settings_staff_update"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.org_memberships m
      WHERE m.user_id = auth.uid()
        AND m.status = 'approved'
        AND m.role IN ('core_team', 'advisor', 'director')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.org_memberships m
      WHERE m.user_id = auth.uid()
        AND m.status = 'approved'
        AND m.role IN ('core_team', 'advisor', 'director')
    )
  );
