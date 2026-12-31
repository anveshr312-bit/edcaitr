'use client';

import React, { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Globe,
  Loader2,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { createClient } from '../../../lib/supabase/client';
import ImageUploadField from '../../../components/ImageUploadField';
import { SmoothInput } from '../../../components/ui/SmoothInput';
import { DeleteAccountButton } from '../../../components/account/DeleteAccountButton';
import { PasswordSetupCard } from '../../../components/account/PasswordSetupCard';
import { SignOutButton } from '../dashboard/SignOutButton';

interface Profile {
  full_name: string;
  phone: string;
  bio: string;
  designation: string;
  linkedin_url: string;
  avatar_ref: string;
  college: string;
  enrollment_no: string;
  branch: string;
  year_of_study: string;
  is_public: boolean;
  hide_from_directory: boolean;
  domain?: string | null;
  date_of_birth: string;
}

const EMPTY: Profile = {
  full_name: '',
  phone: '',
  bio: '',
  designation: '',
  linkedin_url: '',
  avatar_ref: '',
  college: '',
  enrollment_no: '',
  branch: '',
  year_of_study: '',
  is_public: false,
  hide_from_directory: false,
  domain: null,
  date_of_birth: '',
};

export default function ProfilePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('participant');
  const [canManageDisplay, setCanManageDisplay] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getUser().then(async ({ data, error }) => {
      if (error || !data.user) {
        setLoading(false);
        return;
      }
      setUserId(data.user.id);
      setUserEmail(data.user.email ?? null);

      const [profileRes, { data: roleData }, { data: pendingApp }] = await Promise.all([
        supabase
          .from('profiles')
          .select('full_name,phone,bio,designation,linkedin_url,avatar_ref,college,enrollment_no,branch,year_of_study,is_public,hide_from_directory,domain,date_of_birth')
          .eq('id', data.user.id)
          .single(),
        supabase.rpc('get_user_role', { user_uuid: data.user.id }),
        supabase
          .from('applications')
          .select('id')
          .eq('applicant_id', data.user.id)
          .eq('status', 'pending')
          .is('reviewed_at', null)
          .limit(1)
          .maybeSingle(),
      ]);

      if ((!roleData || String(roleData) === 'participant') && pendingApp) {
        window.location.assign('/account/pending');
        return;
      }

      let p: Record<string, any> | null = profileRes.data;
      if (
        profileRes.error &&
        (profileRes.error.message?.toLowerCase().includes('date_of_birth') ||
          profileRes.error.message?.toLowerCase().includes('hide_from_directory') ||
          profileRes.error.message?.toLowerCase().includes('branch') ||
          profileRes.error.message?.toLowerCase().includes('year_of_study'))
      ) {
        const fb = await supabase
          .from('profiles')
          .select('full_name,phone,bio,designation,linkedin_url,avatar_ref,college,enrollment_no,is_public,domain')
          .eq('id', data.user.id)
          .single();
        p = fb.data;
      }

      if (roleData) {
        const resolvedRole = String(roleData);
        setUserRole(resolvedRole);
        const params = new URLSearchParams(window.location.search);
        if (['core_team', 'advisor', 'director'].includes(resolvedRole) && params.get('stay') !== '1') {
          router.replace('/workspace/profile?tab=edit');
          return;
        }
      }

      if (!p) {
        setProfile({
          ...EMPTY,
          full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || '',
        });
      } else {
        setProfile({
          ...EMPTY,
          ...Object.fromEntries(Object.entries(p).filter(([, value]) => value !== null)),
        });
      }

      const assurance =
        roleData === 'director' ? await supabase.auth.mfa.getAuthenticatorAssuranceLevel() : null;
      setCanManageDisplay(roleData === 'advisor' || assurance?.data?.currentLevel === 'aal2');

      setLoading(false);
    });
  }, [supabase]);

  function field(key: keyof Profile) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setProfile((prev) => ({ ...prev, [key]: e.target.value }));
      if (message) setMessage('');
    };
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setBusy(true);
    setMessage('');
    setIsError(false);

    try {
      if (profile.linkedin_url && !/^https?:\/\//i.test(profile.linkedin_url)) {
        throw new Error('LinkedIn URL must start with https://');
      }

      const payload: Record<string, unknown> = {
        full_name: profile.full_name.trim(),
        phone: profile.phone.trim() || null,
        bio: profile.bio.trim() || null,
        linkedin_url: profile.linkedin_url.trim() || null,
        avatar_ref: profile.avatar_ref.trim() || null,
        college: profile.college.trim() || null,
        enrollment_no: profile.enrollment_no.trim() || null,
        branch: profile.branch.trim() || null,
        year_of_study: profile.year_of_study.trim() || null,
        ...(profile.date_of_birth ? { date_of_birth: profile.date_of_birth } : {}),
      };

      if (canManageDisplay) {
        payload.designation = profile.designation.trim() || null;
        payload.is_public = profile.is_public;
      }

      if (userRole === 'core_team') {
        payload.domain = profile.domain || null;
      }

      if (['advisor', 'director'].includes(userRole)) {
        payload.hide_from_directory = profile.hide_from_directory;
      }

      const { error } = await supabase
        .from('profiles')
        .upsert({ id: userId, ...payload }, { onConflict: 'id' });

      if (error) throw error;
      setMessage('Profile updated successfully.');
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-[880px] items-center justify-center px-4 py-16">
        <div className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-5 w-5 animate-spin text-[#C01E30]" />
          <span>Loading your profile…</span>
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto w-full max-w-[640px] px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-8 text-center sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#C01E30]/20 bg-[#C01E30]/10 text-[#C01E30]">
            <User className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[var(--color-2-mood)]">
            Sign In Required
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Please sign in to view and edit your profile credentials.
          </p>
          <div className="mt-6">
            <Link
              href="/account?next=/account/profile"
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#C01E30] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9E1625]"
            >
              Sign In to Continue →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[820px] px-4 py-8 sm:px-6 sm:py-12 space-y-8">
      {/* Top Breadcrumb Navigation */}
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <Link
            href="/account/dashboard"
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[#C01E30]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
          <span>/</span>
          <span className="font-semibold text-[var(--color-2-mood)]">Edit Profile</span>
        </div>
        <SignOutButton className="inline-flex min-h-8 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-xs font-semibold !text-[#C01E30] hover:bg-[#C01E30]/10" />
      </div>

      {/* Clean Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-display text-2xl font-bold tracking-tight text-[var(--color-2-mood)] sm:text-3xl">
            Edit Profile
          </h1>
          <p className="mt-1.5 mb-0 text-sm text-[var(--text-secondary)]">
            Manage your personal details, bio, and account security.
          </p>
        </div>

        <div className="text-left sm:text-right">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize text-[#C01E30] dark:text-[#E67C87]">
            <Shield className="h-3.5 w-3.5" />
            <span>{userRole.replace('_', ' ')}</span>
          </div>
          {userEmail && (
            <div className="mt-0.5 text-xs text-[var(--text-muted)] truncate max-w-[240px]">
              {userEmail}
            </div>
          )}
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={save} className="space-y-6 !max-w-none">
        {/* Section 1: Basic Details */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-8">
          <div className="mb-6 flex items-center gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-[var(--color-2-mood)]">
                Basic Details
              </h2>
              <p className="m-0 text-xs text-[var(--text-secondary)]">
                Your name, contact, and academic information
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Full name <span className="text-[#C01E30]">*</span>
              </label>
              <SmoothInput
                required
                maxLength={120}
                value={profile.full_name}
                onChange={field('full_name')}
                autoComplete="name"
                placeholder="e.g. Rohan Sharma"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Phone number
              </label>
              <SmoothInput
                type="tel"
                maxLength={20}
                value={profile.phone}
                onChange={field('phone')}
                autoComplete="tel"
                placeholder="+91 98765 43210"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                College / Institution
              </label>
              <SmoothInput
                maxLength={200}
                value={profile.college}
                onChange={field('college')}
                placeholder="e.g. Acropolis Group of Institutions, Indore"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Enrollment number <span className="font-normal text-[var(--text-muted)]">(optional)</span>
              </label>
              <SmoothInput
                maxLength={40}
                value={profile.enrollment_no}
                onChange={field('enrollment_no')}
                placeholder="For Acropolis students"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Branch
              </label>
              <SmoothInput
                maxLength={80}
                list="edc-branch-options"
                value={profile.branch}
                onChange={field('branch')}
                placeholder="e.g. CSE, IT, AIML, ECE"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
              <datalist id="edc-branch-options">
                <option value="CSE" />
                <option value="IT" />
                <option value="AIML" />
                <option value="DS" />
                <option value="CSIT" />
                <option value="CY" />
                <option value="ECE" />
                <option value="ME" />
                <option value="CE" />
                <option value="MBA" />
                <option value="BBA" />
                <option value="B.Com" />
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Year
              </label>
              <div className="relative">
                <select
                  value={profile.year_of_study}
                  onChange={(e) => {
                    setProfile((prev) => ({ ...prev, year_of_study: e.target.value }));
                    if (message) setMessage('');
                  }}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none appearance-none cursor-pointer"
                >
                  <option value="">Select year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                  <option value="Alumni / Graduate">Alumni / Graduate</option>
                  <option value="Faculty / Other">Faculty / Other</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[var(--text-muted)]">
                  <ChevronDown className="h-4 w-4" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                Date of birth
              </label>
              <SmoothInput
                type="date"
                value={profile.date_of_birth}
                onChange={field('date_of_birth')}
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            {userRole === 'core_team' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                  EDC domain
                </label>
                <div className="relative">
                  <select
                    value={profile.domain ?? ''}
                    onChange={(e) => setProfile((prev) => ({ ...prev, domain: e.target.value || null }))}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none appearance-none cursor-pointer"
                  >
                    <option value="">Unassigned / To be decided</option>
                    <option value="research_digital">Research &amp; Digital Communications</option>
                    <option value="programs_experiences">Programs &amp; Experiences</option>
                    <option value="partnerships_ecosystem">Partnerships &amp; Ecosystem Relations</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[var(--text-muted)]">
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </div>
              </div>
            )}

            {canManageDisplay && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                  Official designation
                </label>
                <SmoothInput
                  maxLength={100}
                  value={profile.designation}
                  onChange={field('designation')}
                  placeholder="e.g. Lead Technical Architect, Convener, Event Head"
                  wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Bio, LinkedIn & Profile Photo */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-8">
          <div className="mb-6 flex items-center gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-[var(--color-2-mood)]">
                Bio, LinkedIn &amp; Photo
              </h2>
              <p className="m-0 text-xs text-[var(--text-secondary)]">
                Your portrait, bio, and professional profile link
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <ImageUploadField
              label="Profile Photograph"
              folder="avatars"
              value={profile.avatar_ref ?? ''}
              onChange={(val) => setProfile((prev) => ({ ...prev, avatar_ref: val }))}
            />

            <div>
              <label className="block text-xs font-semibold text-[var(--color-2-mood)] mb-1.5">
                LinkedIn profile URL
              </label>
              <SmoothInput
                type="url"
                maxLength={300}
                value={profile.linkedin_url}
                onChange={field('linkedin_url')}
                placeholder="https://linkedin.com/in/yourprofile"
                wrapperClassName="bg-[var(--surface-subtle)] border-[var(--border-hairline)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--color-2-mood)]">
                  Short bio
                </label>
                <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                  {profile.bio.length} / 500
                </span>
              </div>
              <textarea
                maxLength={500}
                rows={4}
                value={profile.bio}
                onChange={field('bio')}
                placeholder="A brief introduction highlighting your interests or involvement with EDC Acropolis…"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-3 text-sm text-[var(--color-2-mood)] transition-all placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none resize-y"
              />
            </div>

            {['advisor', 'director'].includes(userRole) && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={profile.hide_from_directory}
                    onChange={(e) => setProfile((prev) => ({ ...prev, hide_from_directory: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--border-hairline)] accent-[#C01E30] focus:ring-[#C01E30]"
                  />
                  <div>
                    <span className="text-sm font-semibold text-[var(--color-2-mood)]">
                      Hide my name from Core Team &amp; Anchors pages
                    </span>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      When enabled, your name and card are hidden from /team and /workspace/team.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {canManageDisplay && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={profile.is_public}
                    onChange={(e) => setProfile((prev) => ({ ...prev, is_public: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--border-hairline)] accent-[#C01E30] focus:ring-[#C01E30]"
                  />
                  <div>
                    <span className="text-sm font-semibold text-[var(--color-2-mood)]">
                      Publish to official Team page
                    </span>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Show your profile card, photo, designation, and bio on the public Core Team Directory.
                    </p>
                  </div>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Feedback Message */}
        {message && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
              isError
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {isError ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            )}
            <div className="font-medium">{message}</div>
          </div>
        )}

        {/* Submit Action */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#C01E30] px-8 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#9E1625] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving Changes…</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Save Profile</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Section 3: Account & Security */}
      <section className="space-y-4">
        <PasswordSetupCard variant="account" />

        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] px-5 py-4 sm:px-7">
          <div>
            <div className="text-sm font-semibold text-[var(--color-2-mood)]">Delete Account</div>
            <div className="text-xs text-[var(--text-muted)]">
              Permanently remove your profile and sign-in access.
            </div>
          </div>
          <DeleteAccountButton />
        </div>
      </section>
    </div>
  );
}
