-- Migration 031: Director-controlled No-Code CMS access flag for Core Team members
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS can_manage_cms BOOLEAN NOT NULL DEFAULT false;
