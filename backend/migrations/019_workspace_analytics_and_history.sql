-- =============================================================================
-- Migration 019: Workspace Analytics, Staff Attendance, Assignment History,
--                Academic Years, and Explicit Event Outcomes
-- Project: EDC AITR (Entrepreneurship Development Cell, AITR)
-- Apply after: 018_allow_all_core_team_checkin.sql
-- =============================================================================

-- -------------------------------------------------------------------------
-- 1. ACADEMIC YEARS CONFIGURATION
-- -------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academic_years (
  code       TEXT        PRIMARY KEY,
  label      TEXT        NOT NULL,
  starts_on  DATE        NOT NULL,
  ends_on    DATE        NOT NULL,
  is_current BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT academic_years_valid_window CHECK (ends_on > starts_on)
);

-- Ensure at most one current academic year
CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_single_current
  ON public.academic_years (is_current)
  WHERE is_current = true;

-- Seed standard July–June academic year windows
INSERT INTO public.academic_years (code, label, starts_on, ends_on, is_current)
VALUES
  ('2024-25', 'AY 2024–25', DATE '2024-07-01', DATE '2025-06-30', false),
  ('2025-26', 'AY 2025–26', DATE '2025-07-01', DATE '2026-06-30', false),
  ('2026-27', 'AY 2026–27', DATE '2026-07-01', DATE '2027-06-30', true)
ON CONFLICT (code) DO UPDATE
  SET label     = EXCLUDED.label,
      starts_on = EXCLUDED.starts_on,
      ends_on   = EXCLUDED.ends_on;

ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_years_core_read" ON public.academic_years;
CREATE POLICY "academic_years_core_read"
  ON public.academic_years FOR SELECT
  TO authenticated
  USING (public.is_core_team_or_above((SELECT auth.uid())));

DROP POLICY IF EXISTS "academic_years_director_write" ON public.academic_years;
CREATE POLICY "academic_years_director_write"
  ON public.academic_years FOR ALL
  TO authenticated
  USING (public.is_advisor_or_above((SELECT auth.uid())))
  WITH CHECK (public.is_advisor_or_above((SELECT auth.uid())));

-- -------------------------------------------------------------------------
-- 2. EXPLICIT EVENT OUTCOME & ACADEMIC YEAR LINK ON EVENTS
-- -------------------------------------------------------------------------

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS outcome               TEXT,
  ADD COLUMN IF NOT EXISTS conducted_at          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS conducted_verified_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS academic_year_code    TEXT REFERENCES public.academic_years(code);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'events_outcome_check'
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_outcome_check
      CHECK (outcome IN ('conducted', 'cancelled', 'postponed', 'not_conducted') OR outcome IS NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_events_academic_year
  ON public.events (academic_year_code, outcome, status, starts_at DESC);

-- -------------------------------------------------------------------------
-- 3. SEPARATE STAFF EVENT ATTENDANCE RECORDS
-- -------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.staff_event_attendance (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        TEXT        NOT NULL DEFAULT 'present'
                            CHECK (status IN ('present', 'excused', 'absent')),
  checked_in_at TIMESTAMPTZ,
  recorded_by   UUID        REFERENCES public.profiles(id),
  source        TEXT        NOT NULL DEFAULT 'manual'
                            CHECK (source IN ('manual', 'qr', 'roster_sync')),
  note          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT staff_event_attendance_unique UNIQUE (event_id, user_id)
);

DROP TRIGGER IF EXISTS staff_event_attendance_updated_at ON public.staff_event_attendance;
CREATE TRIGGER staff_event_attendance_updated_at
  BEFORE UPDATE ON public.staff_event_attendance
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_staff_attendance_user
  ON public.staff_event_attendance (user_id, status, event_id);

CREATE INDEX IF NOT EXISTS idx_staff_attendance_event
  ON public.staff_event_attendance (event_id, status);

ALTER TABLE public.staff_event_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_attendance_own_read" ON public.staff_event_attendance;
CREATE POLICY "staff_attendance_own_read"
  ON public.staff_event_attendance FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "staff_attendance_manage_read" ON public.staff_event_attendance;
CREATE POLICY "staff_attendance_manage_read"
  ON public.staff_event_attendance FOR SELECT
  TO authenticated
  USING (
    public.is_advisor_or_above((SELECT auth.uid()))
    OR public.can_manage_event(event_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "staff_attendance_manage_write" ON public.staff_event_attendance;
CREATE POLICY "staff_attendance_manage_write"
  ON public.staff_event_attendance FOR ALL
  TO authenticated
  USING (
    public.is_advisor_or_above((SELECT auth.uid()))
    OR public.can_manage_event(event_id, (SELECT auth.uid()))
  )
  WITH CHECK (
    (
      public.is_advisor_or_above((SELECT auth.uid()))
      OR public.can_manage_event(event_id, (SELECT auth.uid()))
    )
    AND public.is_core_team_or_above(user_id)
  );

-- -------------------------------------------------------------------------
-- 4. HISTORICAL TRACKING OF REMOVED / CHANGED EVENT ASSIGNMENTS
-- -------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.event_assignment_history (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_type TEXT        NOT NULL CHECK (assignment_type IN ('spoc', 'team_member')),
  event_id        UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id         UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_code       TEXT,
  is_primary      BOOLEAN     NOT NULL DEFAULT false,
  is_coordinator  BOOLEAN     NOT NULL DEFAULT false,
  action          TEXT        NOT NULL CHECK (action IN ('assigned', 'removed')),
  actor_id        UUID        REFERENCES public.profiles(id),
  assigned_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_assignment_history_user
  ON public.event_assignment_history (user_id, event_id, assigned_at DESC);

CREATE INDEX IF NOT EXISTS idx_assignment_history_event
  ON public.event_assignment_history (event_id, assignment_type);

ALTER TABLE public.event_assignment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_history_own_read" ON public.event_assignment_history;
CREATE POLICY "assignment_history_own_read"
  ON public.event_assignment_history FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "assignment_history_advisor_read" ON public.event_assignment_history;
CREATE POLICY "assignment_history_advisor_read"
  ON public.event_assignment_history FOR SELECT
  TO authenticated
  USING (
    public.is_advisor_or_above((SELECT auth.uid()))
    OR public.can_manage_event(event_id, (SELECT auth.uid()))
  );

-- Trigger functions to preserve event SPOC & team assignments even after removal
CREATE OR REPLACE FUNCTION public.log_spoc_assignment_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.event_assignment_history (
      assignment_type, event_id, user_id, is_primary, action, actor_id, assigned_at
    ) VALUES (
      'spoc', NEW.event_id, NEW.user_id, NEW.is_primary, 'assigned', NEW.assigned_by, NEW.created_at
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.event_assignment_history (
      assignment_type, event_id, user_id, is_primary, action, actor_id, assigned_at, removed_at
    ) VALUES (
      'spoc', OLD.event_id, OLD.user_id, OLD.is_primary, 'removed', auth.uid(), OLD.created_at, now()
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_spoc_assignment_history ON public.event_spocs;
CREATE TRIGGER trg_spoc_assignment_history
  AFTER INSERT OR DELETE ON public.event_spocs
  FOR EACH ROW EXECUTE PROCEDURE public.log_spoc_assignment_history();

CREATE OR REPLACE FUNCTION public.log_team_member_assignment_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.event_assignment_history (
      assignment_type, event_id, user_id, team_code, is_coordinator, action, actor_id, assigned_at
    ) VALUES (
      'team_member', NEW.event_id, NEW.user_id, NEW.team_code, NEW.is_coordinator, 'assigned', NEW.assigned_by, NEW.created_at
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.event_assignment_history (
      assignment_type, event_id, user_id, team_code, is_coordinator, action, actor_id, assigned_at, removed_at
    ) VALUES (
      'team_member', OLD.event_id, OLD.user_id, OLD.team_code, OLD.is_coordinator, 'removed', auth.uid(), OLD.created_at, now()
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_team_member_assignment_history ON public.event_team_members;
CREATE TRIGGER trg_team_member_assignment_history
  AFTER INSERT OR DELETE ON public.event_team_members
  FOR EACH ROW EXECUTE PROCEDURE public.log_team_member_assignment_history();
