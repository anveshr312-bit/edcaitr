-- Migration 022: Hot-query composite & partial indexes for Workspace, Portal, and Notifications
-- Safe, idempotent creation without modifying table structure

-- 1. Workspace Task Board (/workspace/events/[id]/tasks): filter event_id + order by created_at DESC
CREATE INDEX IF NOT EXISTS idx_tasks_event_created_desc
  ON public.tasks (event_id, created_at DESC);

-- 2. Workspace Hub Open Tasks (/workspace): filter status <> 'approved' + sort by due_at ASC
CREATE INDEX IF NOT EXISTS idx_tasks_open_due_at
  ON public.tasks (due_at ASC NULLS LAST)
  WHERE status <> 'approved';

-- 3. Notifications Drawer (/api/notifications): recent task comments sorted globally
CREATE INDEX IF NOT EXISTS idx_task_comments_created_desc
  ON public.task_comments (created_at DESC);

-- 4. Notifications Drawer & Portal (/api/notifications, /portal): recent announcements
CREATE INDEX IF NOT EXISTS idx_announcements_created_desc
  ON public.announcements (created_at DESC);

-- 5. Workspace Events Desk (/workspace, /workspace/events): latest created events
CREATE INDEX IF NOT EXISTS idx_events_created_desc
  ON public.events (created_at DESC);

-- 6. Auth & Header Context (getUserRole, getMemberHeaderContext): latest memberships by user_id
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_created_desc
  ON public.org_memberships (user_id, created_at DESC);

-- 7. Leadership Dashboard & Notifications: pending unreviewed applications
CREATE INDEX IF NOT EXISTS idx_applications_pending_unreviewed
  ON public.applications (created_at DESC)
  WHERE status = 'pending' AND reviewed_at IS NULL;
