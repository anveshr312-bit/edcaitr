'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import ImageUploadField from '../../../../components/ImageUploadField';
import MailTemplateEditor from '../../../../components/workspace/MailTemplateEditor';
import StyledQrCode from '../../../../components/ui/StyledQrCode';
import {
  parseEventFoodConfig,
  type EventFoodConfig,
  MEAL_THEMES,
} from '../../../../lib/events/foodCoupons';
import { normalizeEventModules, type EventModulesConfig } from '../../../../lib/events/modules';

interface Spoc {
  user_id: string;
  is_primary: boolean;
  full_name: string;
  designation: string | null;
}

interface Guest {
  id: string;
  full_name: string;
  title: string | null;
  bio: string | null;
  linkedin_url: string | null;
  photo_ref: string | null;
  private_contact: string | null;
}

interface Candidate {
  id: string;
  full_name: string;
  designation: string | null;
  role: string;
}

export default function ManageEventClient({
  event,
  initialSpocs,
  initialGuests,
  candidates,
  canManage = true,
  canEditEmailTemplates = false,
  canDeleteEvent = false,
}: {
  event: {
    id: string;
    slug?: string;
    title: string;
    status: string;
    venue: string | null;
    starts_at?: string | null;
    summary: string | null;
    poster_ref?: string | null;
    published_social_links?: any;
    enabled_modules?: unknown;
    email_templates?: unknown;
    planning_stage?: string | null;
    planning_progress?: number | null;
    registration_closes_at?: string | null;
    outcome_status?: string | null;
  };
  initialSpocs: Spoc[];
  initialGuests: Guest[];
  candidates: Candidate[];
  canManage?: boolean;
  canEditEmailTemplates?: boolean;
  canDeleteEvent?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'overview' | 'spocs' | 'guests' | 'emails'>('overview');
  const [status, setStatus] = useState(event.status);
  const [venue, setVenue] = useState(event.venue ?? '');
  const [summary, setSummary] = useState(event.summary ?? '');
  const [posterRef, setPosterRef] = useState(event.poster_ref ?? '');
  const [enabledModules, setEnabledModules] = useState<EventModulesConfig>(() =>
    normalizeEventModules(event.enabled_modules)
  );
  const [showModulesPanel, setShowModulesPanel] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareOrigin, setShareOrigin] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareOrigin(window.location.origin);
    }
  }, []);

  const permanentShareUrl = shareOrigin ? `${shareOrigin}/e/${event.id}` : `/e/${event.id}`;

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(permanentShareUrl);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {}
  }

  async function handleDeleteEvent() {
    if (!canDeleteEvent || deleting) return;
    setDeleting(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${event.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data?.error || 'Failed to delete event.');
        setDeleting(false);
        return;
      }
      router.push('/workspace/events');
      router.refresh();
    } catch {
      setMessage('Network error while deleting event.');
      setDeleting(false);
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: event.title,
          url: permanentShareUrl,
        });
        return;
      } catch {}
    }
    await handleCopyShareLink();
  }
  const [planningStage, setPlanningStage] = useState(event.planning_stage ?? 'idea');
  const [planningProgress, setPlanningProgress] = useState<number>(
    typeof event.planning_progress === 'number' ? event.planning_progress : 0
  );
  const [registrationClosesAt, setRegistrationClosesAt] = useState<string | null>(
    event.registration_closes_at ?? null
  );
  const [foodConfig, setFoodConfig] = useState<EventFoodConfig>(() =>
    parseEventFoodConfig(event)
  );
  const [spocs, setSpocs] = useState<Spoc[]>(initialSpocs);
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [spocSearch, setSpocSearch] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestTitle, setGuestTitle] = useState('');
  const [guestLinkedin, setGuestLinkedin] = useState('');
  const [guestPhoto, setGuestPhoto] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('modules=1')) {
      setShowModulesPanel(true);
    }
  }, []);

  async function toggleRegistrationStatus() {
    setBusy(true);
    setMessage('');
    const nextClosesAt = registrationClosesAt ? null : new Date().toISOString();
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registration_closes_at: nextClosesAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not update registration status.');
      setRegistrationClosesAt(nextClosesAt);
      setMessage(
        nextClosesAt
          ? 'Registrations stopped. The event remains open.'
          : 'Registrations reopened.'
      );
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function updatePlanningReadiness(nextStage: string, nextProgress: number) {
    setPlanningStage(nextStage);
    setPlanningProgress(nextProgress);
    try {
      const res = await fetch('/api/workspace/events/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: event.id,
          planning_stage: nextStage,
          planning_progress: nextProgress,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Failed to sync planning readiness.');
      }
      setMessage('Planning readiness synced.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Sync failed.');
    }
  }

  async function toggleModule(moduleId: keyof EventModulesConfig) {
    setBusy(true);
    setMessage('');
    const next: EventModulesConfig = {
      ...enabledModules,
      [moduleId]: !enabledModules[moduleId],
    };
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled_modules: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not update modules.');
      setEnabledModules(next);
      setMessage('Modules updated.');
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveOverview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          venue,
          summary,
          poster_ref: posterRef || null,
          food_coupon_config: foodConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Update failed.');
      setMessage('Event details updated successfully.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function addSpoc(candidate: Candidate) {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${event.id}/spocs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: candidate.id, is_primary: spocs.length === 0 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not add SPOC.');
      setSpocs((prev) => [
        ...prev,
        {
          user_id: candidate.id,
          is_primary: prev.length === 0,
          full_name: candidate.full_name,
          designation: candidate.designation,
        },
      ]);
      setSpocSearch('');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not add SPOC.');
    } finally {
      setBusy(false);
    }
  }

  async function removeSpoc(userId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${event.id}/spocs?user_id=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not remove SPOC.');
      setSpocs((prev) => prev.filter((s) => s.user_id !== userId));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not remove SPOC.');
    } finally {
      setBusy(false);
    }
  }

  async function addGuest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!guestName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${event.id}/guests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: guestName,
          title: guestTitle,
          linkedin_url: guestLinkedin,
          photo_ref: guestPhoto,
          private_contact: guestContact,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not add guest.');
      setGuests((prev) => [...prev, data.guest]);
      setGuestName('');
      setGuestTitle('');
      setGuestLinkedin('');
      setGuestPhoto('');
      setGuestContact('');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not add guest.');
    } finally {
      setBusy(false);
    }
  }

  async function removeGuest(guestId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/events/${event.id}/guests?guest_id=${encodeURIComponent(guestId)}`, {
        method: 'DELETE',
      });
      if (res.ok) setGuests((prev) => prev.filter((g) => g.id !== guestId));
    } finally {
      setBusy(false);
    }
  }

  const availableCandidates = candidates.filter(
    (c) =>
      !spocs.some((s) => s.user_id === c.id) &&
      (spocSearch.trim() === '' || c.full_name.toLowerCase().includes(spocSearch.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          View-only mode for core event settings. Only an Event Coordinator (SPOC), Advisor, or Director can change event details, status, or registration closing.
        </div>
      )}
      {/* ── LIVE PLANNING READINESS & QUICK CONTROLS ── */}
      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Live Planning Readiness
            </p>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              {planningProgress}% Ready · Stage: <span className="capitalize">{planningStage.replace('_', ' ')}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Planning stage"
              disabled={!canManage}
              value={planningStage}
              onChange={(e) => {
                const stage = e.target.value;
                const defaultProgress =
                  stage === 'idea' ? 20 : stage === 'in_progress' ? 55 : stage === 'ready' ? 100 : planningProgress;
                updatePlanningReadiness(stage, defaultProgress);
              }}
              className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-60"
            >
              <option value="idea">Idea / Proposal</option>
              <option value="in_progress">In Progress</option>
              <option value="ready">Ready for Event</option>
            </select>

            <button
              type="button"
              disabled={busy || !canManage}
              onClick={toggleRegistrationStatus}
              className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-xs font-bold border transition-colors disabled:opacity-60 ${
                registrationClosesAt
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
              }`}
            >
              {registrationClosesAt ? 'Reopen Registrations' : 'Stop Registrations'}
            </button>

            <button
              type="button"
              disabled={!canManage}
              onClick={() => setShowModulesPanel((prev) => !prev)}
              className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-dashed border-[var(--border-hairline)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Enable More Modules</span>
            </button>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#C01E30] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, planningProgress))}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>
            {registrationClosesAt
              ? 'Registrations are stopped (event itself is still active).'
              : 'Registrations are open. Use "Stop Registrations" to pause signups without closing the event.'}
          </span>
          <span className="hidden sm:inline">
            Payments use Payment Reference (UTR) for verification
          </span>
        </div>

        {showModulesPanel && (
          <div
            id="modules"
            className="mt-3 pt-3 border-t border-[var(--border-hairline)] space-y-2"
          >
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Optional Event Modules
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'tasks', label: 'Tasks' },
                  { id: 'teams', label: 'Teams' },
                  { id: 'certificates', label: 'Certificates' },
                  { id: 'sub_events', label: 'Sub-Events' },
                  { id: 'food_coupons', label: 'Food Coupons' },
                  { id: 'guests_and_speakers', label: 'Guests & Speakers' },
                  { id: 'pre_event_manuals', label: 'Pre-Event Manuals' },
                  { id: 'google_sheet_sync', label: 'Google Sheet Sync' },
                ] as Array<{ id: keyof EventModulesConfig; label: string }>
              ).map((mod) => {
                const enabled = enabledModules[mod.id];
                return (
                  <button
                    key={mod.id}
                    type="button"
                    disabled={busy}
                    onClick={() => toggleModule(mod.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      enabled
                        ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020] border-transparent'
                        : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {enabled ? <Check className="h-3.5 w-3.5 text-[#C01E30]" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>{mod.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Compact Section Switcher Tabs (Eliminates long vertical scrolling) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[
          { id: 'overview', label: 'Details & Food Passes' },
          { id: 'spocs', label: `Event Leads (${spocs.length})` },
          { id: 'guests', label: `Guests & Speakers (${guests.length})` },
          ...(canEditEmailTemplates ? [{ id: 'emails', label: 'Email Templates' }] : []),
        ].map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as 'overview' | 'spocs' | 'guests' | 'emails')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 border transition-all min-h-[38px] ${
                isActive
                  ? 'bg-[var(--color-2-mood)] text-[var(--color-1-mood)] border-[var(--color-2-mood)] shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── 1. STATUS & OVERVIEW CARD ── */}
      {activeTab === 'overview' && (
      <>
      {canManage && (
        <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  Share Event &amp; Permanent QR
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Non-expiring event link &amp; high-res EDC QR for posters, standees, and WhatsApp.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-mono text-[var(--text-secondary)] break-all">
                {permanentShareUrl}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#C51E2E] px-3.5 py-2 text-xs font-semibold text-white border-0 cursor-pointer"
                >
                  {copiedShareLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedShareLink ? 'Copied Link' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            <div className="shrink-0 flex justify-center">
              <StyledQrCode
                data={permanentShareUrl}
                size={168}
                downloadName={`${event.slug || event.id}-qr`}
                showDownloadButtons
              />
            </div>
          </div>
        </section>
      )}

      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] mb-4">
          Event Status &amp; Overview
        </h2>

        <form onSubmit={saveOverview} className="w-full max-w-none space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[#C01E30] focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="ongoing">Ongoing</option>
                <option value="wrap_up">Wrap-up</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Venue
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. DPA Auditorium"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[#C01E30] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Summary
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short description of the event"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[#C01E30] focus:outline-none"
            />
          </div>

          <div>
            <ImageUploadField
              label="Event Thumbnail / Poster"
              folder="events"
              value={posterRef}
              onChange={setPosterRef}
            />
          </div>

          {/* Food Coupons Configuration Box */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                  Food Coupons &amp; Catering Passes
                </span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={foodConfig.enabled}
                  onChange={(e) =>
                    setFoodConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <span className="text-xs font-semibold">Enable</span>
              </label>
            </div>

            {foodConfig.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-3 border-t border-[var(--border-hairline)]">
                {(['breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((mealType) => {
                  const theme = MEAL_THEMES[mealType];
                  const meal = foodConfig.meals[mealType];
                  return (
                    <div
                      key={mealType}
                      className={`p-2.5 rounded-xl border text-xs transition-all ${
                        meal.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-[var(--border-hairline)] bg-[var(--surface)] opacity-70'
                      }`}
                    >
                      <label className="flex items-center gap-2 cursor-pointer mb-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={meal.enabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFoodConfig((prev) => ({
                              ...prev,
                              meals: {
                                ...prev.meals,
                                [mealType]: { ...prev.meals[mealType], enabled: checked },
                              },
                            }));
                          }}
                          className="h-3.5 w-3.5 rounded text-emerald-600"
                        />
                        <span>{theme.icon}</span>
                        <span>{theme.title}</span>
                      </label>

                      {meal.enabled && (
                        <div className="flex gap-2 items-center mt-1">
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={meal.quantity}
                            onChange={(e) => {
                              const qty = Math.max(1, parseInt(e.target.value) || 1);
                              setFoodConfig((prev) => ({
                                ...prev,
                                meals: {
                                  ...prev.meals,
                                  [mealType]: { ...prev.meals[mealType], quantity: qty },
                                },
                              }));
                            }}
                            className="w-16 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-1 text-xs text-center"
                            title="Qty per attendee"
                          />
                          <input
                            type="text"
                            value={meal.title || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFoodConfig((prev) => ({
                                ...prev,
                                meals: {
                                  ...prev.meals,
                                  [mealType]: { ...prev.meals[mealType], title: val },
                                },
                              }));
                            }}
                            placeholder={`Label (${theme.title})`}
                            className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-1 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy || !canManage}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#C01E30] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#a01828] transition-all disabled:opacity-50 min-h-[44px]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>Save Overview Changes</span>
          </button>
        </form>
      </section>

      {canDeleteEvent && (
        <section className="card rounded-2xl border border-rose-500/30 bg-rose-500/[0.04] p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-rose-700 dark:text-rose-400">
                Delete Event
              </h3>
              <p className="text-xs text-[var(--text-muted)] max-w-xl">
                Permanently deletes this event along with its registrations, tickets, tasks, certificates, and attendance logs. Only Advisors and Directors can perform this action.
              </p>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition-all min-h-[44px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Event</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteEvent()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 transition-all disabled:opacity-50 min-h-[44px]"
                >
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  <span>{deleting ? 'Deleting…' : 'Confirm Permanent Delete'}</span>
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[44px]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      </>
      )}

      {/* ── 2. EVENT LEADS (SPOCS) ── */}
      {activeTab === 'spocs' && (
      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Event Leads (SPOCs)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Assign an Event Coordinator (SPOC) who will be the main point of contact.
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)] font-medium">
            {spocs.length} Assigned
          </span>
        </div>

        {/* SPOC Pills */}
        <div className="flex flex-wrap gap-2 mb-4">
          {spocs.map((s) => (
            <div
              key={s.user_id}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <User className="h-3.5 w-3.5 text-[#C01E30]" />
              <span>{s.full_name}</span>
              {s.is_primary && (
                <span className="rounded-full bg-[#C01E30]/15 px-2 py-0.5 text-[11px] font-bold text-[#C01E30]">
                  Primary
                </span>
              )}
              {spocs.length > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeSpoc(s.user_id)}
                  className="text-gray-400 hover:text-rose-500 ml-1 p-0.5"
                  title="Remove SPOC"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Add SPOC Search */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Assign Another Lead
          </label>
          <input
            type="search"
            placeholder="Search approved team members by name..."
            value={spocSearch}
            onChange={(e) => setSpocSearch(e.target.value)}
            className="w-full sm:max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[#C01E30] focus:outline-none"
          />
          {spocSearch && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {availableCandidates.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void addSpoc(c)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium hover:border-[#C01E30] hover:text-[#C01E30] transition-all"
                >
                  <Plus className="h-3 w-3" />
                  <span>{c.full_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {/* ── 3. GUEST SPEAKERS ── */}
      {activeTab === 'guests' && (
      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
            Event Guests &amp; Speakers
          </h2>
          <span className="text-xs text-[var(--text-muted)] font-medium">
            {guests.length} Guests
          </span>
        </div>

        {/* Existing Guests Grid */}
        {guests.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {guests.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {g.full_name}
                  </div>
                  {g.title && (
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {g.title}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeGuest(g.id)}
                  className="rounded-lg p-1.5 text-gray-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all shrink-0"
                  title="Remove Guest"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add Guest Form */}
        <form onSubmit={addGuest} className="w-full max-w-none space-y-3 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-xs font-semibold text-[var(--text-secondary)]">
            + Add New Guest Speaker
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <input
                type="text"
                required
                placeholder="Guest Name *"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <input
                type="text"
                placeholder="Title / Organization"
                value={guestTitle}
                onChange={(e) => setGuestTitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <input
                type="url"
                placeholder="LinkedIn Profile URL"
                value={guestLinkedin}
                onChange={(e) => setGuestLinkedin(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <input
                type="text"
                placeholder="Private Contact (Phone/Email)"
                value={guestContact}
                onChange={(e) => setGuestContact(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <ImageUploadField
              label="Guest Photo"
              folder="guests"
              value={guestPhoto}
              onChange={setGuestPhoto}
            />
          </div>

          <button
            type="submit"
            disabled={busy || !guestName.trim()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-2-mood)] text-[var(--color-1-mood)] px-5 py-2 text-xs font-bold transition-all disabled:opacity-50 min-h-[40px]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Guest Speaker</span>
          </button>
        </form>
      </section>
      )}

      {/* ── 4. PER-EVENT EMAIL TEMPLATES ── */}
      {activeTab === 'emails' && canEditEmailTemplates && (
        <MailTemplateEditor
          event={{
            id: event.id,
            title: event.title,
            venue: event.venue,
            starts_at: event.starts_at,
          }}
          initialTemplates={event.email_templates}
        />
      )}

      {/* Status Alert */}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
        >
          {message}
        </div>
      )}
    </div>
  );
}
