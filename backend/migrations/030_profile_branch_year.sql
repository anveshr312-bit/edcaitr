-- Migration 030: Add Branch and Year of Study to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS branch TEXT,
  ADD COLUMN IF NOT EXISTS year_of_study TEXT;
