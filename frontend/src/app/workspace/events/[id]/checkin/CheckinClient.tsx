'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, useCallback } from 'react';
import type QrScanner from 'qr-scanner';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  SwitchCamera,
  Ticket,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { MEAL_THEMES, type MealType } from '../../../../../lib/events/foodCoupons';

export interface ScannerEventOption {
  id: string;
  title: string;
  slug: string;
  status: string;
  starts_at: string | null;
  ends_at?: string | null;
  venue: string | null;
}

function getIstDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function computeEventDayCount(ev: ScannerEventOption | null): number {
  if (!ev?.starts_at || !ev?.ends_at) return 1;
  const startKey = getIstDateKey(ev.starts_at);
  const endKey = getIstDateKey(ev.ends_at);
  if (!startKey || !endKey || endKey <= startKey) return 1;
  const diffMs = new Date(`${endKey}T00:00:00Z`).getTime() - new Date(`${startKey}T00:00:00Z`).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(7, days));
}

type FeedbackState = 'success' | 'already' | 'error';

interface ScanResult {
  ok: boolean;
  state: FeedbackState;
  message: string;
  detail?: string;
  isAlreadyRedeemed?: boolean;
  mealTitle?: string;
  offlineQueued?: boolean;
  resolvedEvent?: ScannerEventOption | null;
  priorTime?: string;
}

interface RecentScanItem {
  id: string;
  state: FeedbackState;
  message: string;
  detail?: string;
  time: string;
}

interface CachedAttendee {
  id: string;
  ticket_code: string;
  qr_token: string;
  participant_name: string;
  participant_category: string;
  organization?: string;
  status: string;
  checked_in: boolean;
  checked_in_at?: string | null;
}

interface OfflineQueueItem {
  eventId: string;
  qr_token: string;
  timestamp: string;
  mode: 'admission' | 'food';
}

export default function CheckinClient({
  eventId: initialEventId,
  activeEvents: initialActiveEvents = [],
  backHref = '/workspace',
}: {
  eventId: string;
  activeEvents?: ScannerEventOption[];
  backHref?: string;
  backLabel?: string;
}) {
  const [activeEventId, setActiveEventId] = useState<string>(initialEventId);
  const [eventOptions, setEventOptions] = useState<ScannerEventOption[]>(initialActiveEvents);
  const [resolvedEvent, setResolvedEvent] = useState<ScannerEventOption | null>(() =>
    initialEventId !== 'auto'
      ? initialActiveEvents.find((e) => e.id === initialEventId) ?? null
      : null
  );
  const eventId = activeEventId;

  const [mode, setMode] = useState<'admission' | 'food'>('admission');
  const [selectedMeal, setSelectedMeal] = useState<MealType | 'all'>('all');
  const eventDayCount = computeEventDayCount(resolvedEvent);
  const dayNumbers = Array.from({ length: eventDayCount }, (_, i) => i + 1);
  const [selectedDay, setSelectedDay] = useState<number>(1);

  useEffect(() => {
    if (selectedDay > eventDayCount) {
      setSelectedDay(1);
    }
  }, [eventDayCount, selectedDay]);
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScanItem[]>([]);
  const [eventSheetOpen, setEventSheetOpen] = useState(false);
  const [eventSearch, setEventSearch] = useState('');
  const [manualSheetOpen, setManualSheetOpen] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem('edc_scanner_sound') !== '0';
    } catch {
      return true;
    }
  });
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Camera & Scanner State
  const [cameraOn, setCameraOn] = useState(false);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<{ token: string; timestamp: number } | null>(null);
  const busyRef = useRef(false);

  // Low Network / Offline State
  const [isOffline, setIsOffline] = useState(false);
  const [offlineAttendees, setOfflineAttendees] = useState<Record<string, CachedAttendee>>({});
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [stats, setStats] = useState<{ total: number; checkedIn: number }>({ total: 0, checkedIn: 0 });

  // Load active events for Event Toggle + load offline attendees & queue for active event
  useEffect(() => {
    if (eventOptions.length > 0) return;
    fetch('/api/workspace/checkin/auto')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.events && Array.isArray(d.events)) {
          setEventOptions(d.events);
        }
      })
      .catch(() => {});
  }, [eventOptions.length]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOffline(false);
      void syncOfflineQueue();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOffline(!navigator.onLine);

    if (eventId === 'auto') {
      // Aggregate offline roster across cached events for auto-detection fallback
      const merged: Record<string, CachedAttendee> = {};
      let totalSum = 0;
      let checkedInSum = 0;
      for (const ev of eventOptions) {
        try {
          const cachedStr = localStorage.getItem(`edc_attendees_${ev.id}`);
          if (cachedStr) {
            const parsed = JSON.parse(cachedStr) as Record<string, CachedAttendee>;
            const uniqueMap = new Map<string, CachedAttendee>();
            for (const [k, a] of Object.entries(parsed)) {
              merged[k] = a;
              if (a?.id) uniqueMap.set(a.id, a);
            }
            const list = Array.from(uniqueMap.values());
            totalSum += list.length;
            checkedInSum += list.filter((a) => a.checked_in).length;
          }
        } catch {}
      }
      setOfflineAttendees(merged);
      setStats({ total: totalSum, checkedIn: checkedInSum });
      setOfflineQueue([]);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    const cachedStr = localStorage.getItem(`edc_attendees_${eventId}`);
    if (cachedStr) {
      try {
        const parsed = JSON.parse(cachedStr);
        setOfflineAttendees(parsed);
        const uniqueMap = new Map<string, CachedAttendee>();
        for (const a of Object.values(parsed) as CachedAttendee[]) {
          if (a?.id) uniqueMap.set(a.id, a);
        }
        const list = Array.from(uniqueMap.values());
        setStats({
          total: list.length,
          checkedIn: list.filter((a) => a.checked_in).length,
        });
      } catch {}
    } else {
      setOfflineAttendees({});
      setStats({ total: 0, checkedIn: 0 });
    }

    const queueStr = localStorage.getItem(`edc_offline_queue_${eventId}`);
    if (queueStr) {
      try {
        setOfflineQueue(JSON.parse(queueStr));
      } catch {}
    } else {
      setOfflineQueue([]);
    }

    void refreshRoster(eventId);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [eventId, eventOptions.length]);

  async function refreshRoster(targetId = eventId) {
    if (!targetId || targetId === 'auto') return;
    try {
      const res = await fetch(`/api/events/${targetId}/checkin`);
      if (res.ok) {
        const data = await res.json();
        if (data.attendees && Array.isArray(data.attendees)) {
          const map: Record<string, CachedAttendee> = {};
          for (const a of data.attendees) {
            map[a.qr_token] = a;
            if (a.ticket_code) {
              map[a.ticket_code.toUpperCase()] = a;
            }
          }
          setOfflineAttendees(map);
          setStats({
            total: data.total || data.attendees.length,
            checkedIn: data.checked_in_count || 0,
          });
          localStorage.setItem(`edc_attendees_${targetId}`, JSON.stringify(map));
        }
      }
    } catch {
      // Offline fallback: rely on already loaded local cache
    }
  }

  const unlockAudio = useCallback(() => {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) unlockAudio();
    try {
      localStorage.setItem('edc_scanner_sound', next ? '1' : '0');
    } catch {}
  };

  const pushResult = useCallback((nextResult: ScanResult) => {
    setResult(nextResult);
    setRecentScans((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        state: nextResult.state,
        message: nextResult.message,
        detail: nextResult.detail,
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      },
      ...prev.slice(0, 2),
    ]);
  }, []);

  // 3-State Audio & Haptic feedback on scan ('success' | 'already' | 'error')
  const playFeedback = useCallback((state: FeedbackState) => {
    if (typeof window === 'undefined') return;

    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        if (state === 'success') {
          navigator.vibrate([40, 30, 60]);
        } else if (state === 'already') {
          navigator.vibrate([50, 50, 50]);
        } else {
          navigator.vibrate([120, 50, 120]);
        }
      }
    } catch {}

    if (!soundOn) return;

    try {
      const ctx = unlockAudio();
      if (!ctx) return;
      const now = ctx.currentTime;

      const playTone = (freq: number, startOffset: number, dur: number, vol: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(vol, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur);
      };

      if (state === 'success') {
        // C5 -> G5 soft rising two-note chime
        playTone(523.25, 0, 0.12, 0.12);
        playTone(783.99, 0.09, 0.18, 0.12);
      } else if (state === 'already') {
        // F4 x 2 neutral double-tap muted tone
        playTone(349.23, 0, 0.09, 0.1);
        playTone(349.23, 0.12, 0.09, 0.1);
      } else {
        // E4 -> A3 soft low descending tone
        playTone(329.63, 0, 0.14, 0.14);
        playTone(220.0, 0.12, 0.2, 0.14);
      }
    } catch {}
  }, [soundOn, unlockAudio]);

  // Sync queued offline check-ins to server
  async function syncOfflineQueue() {
    if (offlineQueue.length === 0 || syncingQueue) return;
    setSyncingQueue(true);
    let remaining = [...offlineQueue];

    for (const item of offlineQueue) {
      try {
        const targetEvId = item.eventId || eventId;
        const endpoint =
          targetEvId === 'auto'
            ? '/api/workspace/checkin/auto'
            : item.mode === 'food'
              ? `/api/events/${targetEvId}/food-coupons/redeem`
              : `/api/events/${targetEvId}/checkin`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qr_token: item.qr_token, mode: item.mode }),
        });

        if (res.ok || res.status === 409) {
          remaining = remaining.filter((q) => q.qr_token !== item.qr_token);
        }
      } catch {
        break;
      }
    }

    setOfflineQueue(remaining);
    localStorage.setItem(`edc_offline_queue_${eventId}`, JSON.stringify(remaining));
    setSyncingQueue(false);
    void refreshRoster();
  }

  const processToken = useCallback(
    async (rawToken: string) => {
      const token = rawToken.trim();
      if (!token) return;

      // Debounce repeat scans of same token within 2.5 seconds
      const now = Date.now();
      if (
        lastScannedRef.current &&
        lastScannedRef.current.token === token &&
        now - lastScannedRef.current.timestamp < 2500
      ) {
        return;
      }
      lastScannedRef.current = { token, timestamp: now };

      busyRef.current = true;
      setBusy(true);

      // Auto-detect coupon mode if token starts with EDC-COUPON
      const isCouponToken = token.startsWith('EDC-COUPON:');
      const activeMode = isCouponToken ? 'food' : mode;
      if (isCouponToken && mode !== 'food') {
        setMode('food');
      }

      // Check offline local verification fallback if offline or server unreachable
      const tryOfflineVerification = () => {
        const cached = offlineAttendees[token] || offlineAttendees[token.toUpperCase()];
        if (cached) {
          if (cached.checked_in) {
            playFeedback('already');
            pushResult({
              ok: false,
              state: 'already',
              isAlreadyRedeemed: true,
              message: `Already Checked In: ${cached.participant_name}`,
              detail: cached.checked_in_at
                ? `Prior time: ${new Date(cached.checked_in_at).toLocaleTimeString('en-IN')}`
                : 'Scanned previously.',
              priorTime: cached.checked_in_at
                ? new Date(cached.checked_in_at).toLocaleTimeString('en-IN')
                : undefined,
            });
            return true;
          }

          // Mark verified in local offline cache
          const updatedAttendee = {
            ...cached,
            checked_in: true,
            checked_in_at: new Date().toISOString(),
          };
          const updatedAttendees = {
            ...offlineAttendees,
            [token]: updatedAttendee,
            [cached.ticket_code]: updatedAttendee,
          };
          setOfflineAttendees(updatedAttendees);
          localStorage.setItem(`edc_attendees_${eventId}`, JSON.stringify(updatedAttendees));

          // Enqueue for background sync
          const newQueueItem: OfflineQueueItem = {
            eventId,
            qr_token: token,
            timestamp: new Date().toISOString(),
            mode: activeMode,
          };
          const updatedQueue = [...offlineQueue, newQueueItem];
          setOfflineQueue(updatedQueue);
          localStorage.setItem(`edc_offline_queue_${eventId}`, JSON.stringify(updatedQueue));
          setStats((prev) => ({ ...prev, checkedIn: prev.checkedIn + 1 }));

          playFeedback('success');
          pushResult({
            ok: true,
            state: 'success',
            message: `Checked in (Offline): ${cached.participant_name}`,
            detail: `Ticket: ${cached.ticket_code} · Day ${selectedDay} · Queued for sync`,
            offlineQueued: true,
          });
          return true;
        }
        return false;
      };

      try {
        // If device is completely offline, verify against local cache immediately
        if (isOffline) {
          if (activeMode === 'food') {
            playFeedback('error');
            pushResult({
              ok: false,
              state: 'error',
              message: 'Device is offline.',
              detail: 'Connect to internet to verify & tear meal coupons.',
            });
          } else {
            const handled = tryOfflineVerification();
            if (!handled) {
              playFeedback('error');
              pushResult({
                ok: false,
                state: 'error',
                message: 'Token not found in offline roster cache.',
                detail: 'Connect to internet to verify new registrations.',
              });
            }
          }
          setTokenInput('');
          busyRef.current = false;
          setBusy(false);
          return;
        }

        // Live network request with 10-second timeout (tolerates serverless cold starts)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        if (eventId === 'auto') {
          const res = await fetch('/api/workspace/checkin/auto', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              qr_token: token,
              mode: activeMode,
              expected_meal_type: selectedMeal,
              day_number: selectedDay,
            }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const data = await res.json();

          const evMeta = (data.event as ScannerEventOption | undefined) ?? null;
          if (evMeta) {
            setResolvedEvent(evMeta);
          }

          if (!res.ok) {
            const isDup = Boolean(data.is_already_redeemed || data.already_checked_in || /already/i.test(data.error ?? ''));
            playFeedback(isDup ? 'already' : 'error');
            pushResult({
              ok: false,
              state: isDup ? 'already' : 'error',
              message: data.error ?? 'Verification rejected.',
              detail: data.participant_name
                ? `${data.participant_name}${data.ticket_code ? ` (${data.ticket_code})` : ''}`
                : undefined,
              isAlreadyRedeemed: isDup,
              mealTitle: data.meal_title,
              resolvedEvent: evMeta,
              priorTime: data.redeemed_at || data.checked_in_at
                ? new Date(data.redeemed_at || data.checked_in_at).toLocaleTimeString('en-IN')
                : undefined,
            });
          } else if (data.already_checked_in) {
            playFeedback('already');
            pushResult({
              ok: false,
              state: 'already',
              isAlreadyRedeemed: true,
              message: `Already Checked In: ${data.participant_name ?? 'Attendee'}`,
              detail: data.checked_in_at
                ? `Prior scan: ${new Date(data.checked_in_at).toLocaleTimeString('en-IN')}`
                : evMeta?.title,
              resolvedEvent: evMeta,
              priorTime: data.checked_in_at
                ? new Date(data.checked_in_at).toLocaleTimeString('en-IN')
                : undefined,
            });
          } else {
            playFeedback('success');
            pushResult({
              ok: true,
              state: 'success',
              message:
                activeMode === 'food'
                  ? data.message ?? 'Food Coupon Redeemed!'
                  : `${data.participant_name} (${data.ticket_code})`,
              detail:
                activeMode === 'food'
                  ? `${data.meal_title} · ${data.participant_name}`
                  : `Day ${selectedDay} · ${data.sheets_synced ? 'Synced to Sheets' : evMeta?.title || 'Checked in'}`,
              mealTitle: data.meal_title,
              resolvedEvent: evMeta,
            });
            setStats((prev) => ({ ...prev, checkedIn: prev.checkedIn + 1 }));
          }
        } else if (activeMode === 'food') {
          const res = await fetch(`/api/events/${eventId}/food-coupons/redeem`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              qr_token: token,
              expected_meal_type: selectedMeal,
              day_number: selectedDay,
            }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const data = await res.json();

          if (!res.ok) {
            const isDup = Boolean(data.is_already_redeemed || /already/i.test(data.error ?? ''));
            playFeedback(isDup ? 'already' : 'error');
            pushResult({
              ok: false,
              state: isDup ? 'already' : 'error',
              message: data.error ?? 'Redemption rejected.',
              detail: data.redeemed_at
                ? `Prior scan: ${new Date(data.redeemed_at).toLocaleTimeString('en-IN')}`
                : 'Coupon denied.',
              isAlreadyRedeemed: isDup,
              mealTitle: data.meal_title,
              priorTime: data.redeemed_at
                ? new Date(data.redeemed_at).toLocaleTimeString('en-IN')
                : undefined,
            });
          } else {
            playFeedback('success');
            pushResult({
              ok: true,
              state: 'success',
              message: data.message ?? 'Food Coupon Redeemed!',
              detail: `${data.meal_title} · ${data.participant_name}`,
              mealTitle: data.meal_title,
            });
          }
        } else {
          const res = await fetch(`/api/events/${eventId}/checkin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qr_token: token, day_number: selectedDay }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const data = await res.json();

          if (!res.ok) {
            const isDup = Boolean(data.already_checked_in || /already/i.test(data.error ?? ''));
            playFeedback(isDup ? 'already' : 'error');
            pushResult({
              ok: false,
              state: isDup ? 'already' : 'error',
              isAlreadyRedeemed: isDup,
              message: data.error ?? 'Check-in rejected.',
              detail: data.participant_name
                ? `${data.participant_name} (${data.ticket_code})`
                : undefined,
            });
          } else if (data.already_checked_in) {
            playFeedback('already');
            pushResult({
              ok: false,
              state: 'already',
              isAlreadyRedeemed: true,
              message: `Already Checked In: ${data.participant_name ?? 'Attendee'}`,
              detail: data.checked_in_at
                ? `Prior scan: ${new Date(data.checked_in_at).toLocaleTimeString('en-IN')}`
                : `Ticket ${data.ticket_code ?? ''}`,
              priorTime: data.checked_in_at
                ? new Date(data.checked_in_at).toLocaleTimeString('en-IN')
                : undefined,
            });
          } else {
            playFeedback('success');
            pushResult({
              ok: true,
              state: 'success',
              message: `${data.participant_name} (${data.ticket_code})`,
              detail: `Day ${selectedDay} · ${data.sheets_synced ? 'Synced to Google Sheets' : data.sheets_note || 'Recorded in portal'}`,
            });
            setStats((prev) => ({ ...prev, checkedIn: prev.checkedIn + 1 }));
          }
        }
        setTokenInput('');
      } catch {
        if (activeMode === 'food') {
          playFeedback('error');
          pushResult({
            ok: false,
            state: 'error',
            message: 'Network timeout verifying meal coupon.',
            detail: 'Live connection is required to verify and tear meal coupons without duplicates.',
          });
        } else {
          // Network timeout or drop: fallback to offline admission verification!
          const handled = tryOfflineVerification();
          if (!handled) {
            playFeedback('error');
            pushResult({
              ok: false,
              state: 'error',
              message: 'Weak campus network and token not in offline cache.',
              detail: 'Please retry or type the Ticket Code manually.',
            });
          }
        }
        setTokenInput('');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [eventId, isOffline, mode, offlineAttendees, offlineQueue, playFeedback, pushResult, selectedDay, selectedMeal]
  );

  const processTokenRef = useRef(processToken);
  processTokenRef.current = processToken;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    unlockAudio();
    setManualSheetOpen(false);
    void processToken(tokenInput);
  }

  // Start Camera with Nimiq QrScanner (Web Worker + hardware-accelerated)
  const startCamera = useCallback(async (facing: 'environment' | 'user' = 'environment') => {
    unlockAudio();
    setIsRequestingCamera(true);
    setCameraError(null);

    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current.destroy();
      scannerRef.current = null;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not supported in this browser. Please use Chrome/Safari or photo upload.');
      setCameraOn(false);
      setIsRequestingCamera(false);
      return;
    }

    const video = videoRef.current;
    if (!video) {
      setIsRequestingCamera(false);
      return;
    }

    try {
      const { default: QrScanner } = await import('qr-scanner');
      const scanner = new QrScanner(
        video,
        (result) => {
          if (!busyRef.current && result?.data) {
            void processTokenRef.current(result.data);
          }
        },
        {
          preferredCamera: facing,
          maxScansPerSecond: 12,
          returnDetailedScanResult: true,
          highlightScanRegion: false,
          highlightCodeOutline: true,
        }
      );

      scannerRef.current = scanner;
      await scanner.start();

      const flashSupported = await scanner.hasFlash().catch(() => false);
      setHasTorch(flashSupported);
      setTorchOn(false);
      setCameraOn(true);
      setFacingMode(facing);
      setCameraError(null);
    } catch (err: any) {
      console.warn('Camera permission or device error:', err);
      if (scannerRef.current) {
        scannerRef.current.stop();
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
      const name = err?.name;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Tap the button below to grant permission in your browser.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera found on this device. You can manually enter the ticket code or upload a photo.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera is in use by another app or browser tab. Please close other tabs and retry.');
      } else {
        setCameraError('Could not start camera. Tap the button below to retry with camera permissions.');
      }
      setCameraOn(false);
    } finally {
      setIsRequestingCamera(false);
    }
  }, [unlockAudio]);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current.destroy();
      scannerRef.current = null;
    }
    setCameraOn(false);
    setTorchOn(false);
    setHasTorch(false);
  }, []);

  // Toggle Camera on/off
  async function toggleCamera() {
    if (cameraOn) {
      stopCamera();
    } else {
      await startCamera(facingMode);
    }
  }

  // Switch between back and front cameras
  async function switchFacingMode() {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    if (scannerRef.current) {
      try {
        await scannerRef.current.setCamera(nextMode);
        setFacingMode(nextMode);
        const flashSupported = await scannerRef.current.hasFlash().catch(() => false);
        setHasTorch(flashSupported);
        setTorchOn(false);
        return;
      } catch {
        // Fallback to full restart if setCamera is unsupported
      }
    }
    await startCamera(nextMode);
  }

  // Toggle phone torch / flashlight
  async function toggleTorch() {
    if (!scannerRef.current) return;
    try {
      await scannerRef.current.toggleFlash();
      setTorchOn(scannerRef.current.isFlashOn());
    } catch {}
  }

  // Handle direct photo capture/upload fallback
  async function handlePhotoCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    unlockAudio();
    busyRef.current = true;
    setBusy(true);
    try {
      const { default: QrScanner } = await import('qr-scanner');
      const scanRes = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      if (scanRes?.data) {
        void processToken(scanRes.data);
        return;
      }
    } catch {
      // Fall through to no-QR error state
    }

    playFeedback('error');
    pushResult({
      ok: false,
      state: 'error',
      message: 'No readable QR code found in photo.',
      detail: 'Please take a clearer, well-lit photo of the ticket QR.',
    });
    busyRef.current = false;
    setBusy(false);
  }

  // Auto-attempt starting camera on component mount if supported and allowed
  useEffect(() => {
    let active = true;

    if (typeof navigator !== 'undefined' && (navigator as any)?.permissions?.query) {
      (navigator as any).permissions
        .query({ name: 'camera' })
        .then((permissionStatus: { state: string }) => {
          if (!active) return;
          if (permissionStatus.state === 'granted') {
            void startCamera('environment');
          } else {
            // Keep camera off and invite volunteer to tap the button (prevents mobile gesture blocks)
            setCameraOn(false);
          }
        })
        .catch(() => {
          // If query unsupported, attempt start safely
          if (active) void startCamera('environment');
        });
    } else {
      void startCamera('environment');
    }

    return () => {
      active = false;
      if (scannerRef.current) {
        scannerRef.current.stop();
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
    };
  }, [startCamera]);

  const handleSwitchEvent = (nextId: string) => {
    setActiveEventId(nextId);
    setResult(null);
    if (nextId === 'auto') {
      setResolvedEvent(null);
    } else {
      const matched = eventOptions.find((e) => e.id === nextId) ?? null;
      setResolvedEvent(matched);
    }
  };

  const activeEventTitle =
    activeEventId === 'auto'
      ? resolvedEvent
        ? `Auto · ${resolvedEvent.title}`
        : 'Auto-Detect (Any Event)'
      : eventOptions.find((e) => e.id === activeEventId)?.title || resolvedEvent?.title || 'Selected Event';

  const filteredEventOptions = eventOptions.filter((ev) => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ev.title.toLowerCase().includes(q) ||
      (ev.venue ?? '').toLowerCase().includes(q)
    );
  });

  const renderFeedbackCard = (compact = false) => {
    if (!result) return null;
    const isSuccess = result.state === 'success';
    const isAlready = result.state === 'already';
    const borderClass = isSuccess
      ? 'border-emerald-500/40 bg-[#0F1F18]/95'
      : isAlready
        ? 'border-amber-500/40 bg-[#211A0E]/95'
        : 'border-[#C51E2E]/50 bg-[#231114]/95';

    return (
      <div
        role="status"
        aria-live="polite"
        className={`relative rounded-xl border ${borderClass} ${compact ? 'p-3' : 'p-4'} text-white`}
      >
        <button
          type="button"
          onClick={() => setResult(null)}
          className="absolute top-2 right-2 rounded-lg p-1.5 text-white/60 hover:text-white cursor-pointer border-0 bg-transparent"
          aria-label="Dismiss scan result"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-2.5 pr-7">
          {isSuccess ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : isAlready ? (
            <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isAlready && (
                <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-500/20 text-amber-300">
                  {result.mealTitle ? 'Already Redeemed' : 'Already Checked In'}
                </span>
              )}
              <p className="text-sm font-semibold leading-snug text-white truncate">
                {result.message}
              </p>
            </div>

            {result.detail && (
              <p className="text-xs text-white/75 leading-snug">
                {result.detail}
              </p>
            )}

            {result.resolvedEvent && activeEventId === 'auto' && (
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] text-white/70 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{result.resolvedEvent.title}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchEvent(result.resolvedEvent!.id)}
                  className="shrink-0 rounded-lg bg-[#C51E2E] px-2.5 py-1 text-[11px] font-semibold text-white border-0 cursor-pointer"
                >
                  Lock Gate to Event
                </button>
              </div>
            )}

            {result.offlineQueued && (
              <div className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                <Clock className="h-3 w-3" />
                <span>Queued offline for cloud sync</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col h-[100dvh] w-full bg-[#0B0C0E] text-white overflow-hidden select-none">
      {/* 1. COMPACT TERMINAL HEADER */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] border-b border-white/10 bg-[#141518]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-white/10 bg-[#0B0C0E] text-white/85 hover:text-white no-underline shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-white truncate">
              Gate Scanner
            </div>
            <div className="text-[11px] text-white/60 tabular-nums">
              Checked in: <span className="text-white font-semibold">{stats.checkedIn}/{stats.total}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-white/10 bg-[#0B0C0E] text-xs font-medium text-white/85 hover:text-white cursor-pointer"
            aria-label={soundOn ? 'Mute scanner sound' : 'Turn scanner sound on'}
          >
            {soundOn ? <Volume2 className="h-4 w-4 text-white" /> : <VolumeX className="h-4 w-4 text-white/50" />}
            <span className="hidden sm:inline">{soundOn ? 'Sound On' : 'Muted'}</span>
          </button>

          <div
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-3 rounded-xl border text-xs font-medium ${
              isOffline
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : 'border-white/10 bg-[#0B0C0E] text-emerald-400'
            }`}
          >
            {isOffline ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isOffline ? 'Offline' : 'Online'}</span>
          </div>
        </div>
      </header>

      {/* 2. MOBILE COMPACT CONTROL STRIP (< 1024px) */}
      <div className="lg:hidden shrink-0 border-b border-white/10 bg-[#141518] px-3 py-2 space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEventSheetOpen(true)}
            className="flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0C0E] px-3 text-left text-xs font-medium text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              {activeEventId === 'auto' && <Sparkles className="h-3.5 w-3.5 text-[#C51E2E] shrink-0" />}
              <span className="truncate">{activeEventTitle}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-white/50 shrink-0" />
          </button>

          {eventDayCount > 1 && (
            <select
              aria-label="Event Day"
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              className="min-h-[44px] rounded-xl border border-white/10 bg-[#0B0C0E] px-2.5 text-xs font-semibold text-white cursor-pointer focus:border-[#C51E2E] focus:outline-none"
            >
              {dayNumbers.map((day) => (
                <option key={day} value={day} className="bg-[#141518] text-white">
                  Day {day}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="grid grid-cols-2 flex-1 rounded-xl bg-[#0B0C0E] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('admission');
                setResult(null);
              }}
              className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
                mode === 'admission' ? 'bg-[#C51E2E] text-white' : 'bg-transparent text-white/65'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Admission</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('food');
                setResult(null);
              }}
              className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
                mode === 'food' ? 'bg-[#C51E2E] text-white' : 'bg-transparent text-white/65'
              }`}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Meals</span>
            </button>
          </div>
        </div>

        {mode === 'food' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(['all', 'breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMeal(m)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize border cursor-pointer ${
                  selectedMeal === m
                    ? 'border-[#C51E2E] bg-[#C51E2E]/20 text-white'
                    : 'border-white/10 bg-[#0B0C0E] text-white/65'
                }`}
              >
                {m === 'all' ? 'All Meals' : m.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. MAIN SPLIT AREA: VIEWFINDER (LEFT/CENTER) + DESKTOP OPERATIONS PANEL (RIGHT) */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_420px]">
        {/* CAMERA VIEWFINDER PANE */}
        <div className="relative flex-1 min-h-0 flex flex-col bg-[#0B0C0E] overflow-hidden">
          <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              onPlaying={() => setCameraOn(true)}
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                cameraOn ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'
              }`}
            />

            {/* Subtle Viewfinder Vignette & White Corner Brackets */}
            {cameraOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4">
                <div className="relative h-52 w-52 sm:h-64 sm:w-64 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.42)] flex flex-col items-center justify-between p-3">
                  <span className="absolute top-0 left-0 h-6 w-6 border-t-[3px] border-l-[3px] border-white rounded-tl-xl" />
                  <span className="absolute top-0 right-0 h-6 w-6 border-t-[3px] border-r-[3px] border-white rounded-tr-xl" />
                  <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[3px] border-l-[3px] border-white rounded-bl-xl" />
                  <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[3px] border-r-[3px] border-white rounded-br-xl" />

                  <div className="w-full h-[1.5px] bg-white/70 animate-pulse my-auto" />
                </div>

                <span className="mt-4 rounded-full bg-[#0B0C0E]/80 border border-white/10 px-3 py-1 text-xs font-medium text-white/90">
                  Scan attendee QR code
                </span>
              </div>
            )}

            {/* Floating Camera Controls (Torch / Flip / Stop) */}
            {cameraOn && (
              <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                {hasTorch && (
                  <button
                    type="button"
                    onClick={() => void toggleTorch()}
                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      torchOn
                        ? 'border-amber-400 bg-amber-400 text-black'
                        : 'border-white/15 bg-[#141518]/90 text-white hover:bg-[#141518]'
                    }`}
                    title={torchOn ? 'Turn Off Flashlight' : 'Turn On Flashlight'}
                  >
                    {torchOn ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void switchFacingMode()}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#141518]/90 text-white hover:bg-[#141518] cursor-pointer"
                  title="Flip Camera"
                >
                  <SwitchCamera className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#C51E2E]/60 bg-[#C51E2E] text-white cursor-pointer"
                  title="Stop Camera"
                >
                  <CameraOff className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Placeholder when Camera is Off */}
            {!cameraOn && (
              <div className="relative z-10 flex flex-col items-center justify-center p-6 text-center max-w-sm">
                <div className="h-14 w-14 rounded-2xl bg-[#141518] border border-white/10 flex items-center justify-center mb-3 text-white">
                  {isRequestingCamera ? (
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  ) : (
                    <Camera className="h-6 w-6 text-white/85" />
                  )}
                </div>

                <h3 className="text-base font-semibold text-white mb-1">
                  {isRequestingCamera ? 'Starting Camera…' : 'Camera Ready'}
                </h3>

                <p className="text-xs text-white/65 mb-4 leading-relaxed">
                  {cameraError ? (
                    <span className="text-[#F87171]">{cameraError}</span>
                  ) : (
                    'Point camera at an attendee QR ticket to verify instantly.'
                  )}
                </p>

                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  disabled={isRequestingCamera}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C51E2E] px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer disabled:opacity-50"
                >
                  {isRequestingCamera ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  <span>{cameraError ? 'Retry Camera' : 'Start Camera'}</span>
                </button>
              </div>
            )}

            {/* Mobile Instant Scan Feedback Banner (Overlays bottom edge of viewfinder without layout shift) */}
            {result && (
              <div className="lg:hidden absolute inset-x-3 bottom-3 z-20">
                {renderFeedbackCard(true)}
              </div>
            )}
          </div>

          {/* Desktop Viewfinder Footer */}
          <div className="hidden lg:flex items-center justify-between px-4 py-2.5 border-t border-white/10 bg-[#141518] text-xs text-white/65">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${cameraOn ? 'bg-emerald-400' : 'bg-white/30'}`} />
              <span>High-Speed QR Scanner</span>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0C0E] px-3 py-1.5 text-xs font-medium text-white hover:border-white/25 cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Upload QR</span>
            </button>
          </div>
        </div>

        {/* DESKTOP OPERATIONS SIDE PANEL (>= 1024px) */}
        <aside className="hidden lg:flex lg:flex-col lg:justify-between bg-[#141518] border-l border-white/10 p-5 overflow-y-auto gap-4">
          <div className="space-y-4">
            {/* Event Selector + Day Selector */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Active Event Gate
              </label>
              <button
                type="button"
                onClick={() => setEventSheetOpen(true)}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0C0E] px-3.5 text-left text-sm font-medium text-white hover:border-white/25 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  {activeEventId === 'auto' && <Sparkles className="h-4 w-4 text-[#C51E2E] shrink-0" />}
                  <span className="truncate">{activeEventTitle}</span>
                </span>
                <ChevronDown className="h-4 w-4 text-white/50 shrink-0" />
              </button>

              {eventDayCount > 1 && (
                <div className="flex items-center gap-1.5">
                  {dayNumbers.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        selectedDay === day
                          ? 'border-[#C51E2E] bg-[#C51E2E]/15 text-white'
                          : 'border-white/10 bg-[#0B0C0E] text-white/60 hover:text-white'
                      }`}
                    >
                      Day {day}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mode Toggle */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 rounded-xl bg-[#0B0C0E] p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setMode('admission');
                    setResult(null);
                  }}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer ${
                    mode === 'admission' ? 'bg-[#C51E2E] text-white' : 'bg-transparent text-white/65 hover:text-white'
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5" />
                  <span>Admission</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('food');
                    setResult(null);
                  }}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border-0 cursor-pointer ${
                    mode === 'food' ? 'bg-[#C51E2E] text-white' : 'bg-transparent text-white/65 hover:text-white'
                  }`}
                >
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  <span>Meals</span>
                </button>
              </div>

              {mode === 'food' && (
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMeal(m)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize border cursor-pointer ${
                        selectedMeal === m
                          ? 'border-[#C51E2E] bg-[#C51E2E]/20 text-white'
                          : 'border-white/10 bg-[#0B0C0E] text-white/65 hover:text-white'
                      }`}
                    >
                      {m === 'all' ? 'All Meals' : m.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Latest Scan Feedback Card */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Latest Scan
              </div>
              {result ? (
                renderFeedbackCard(false)
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-4 text-xs text-white/50">
                  Waiting for next QR scan or manual ticket code…
                </div>
              )}
            </div>

            {/* Recent 3 Scans */}
            {recentScans.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Recent Activity
                </div>
                <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0B0C0E]">
                  {recentScans.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span className="truncate text-white/85 font-medium">{item.message}</span>
                      <span className="shrink-0 text-[10px] text-white/45 tabular-nums">{item.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Inline Manual Ticket Input + Offline Sync */}
          <div className="space-y-3 pt-3 border-t border-white/10">
            <form onSubmit={handleSubmit} className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50">
                Manual Ticket Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={mode === 'food' ? 'Coupon token…' : 'EDC-AITR-…'}
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-white/10 bg-[#0B0C0E] px-3 text-sm text-white placeholder:text-white/40 focus:border-[#C51E2E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !tokenInput.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#C51E2E] text-sm font-semibold text-white border-0 cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
                </button>
              </div>
            </form>

            {offlineQueue.length > 0 && (
              <button
                type="button"
                onClick={() => void syncOfflineQueue()}
                disabled={syncingQueue || isOffline}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
                <span>{syncingQueue ? 'Syncing…' : `Sync Offline Queue (${offlineQueue.length})`}</span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* 4. MOBILE COMPACT BOTTOM ACTION BAR (< 1024px) */}
      <div className="lg:hidden shrink-0 border-t border-white/10 bg-[#141518] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
        {offlineQueue.length > 0 && (
          <button
            type="button"
            onClick={() => void syncOfflineQueue()}
            disabled={syncingQueue || isOffline}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
            <span>{syncingQueue ? 'Syncing…' : `Sync Offline Queue (${offlineQueue.length})`}</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0B0C0E] text-xs font-semibold text-white cursor-pointer"
          >
            <ImageIcon className="h-4 w-4" />
            <span>Upload QR</span>
          </button>

          <button
            type="button"
            onClick={() => setManualSheetOpen(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C51E2E] text-xs font-semibold text-white border-0 cursor-pointer"
          >
            <Keyboard className="h-4 w-4" />
            <span>Manual Entry</span>
          </button>
        </div>
      </div>

      {/* Hidden Photo Capture / Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoCapture}
        className="hidden"
      />

      {/* SEARCHABLE EVENT SELECTOR SHEET / MODAL */}
      {eventSheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
          onClick={() => setEventSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#141518] text-white overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <h3 className="text-sm font-semibold text-white">Select Event Gate</h3>
              <button
                type="button"
                onClick={() => setEventSheetOpen(false)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/5 text-white/70 hover:text-white border-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 border-b border-white/10">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                <input
                  type="search"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Search active events…"
                  className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#0B0C0E] pl-9 pr-3 text-sm text-white placeholder:text-white/40 focus:border-[#C51E2E] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/10 pb-[env(safe-area-inset-bottom)]">
              <button
                type="button"
                onClick={() => {
                  handleSwitchEvent('auto');
                  setEventSheetOpen(false);
                }}
                className={`w-full min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-2 border-0 cursor-pointer ${
                  activeEventId === 'auto' ? 'bg-[#C51E2E]/15 text-white' : 'bg-transparent text-white/85 hover:bg-white/5'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="h-4 w-4 text-[#C51E2E]" />
                  <span>Auto-Detect (Any Event)</span>
                </span>
                {activeEventId === 'auto' && <span className="text-xs font-semibold text-[#C51E2E]">Active</span>}
              </button>

              {filteredEventOptions.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    handleSwitchEvent(ev.id);
                    setEventSheetOpen(false);
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-left flex items-center justify-between gap-2 border-0 cursor-pointer ${
                    activeEventId === ev.id ? 'bg-[#C51E2E]/15 text-white' : 'bg-transparent text-white/85 hover:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{ev.title}</div>
                    {ev.venue && <div className="text-xs text-white/50 truncate">{ev.venue}</div>}
                  </div>
                  {activeEventId === ev.id && <span className="text-xs font-semibold text-[#C51E2E] shrink-0">Locked</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE MANUAL ENTRY BOTTOM SHEET */}
      {manualSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[60] flex items-end justify-center bg-black/75"
          onClick={() => setManualSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl border-t border-white/10 bg-[#141518] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Manual Ticket Entry</h3>
              <button
                type="button"
                onClick={() => setManualSheetOpen(false)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/5 text-white/70 border-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  autoFocus
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={mode === 'food' ? 'Paste coupon token…' : 'Type Ticket Code (e.g. EDC-AITR-…)'}
                  className="w-full min-h-[46px] rounded-xl border border-white/10 bg-[#0B0C0E] px-3.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-[#C51E2E] focus:outline-none"
                />
                <QrCode className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40 pointer-events-none" />
              </div>

              <button
                type="submit"
                disabled={busy || !tokenInput.trim()}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C51E2E] text-sm font-semibold text-white border-0 cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                <span>Verify</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
