'use client';

import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import ImageUploadField from '../../../../components/ImageUploadField';
import {
  parseEventFoodConfig,
  type EventFoodConfig,
  MEAL_THEMES,
} from '../../../../lib/events/foodCoupons';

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
}: {
  event: {
    id: string;
    title: string;
    status: string;
    venue: string | null;
    summary: string | null;
    poster_ref?: string | null;
    published_social_links?: any;
  };
  initialSpocs: Spoc[];
  initialGuests: Guest[];
  candidates: Candidate[];
}) {
  const [activeTab, setActiveTab] = useState<'overview' | 'spocs' | 'guests'>('overview');
  const [status, setStatus] = useState(event.status);
  const [venue, setVenue] = useState(event.venue ?? '');
  const [summary, setSummary] = useState(event.summary ?? '');
  const [posterRef, setPosterRef] = useState(event.poster_ref ?? '');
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
      setMessage('✅ Event details updated successfully.');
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
      {/* Compact Section Switcher Tabs (Eliminates long vertical scrolling) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[
          { id: 'overview', label: 'Details & Food Passes' },
          { id: 'spocs', label: `Event Leads (${spocs.length})` },
          { id: 'guests', label: `Guests & Speakers (${guests.length})` },
        ].map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as 'overview' | 'spocs' | 'guests')}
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
      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] mb-4">
          Event Status &amp; Overview
        </h2>

        <form onSubmit={saveOverview} className="w-full max-w-none space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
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
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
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
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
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
            disabled={busy}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#C01E30] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#a01828] transition-all disabled:opacity-50 min-h-[44px]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>Save Overview Changes</span>
          </button>
        </form>
      </section>
      )}

      {/* ── 2. EVENT LEADS (SPOCS) ── */}
      {activeTab === 'spocs' && (
      <section className="card rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
            Event Leads (SPOCs)
          </h2>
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
                <span className="rounded-full bg-[#C01E30]/15 px-2 py-0.5 text-[10px] font-bold text-[#C01E30]">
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
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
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
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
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
