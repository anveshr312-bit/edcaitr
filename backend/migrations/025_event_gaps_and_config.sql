-- Migration 025: Event Management System Simplification & Data Gap Fixes
-- Note: academic_years, staff_event_attendance, and event_assignment_history
-- already exist in 019_workspace_analytics_and_history.sql.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS lead_user_id UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS outcome_status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (outcome_status IN ('scheduled', 'conducted', 'cancelled', 'postponed')),
  ADD COLUMN IF NOT EXISTS academic_year_id UUID REFERENCES public.academic_years(id),
  ADD COLUMN IF NOT EXISTS enabled_modules JSONB NOT NULL DEFAULT '{"food_coupons":false,"squads_and_tasks":false,"guests_and_speakers":false,"pre_event_manuals":false,"google_sheet_sync":false}'::jsonb;
