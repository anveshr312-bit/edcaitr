-- =============================================================================
-- Migration 023: Certificate Templates, Email Queue & User Notifications
-- Project: EDC AITR (Entrepreneurship Development Cell, AITR)
-- Apply after: 022_hot_query_indexes.sql
-- =============================================================================

-- -------------------------------------------------------------------------
-- 1. VERIFY / PRESERVE PUBLIC READABILITY FOR CLOSED EVENTS
-- -------------------------------------------------------------------------

drop policy if exists "events_public_read" on public.events;
create policy "events_public_read"
  on public.events for select
  using (
    (audience = 'public' or audience is null)
    and status::text in ('published', 'ongoing', 'wrap_up', 'closed', 'archived', 'cancelled')
  );

-- -------------------------------------------------------------------------
-- 2. EXTEND CERTIFICATES WITH RECIPIENT NAME OVERRIDE & CATEGORY LABEL
-- -------------------------------------------------------------------------

alter table public.certificates
  add column if not exists recipient_name text,
  add column if not exists category_label text not null default 'Participant';

-- -------------------------------------------------------------------------
-- 3. CERTIFICATE TEMPLATES (Canva PNG + JSON Layout Coordinates)
-- -------------------------------------------------------------------------

create table if not exists public.certificate_templates (
  id            uuid        primary key default gen_random_uuid(),
  event_id      uuid        not null unique references public.events(id) on delete cascade,
  template_url  text        not null,
  canvas_width  integer     not null default 3000,
  canvas_height integer     not null default 2121,
  layout_config jsonb       not null default '{}'::jsonb,
  created_by    uuid        references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint certificate_templates_dimensions_positive check (
    canvas_width > 0 and canvas_height > 0
  )
);

drop trigger if exists certificate_templates_updated_at on public.certificate_templates;
create trigger certificate_templates_updated_at
  before update on public.certificate_templates
  for each row execute procedure public.set_updated_at();

alter table public.certificate_templates enable row level security;

drop policy if exists "certificate_templates_auth_read" on public.certificate_templates;
create policy "certificate_templates_auth_read"
  on public.certificate_templates for select
  to authenticated
  using (true);

drop policy if exists "certificate_templates_manage_all" on public.certificate_templates;
create policy "certificate_templates_manage_all"
  on public.certificate_templates for all
  to authenticated
  using (public.can_manage_event(event_id, auth.uid()))
  with check (public.can_manage_event(event_id, auth.uid()));

-- -------------------------------------------------------------------------
-- 4. CERTIFICATE EMAIL QUEUE (Rolling 24h Brevo Quota Management)
-- -------------------------------------------------------------------------

create table if not exists public.certificate_email_queue (
  id               uuid        primary key default gen_random_uuid(),
  certificate_id   uuid        not null unique references public.certificates(id) on delete cascade,
  event_id         uuid        not null references public.events(id) on delete cascade,
  user_id          uuid        not null references public.profiles(id) on delete cascade,
  recipient_email  text        not null,
  recipient_name   text        not null default 'Participant',
  event_title      text        not null default '',
  category_label   text        not null default 'Participant',
  certificate_code text        not null default '',
  status           text        not null default 'pending',
  attempts         integer     not null default 0,
  last_error       text,
  sent_at          timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint certificate_email_queue_status_valid check (
    status in ('pending', 'sent', 'failed')
  )
);

drop trigger if exists certificate_email_queue_updated_at on public.certificate_email_queue;
create trigger certificate_email_queue_updated_at
  before update on public.certificate_email_queue
  for each row execute procedure public.set_updated_at();

alter table public.certificate_email_queue enable row level security;

drop policy if exists "certificate_email_queue_manage_all" on public.certificate_email_queue;
create policy "certificate_email_queue_manage_all"
  on public.certificate_email_queue for all
  to authenticated
  using (public.can_manage_event(event_id, auth.uid()))
  with check (public.can_manage_event(event_id, auth.uid()));

create index if not exists idx_cert_email_queue_status_created
  on public.certificate_email_queue (status, created_at asc);

create index if not exists idx_cert_email_queue_sent_at
  on public.certificate_email_queue (status, sent_at desc);

create index if not exists idx_cert_email_queue_event_status
  on public.certificate_email_queue (event_id, status);

-- -------------------------------------------------------------------------
-- 5. USER NOTIFICATIONS (In-App Persistent Notifications)
-- -------------------------------------------------------------------------

create table if not exists public.user_notifications (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references public.profiles(id) on delete cascade,
  title       text        not null,
  description text        not null default '',
  category    text        not null default 'event',
  href        text        not null default '/events?tab=certificates',
  is_read     boolean     not null default false,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),

  constraint user_notifications_category_valid check (
    category in ('system', 'recruitment', 'task', 'message', 'event', 'birthday')
  )
);

alter table public.user_notifications enable row level security;

drop policy if exists "user_notifications_own_read" on public.user_notifications;
create policy "user_notifications_own_read"
  on public.user_notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "user_notifications_own_update" on public.user_notifications;
create policy "user_notifications_own_update"
  on public.user_notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create index if not exists idx_user_notifications_user_created
  on public.user_notifications (user_id, created_at desc);

create index if not exists idx_user_notifications_user_unread
  on public.user_notifications (user_id, is_read, created_at desc);
