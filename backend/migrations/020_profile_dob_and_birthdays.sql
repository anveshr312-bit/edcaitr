-- =============================================================================
-- Migration 020: Profile Date of Birth for Team Birthday Notifications
-- Project: EDC AITR (Entrepreneurship Development Cell, AITR)
-- Apply after: 019_workspace_analytics_and_history.sql
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS date_of_birth DATE;

COMMENT ON COLUMN public.profiles.date_of_birth IS
  'Member date of birth used to notify Core Team, Advisors, and Directors of upcoming birthdays (day/month displayed, year kept private).';
