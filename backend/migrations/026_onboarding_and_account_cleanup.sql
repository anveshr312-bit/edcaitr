ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false;

-- Mark existing approved staff or users who already registered/applied as onboarded
-- so existing accounts are not re-prompted unnecessarily.
UPDATE public.profiles p
SET onboarding_completed = true
WHERE EXISTS (
  SELECT 1 FROM public.org_memberships m
  WHERE m.user_id = p.id AND m.status = 'approved'
)
OR EXISTS (
  SELECT 1 FROM public.registrations r
  WHERE r.user_id = p.id
);
