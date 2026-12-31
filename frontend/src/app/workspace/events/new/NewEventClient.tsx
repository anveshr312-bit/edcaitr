'use client';

import React, { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  ChevronDown,
  Copy,
  CreditCard,
  FileEdit,
  FileSpreadsheet,
  Layers,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import ImageUploadField from '../../../../components/ImageUploadField';
import {
  DEFAULT_FOOD_CONFIG,
  parseEventFoodConfig,
  type EventFoodConfig,
  MEAL_THEMES,
} from '../../../../lib/events/foodCoupons';
import { normalizeEventModules } from '../../../../lib/events/modules';
import { fromDatetimeLocalIST } from '../../../../lib/events/datetime';

interface Candidate {
  id: string;
  full_name: string;
  designation: string | null;
  role: string;
}

interface RecentEvent {
  id: string;
  title: string;
  event_kind: string | null;
  venue: string | null;
  is_paid: boolean | null;
  fee_amount: number | null;
  upi_id: string | null;
  upi_qr_ref: string | null;
  max_capacity: number | null;
  summary: string | null;
  description: string | null;
  poster_ref: string | null;
  published_social_links: unknown;
}

type PresetKey = 'free_talk' | 'paid_workshop' | 'flagship' | null;

interface OptionalModules {
  food_coupons: boolean;
  squads_and_tasks: boolean;
  guests_and_speakers: boolean;
  pre_event_manuals: boolean;
  google_sheet_sync: boolean;
}

const DEFAULT_MODULES: OptionalModules = {
  food_coupons: false,
  squads_and_tasks: false,
  guests_and_speakers: false,
  pre_event_manuals: false,
  google_sheet_sync: false,
};

export default function NewEventClient({
  candidates,
  leadCandidates,
  recentEvents,
  currentUserId,
}: {
  candidates: Candidate[];
  leadCandidates: Candidate[];
  recentEvents: RecentEvent[];
  currentUserId: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);

  const [activePreset, setActivePreset] = useState<PresetKey>(null);
  const [clonedEventId, setClonedEventId] = useState('');

  // Essentials
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [eventKind, setEventKind] = useState<'standalone' | 'flagship'>('standalone');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [posterRef, setPosterRef] = useState('');
  const [isPaid, setIsPaid] = useState(false);
  const [feeAmount, setFeeAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiQrRef, setUpiQrRef] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');
  const [leadUserId, setLeadUserId] = useState(currentUserId);
  const [selectedSpocs, setSelectedSpocs] = useState<string[]>([currentUserId]);
  const [spocQuery, setSpocQuery] = useState('');

  // Optional Modules (collapsed by default)
  const [modulesOpen, setModulesOpen] = useState(false);
  const [modules, setModules] = useState<OptionalModules>(DEFAULT_MODULES);
  const [foodConfig, setFoodConfig] = useState<EventFoodConfig>(DEFAULT_FOOD_CONFIG);

  const [busyMode, setBusyMode] = useState<'publish' | 'draft' | null>(null);
  const [error, setError] = useState('');

  const busy = busyMode !== null;

  const filteredCandidates = candidates.filter((c) => {
    const q = spocQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      (c.designation ?? '').toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q)
    );
  });

  const enabledModuleCount = Object.values(modules).filter(Boolean).length;

  function applyPreset(preset: Exclude<PresetKey, null>) {
    setActivePreset(preset);
    setClonedEventId('');
    if (preset === 'free_talk') {
      setIsPaid(false);
      setEventKind('standalone');
      setModules(DEFAULT_MODULES);
      setFoodConfig({ ...DEFAULT_FOOD_CONFIG, enabled: false });
    } else if (preset === 'paid_workshop') {
      setIsPaid(true);
      setEventKind('standalone');
    } else if (preset === 'flagship') {
      setEventKind('flagship');
      setModules((prev) => ({ ...prev, squads_and_tasks: true }));
      setModulesOpen(true);
    }
  }

  function handleCloneEvent(eventId: string) {
    setClonedEventId(eventId);
    setActivePreset(null);
    if (!eventId) return;
    const src = recentEvents.find((e) => e.id === eventId);
    if (!src) return;

    setTitle(`${src.title} (Copy)`);
    setSlug('');
    setEventKind(src.event_kind === 'flagship' ? 'flagship' : 'standalone');
    setSummary(src.summary ?? '');
    setDescription(src.description ?? '');
    setVenue(src.venue ?? '');
    setStartsAt('');
    setEndsAt('');
    setIsPaid(Boolean(src.is_paid));
    setFeeAmount(src.fee_amount ? String(src.fee_amount) : '');
    setUpiId(src.upi_id ?? '');
    setUpiQrRef(src.upi_qr_ref ?? '');
    setPosterRef(src.poster_ref ?? '');
    setMaxCapacity(src.max_capacity ? String(src.max_capacity) : '');

    const decodedFood = parseEventFoodConfig(src);
    setFoodConfig(decodedFood);
    setModules((prev) => ({
      ...prev,
      food_coupons: decodedFood.enabled,
      squads_and_tasks: src.event_kind === 'flagship' ? true : prev.squads_and_tasks,
    }));
  }

  function toggleModule(key: keyof OptionalModules) {
    setModules((prev) => {
      const next = !prev[key];
      if (key === 'food_coupons') {
        setFoodConfig((fc) => ({ ...fc, enabled: next }));
      }
      return { ...prev, [key]: next };
    });
  }

  function toggleSpoc(id: string) {
    setSelectedSpocs((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  }

  async function submitEvent(targetStatus: 'published' | 'draft') {
    if (formRef.current && !formRef.current.reportValidity()) {
      return;
    }
    setBusyMode(targetStatus === 'published' ? 'publish' : 'draft');
    setError('');
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug: slug || undefined,
          event_kind: eventKind,
          summary,
          description,
          venue,
          starts_at: fromDatetimeLocalIST(startsAt),
          ends_at: fromDatetimeLocalIST(endsAt),
          status: targetStatus,
          is_paid: isPaid,
          fee_amount: isPaid ? Number(feeAmount) : null,
          upi_id: upiId,
          upi_qr_ref: upiQrRef,
          poster_ref: posterRef,
          max_capacity: maxCapacity ? Number(maxCapacity) : null,
          lead_user_id: leadUserId,
          spoc_ids: selectedSpocs,
          enabled_modules: normalizeEventModules({
            ...modules,
            tasks: modules.squads_and_tasks,
            teams: modules.squads_and_tasks,
            certificates: true,
            sub_events: eventKind === 'flagship',
          }),
          food_coupon_config: modules.food_coupons ? foodConfig : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create event.');
      router.push(
        targetStatus === 'draft' ? '/workspace/events?status=draft' : `/workspace/events/${data.id}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create event.');
      setBusyMode(null);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitEvent('published');
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="w-full max-w-none space-y-6 sm:space-y-8">
      {/* 1. Top Preset Selector (3 Quick-Start Cards + Clone Previous Event) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#C01E30]" />
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">
              2-Minute Setup — Quick-Start Presets
            </h3>
          </div>
          {recentEvents.length > 0 && (
            <div className="flex items-center gap-2">
              <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <select
                aria-label="Clone Previous Event"
                value={clonedEventId}
                onChange={(e) => handleCloneEvent(e.target.value)}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--color-2-mood)] focus:border-[#C01E30] focus:outline-none"
              >
                <option value="">Clone Previous Event…</option>
                {recentEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                key: 'free_talk' as const,
                title: 'Free Talk / Seminar',
                desc: 'Free pricing, optional modules off.',
                icon: Mic,
              },
              {
                key: 'paid_workshop' as const,
                title: 'Paid Workshop / Competition',
                desc: 'Paid ticketing & UTR verification on.',
                icon: CreditCard,
              },
              {
                key: 'flagship' as const,
                title: 'Multi-Day Flagship',
                desc: 'E-Summit style with squads & tasks.',
                icon: Layers,
              },
            ] as const
          ).map((preset) => {
            const Icon = preset.icon;
            const active = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset.key)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-[#C01E30] bg-[#C01E30]/[0.06] ring-1 ring-[#C01E30]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[#C01E30]/40'
                }`}
              >
                <div
                  className={`mt-0.5 rounded-lg p-2 ${
                    active ? 'bg-[#C01E30] text-white' : 'bg-[var(--surface)] text-[var(--text-muted)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--color-2-mood)]">
                    {preset.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{preset.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Essentials First (Always Visible) */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold text-[var(--text-muted)] border-b border-[var(--border-hairline)] pb-2">
          Essentials
        </h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Event Title <span className="text-[#C01E30]">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Startup Weekend Indore 2026"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Starts At
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-10 pr-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Ends At
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-10 pr-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Venue
            </label>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Central Auditorium, Acropolis Campus"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Maximum Capacity
            </label>
            <input
              type="number"
              min={1}
              value={maxCapacity}
              onChange={(e) => setMaxCapacity(e.target.value)}
              placeholder="Leave blank for unlimited"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] transition-all placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <ImageUploadField
              label="Event Poster"
              folder="events"
              value={posterRef}
              onChange={setPosterRef}
            />
          </div>

          {/* Free vs. Paid */}
          <div className="sm:col-span-2 space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-hairline)] accent-[#C01E30] focus:ring-[#C01E30]"
              />
              <div>
                <span className="text-sm font-semibold text-[var(--color-2-mood)]">
                  Paid Event
                </span>
                <p className="text-xs text-[var(--text-muted)]">
                  Participants will submit their Payment Reference (UTR) for verification.
                </p>
              </div>
            </label>

            {isPaid && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Ticket Fee (₹) <span className="text-[#C01E30]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="0.01"
                      value={feeAmount}
                      onChange={(e) => setFeeAmount(e.target.value)}
                      placeholder="e.g. 199.00"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      UPI ID for Direct Transfers
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. ecell@icici"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
                    />
                  </div>
                </div>
                <ImageUploadField
                  label="UPI Payment QR Code"
                  folder="events"
                  value={upiQrRef}
                  onChange={setUpiQrRef}
                />
              </div>
            )}
          </div>

          {/* Actual Event Lead */}
          <div className="sm:col-span-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[#C01E30]" />
              <span>Actual Event Lead</span>
            </label>
            <select
              value={leadUserId}
              onChange={(e) => setLeadUserId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-2-mood)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
            >
              {leadCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name || 'Unnamed Member'} ({c.role.replace('_', ' ')}
                  {c.designation ? ` · ${c.designation}` : ''})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Event Coordinator (SPOC) */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-[var(--text-muted)] border-b border-[var(--border-hairline)] pb-2">
          Event Coordinator (SPOC) <span className="text-[#C01E30]">*</span>
        </h3>

        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="search"
            placeholder="Search approved team members by name or role…"
            value={spocQuery}
            onChange={(e) => setSpocQuery(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-10 pr-4 py-2.5 text-xs text-[var(--color-2-mood)] focus:border-[#C01E30] focus:bg-[var(--surface)] focus:ring-1 focus:ring-[#C01E30] focus:outline-none"
          />
        </div>

        <div className="max-h-48 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 space-y-1.5">
          {filteredCandidates.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-[var(--surface)] cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={selectedSpocs.includes(c.id)}
                onChange={() => toggleSpoc(c.id)}
                className="h-4 w-4 rounded border-[var(--border-hairline)] accent-[#C01E30] focus:ring-[#C01E30]"
              />
              <div className="text-xs">
                <span className="font-semibold text-[var(--color-2-mood)]">
                  {c.full_name || 'Unnamed Member'}
                </span>
                <span className="text-[var(--text-muted)] ml-2">
                  ({c.role.replace('_', ' ')}
                  {c.designation ? ` · ${c.designation}` : ''})
                </span>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* 3. Optional Modules (Collapsed Accordion) */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setModulesOpen((prev) => !prev)}
          aria-expanded={modulesOpen}
          className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <div>
            <div className="text-sm font-semibold text-[var(--color-2-mood)]">
              Optional Modules
              {enabledModuleCount > 0 && (
                <span className="ml-2 inline-flex items-center rounded-full bg-[#C01E30]/10 px-2 py-0.5 text-[11px] font-semibold text-[#C01E30]">
                  {enabledModuleCount} enabled
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Meals, operational squads, external speakers, rulebooks, or Google Sheet sync
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
              modulesOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {modulesOpen && (
          <div className="border-t border-[var(--border-hairline)] p-5 space-y-3">
            {(
              [
                {
                  key: 'food_coupons' as const,
                  question: 'Does this event include meals/refreshments?',
                  icon: UtensilsCrossed,
                },
                {
                  key: 'squads_and_tasks' as const,
                  question: 'Assign operational squads & tasks?',
                  icon: Users,
                },
                {
                  key: 'guests_and_speakers' as const,
                  question: 'Hosting external speakers or guests?',
                  icon: Mic,
                },
                {
                  key: 'pre_event_manuals' as const,
                  question: 'Upload pre-event manuals / rulebooks?',
                  icon: BookOpen,
                },
                {
                  key: 'google_sheet_sync' as const,
                  question: 'Sync registrations to a Google Sheet?',
                  icon: FileSpreadsheet,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const checked = modules[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-3 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4 text-[var(--text-muted)]" />
                    <span className="text-xs font-semibold text-[var(--color-2-mood)]">
                      {item.question}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(item.key)}
                    className="h-4 w-4 rounded border-[var(--border-hairline)] accent-[#C01E30] focus:ring-[#C01E30]"
                  />
                </label>
              );
            })}

            {modules.food_coupons && (
              <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((mealType) => {
                  const theme = MEAL_THEMES[mealType];
                  const meal = foodConfig.meals[mealType];
                  return (
                    <label
                      key={mealType}
                      className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer ${
                        meal.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-[var(--border-hairline)] bg-[var(--surface)] opacity-75'
                      }`}
                    >
                      <span className="text-xs font-semibold text-[var(--color-2-mood)]">
                        {theme.title}
                      </span>
                      <input
                        type="checkbox"
                        checked={meal.enabled}
                        onChange={(e) =>
                          setFoodConfig((prev) => ({
                            ...prev,
                            meals: {
                              ...prev.meals,
                              [mealType]: { ...prev.meals[mealType], enabled: e.target.checked },
                            },
                          }))
                        }
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error alert */}
      {error && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Submit Buttons */}
      <div className="pt-2 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-[#C01E30] px-7 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#9E1625] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busyMode === 'publish' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Publishing Event…</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Create &amp; Publish Event</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void submitEvent('draft')}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-5 text-sm font-semibold text-[var(--color-2-mood)] transition-all hover:border-[#C01E30]/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busyMode === 'draft' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Draft…</span>
            </>
          ) : (
            <>
              <FileEdit className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Save as Draft</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
