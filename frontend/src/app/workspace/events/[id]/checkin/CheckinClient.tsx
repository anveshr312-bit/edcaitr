'use client';

import { useEffect, useRef, useState, type FormEvent, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Ticket,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { MEAL_THEMES, type MealType } from '../../../../../lib/events/foodCoupons';

interface ScanResult {
  ok: boolean;
  message: string;
  detail?: string;
  isAlreadyRedeemed?: boolean;
  mealTitle?: string;
  offlineQueued?: boolean;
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

export default function CheckinClient({ eventId }: { eventId: string }) {
  const [mode, setMode] = useState<'admission' | 'food'>('admission');
  const [selectedMeal, setSelectedMeal] = useState<MealType | 'all'>('all');
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  // Camera & Scanner State
  const [cameraOn, setCameraOn] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Low Network / Offline State
  const [isOffline, setIsOffline] = useState(false);
  const [offlineAttendees, setOfflineAttendees] = useState<Record<string, CachedAttendee>>({});
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [stats, setStats] = useState<{ total: number; checkedIn: number }>({ total: 0, checkedIn: 0 });

  // Load offline attendees & queue from localStorage on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Monitor network online/offline state
    const updateOnlineStatus = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    setIsOffline(!navigator.onLine);

    // Load cached attendees
    const cachedStr = localStorage.getItem(`edc_attendees_${eventId}`);
    if (cachedStr) {
      try {
        const parsed = JSON.parse(cachedStr);
        setOfflineAttendees(parsed);
        const list = Object.values(parsed) as CachedAttendee[];
        setStats({
          total: list.length,
          checkedIn: list.filter((a) => a.checked_in).length,
        });
      } catch {}
    }

    // Load offline queue
    const queueStr = localStorage.getItem(`edc_offline_queue_${eventId}`);
    if (queueStr) {
      try {
        setOfflineQueue(JSON.parse(queueStr));
      } catch {}
    }

    // Prefetch fresh attendee roster from API for low-network readiness
    void refreshRoster();

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, [eventId]);

  async function refreshRoster() {
    try {
      const res = await fetch(`/api/events/${eventId}/checkin`);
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
          localStorage.setItem(`edc_attendees_${eventId}`, JSON.stringify(map));
        }
      }
    } catch {
      // Offline fallback: rely on already loaded local cache
    }
  }

  // Audio & Haptic feedback on scan
  function playFeedback(success: boolean) {
    if (typeof window === 'undefined') return;

    // Haptic vibration (Android/iOS supported browsers)
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        if (success) {
          navigator.vibrate([80, 40, 80]);
        } else {
          navigator.vibrate([250, 60, 250]);
        }
      }
    } catch {}

    // Web Audio chime
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        if (success) {
          osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
          osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.08); // A5
          gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.28);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.28);
        } else {
          osc.frequency.setValueAtTime(329.63, audioCtx.currentTime); // E4
          osc.frequency.setValueAtTime(220, audioCtx.currentTime + 0.12); // A3
          gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.35);
        }
      }
    } catch {}
  }

  // Sync queued offline check-ins to server
  async function syncOfflineQueue() {
    if (offlineQueue.length === 0 || syncingQueue) return;
    setSyncingQueue(true);
    let remaining = [...offlineQueue];

    for (const item of offlineQueue) {
      try {
        const endpoint =
          item.mode === 'food'
            ? `/api/events/${eventId}/food-coupons/redeem`
            : `/api/events/${eventId}/checkin`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qr_token: item.qr_token }),
        });

        if (res.ok || res.status === 409) {
          // Successfully synced or already recorded
          remaining = remaining.filter((q) => q.qr_token !== item.qr_token);
        }
      } catch {
        // Stop syncing if connection breaks again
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
            playFeedback(false);
            setResult({
              ok: false,
              message: `Already Checked In: ${cached.participant_name}`,
              detail: cached.checked_in_at
                ? `Prior time: ${new Date(cached.checked_in_at).toLocaleTimeString('en-IN')}`
                : 'Scanned previously.',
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

          playFeedback(true);
          setResult({
            ok: true,
            message: `Checked in (Offline Mode): ${cached.participant_name}`,
            detail: `Ticket: ${cached.ticket_code} · Queued for cloud sync`,
            offlineQueued: true,
          });
          return true;
        }
        return false;
      };

      try {
        // If device is completely offline, verify against local cache immediately
        if (isOffline) {
          const handled = tryOfflineVerification();
          if (!handled) {
            playFeedback(false);
            setResult({
              ok: false,
              message: 'Token not found in offline roster cache.',
              detail: 'Connect to internet to verify new registrations.',
            });
          }
          setTokenInput('');
          setBusy(false);
          return;
        }

        // Live network request with 4-second timeout to avoid gate freezes in low-network spots
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        if (activeMode === 'food') {
          const res = await fetch(`/api/events/${eventId}/food-coupons/redeem`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qr_token: token }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const data = await res.json();

          if (!res.ok) {
            playFeedback(false);
            setResult({
              ok: false,
              message: data.error ?? 'Redemption rejected.',
              detail: data.redeemed_at
                ? `Prior scan: ${new Date(data.redeemed_at).toLocaleTimeString('en-IN')}`
                : 'Coupon denied.',
              isAlreadyRedeemed: Boolean(data.is_already_redeemed),
              mealTitle: data.meal_title,
            });
          } else {
            playFeedback(true);
            setResult({
              ok: true,
              message: data.message ?? 'Food Coupon Redeemed Successfully!',
              detail: `${data.meal_title} · Attendee: ${data.participant_name}`,
              mealTitle: data.meal_title,
            });
          }
        } else {
          const res = await fetch(`/api/events/${eventId}/checkin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qr_token: token }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          const data = await res.json();

          if (!res.ok) {
            playFeedback(false);
            setResult({
              ok: false,
              message: data.error ?? 'Check-in rejected.',
              detail: data.participant_name
                ? `${data.participant_name} (${data.ticket_code})`
                : undefined,
            });
          } else {
            playFeedback(true);
            setResult({
              ok: true,
              message: `Checked in: ${data.participant_name} (${data.ticket_code})`,
              detail: data.sheets_synced
                ? 'Synced to Google Sheets.'
                : data.sheets_note || 'Recorded in portal.',
            });
            setStats((prev) => ({ ...prev, checkedIn: prev.checkedIn + 1 }));
          }
        }
        setTokenInput('');
      } catch {
        // Network timeout or drop: fallback to offline verification!
        const handled = tryOfflineVerification();
        if (!handled) {
          playFeedback(false);
          setResult({
            ok: false,
            message: 'Weak campus network and token not in offline cache.',
            detail: 'Please retry or type the Ticket Code manually.',
          });
        }
        setTokenInput('');
      } finally {
        setBusy(false);
      }
    },
    [eventId, isOffline, mode, offlineAttendees, offlineQueue]
  );

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void processToken(tokenInput);
  }

  // Scan frame with universal jsQR
  const scanVideoFrame = useCallback(() => {
    if (busy) return;
    const video = videoRef.current;
    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) return;

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Use video dimensions
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });

    if (code && code.data) {
      void processToken(code.data);
    }
  }, [busy, processToken]);

  // Camera toggle handler
  async function toggleCamera() {
    if (cameraOn) {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraOn(false);
      setTorchOn(false);
      setHasTorch(false);
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // Check if torch capability exists on this phone
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities = (videoTrack as any).getCapabilities?.() || {};
        if (capabilities.torch) {
          setHasTorch(true);
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraOn(true);
      // Run universal jsQR scan every 220ms
      scanIntervalRef.current = setInterval(scanVideoFrame, 220);
    } catch {
      setResult({
        ok: false,
        message: 'Camera permission denied or camera in use by another app.',
        detail: 'You can still use the "Upload / Snap Photo" button below.',
      });
    }
  }

  // Toggle phone torch / flashlight
  async function toggleTorch() {
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    if (!videoTrack) return;
    try {
      const nextState = !torchOn;
      await (videoTrack as any).applyConstraints({
        advanced: [{ torch: nextState }],
      });
      setTorchOn(nextState);
    } catch {}
  }

  // Handle direct photo capture/upload fallback
  function handlePhotoCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setBusy(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setBusy(false);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded && decoded.data) {
          void processToken(decoded.data);
        } else {
          playFeedback(false);
          setResult({
            ok: false,
            message: 'No readable QR code found in photo.',
            detail: 'Please take a clearer, well-lit photo of the ticket QR.',
          });
          setBusy(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  // Cleanup camera stream and scan loops on unmount
  useEffect(() => {
    return () => {
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 px-1">
      {/* Network & Offline Status Banner */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          {isOffline ? (
            <WifiOff className="h-4 w-4 text-amber-500 shrink-0" />
          ) : (
            <Wifi className="h-4 w-4 text-emerald-500 shrink-0" />
          )}
          <span className="font-semibold text-[var(--color-2-mood)]">
            {isOffline ? 'Low Network Mode' : 'Online Gate Scanner'}
          </span>
          <span className="text-[var(--text-muted)] text-[11px]">
            ({stats.checkedIn}/{stats.total} checked in)
          </span>
        </div>

        {offlineQueue.length > 0 && (
          <button
            type="button"
            onClick={() => void syncOfflineQueue()}
            disabled={syncingQueue || isOffline}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-all"
          >
            <RefreshCw className={`h-3 w-3 ${syncingQueue ? 'animate-spin' : ''}`} />
            <span>Sync {offlineQueue.length} Pending</span>
          </button>
        )}
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setMode('admission');
            setResult(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-bold transition-all min-h-[46px] ${
            mode === 'admission'
              ? 'bg-[#C01E30] text-white shadow-md'
              : 'text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>Gate Admission Pass</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('food');
            setResult(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-xs sm:text-sm font-bold transition-all min-h-[46px] ${
            mode === 'food'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
          }`}
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Food Coupon Counter</span>
        </button>
      </div>

      {/* Food Meal Filter Pills (When in Food mode) */}
      {mode === 'food' && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-2.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1">
            Active Session:
          </span>
          {(['all', 'breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((m) => {
            const isSel = selectedMeal === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMeal(m)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase tracking-wider transition-all min-h-[36px] ${
                  isSel
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] border border-transparent'
                }`}
              >
                {m === 'all' ? 'All Meals' : m.replace('_', ' ')}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Scanner Card */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
              {mode === 'food' ? 'Food Coupon QR Token' : 'Gate Admission QR or Ticket Code'}
            </label>
            <div className="relative">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={
                  mode === 'food'
                    ? 'Scan coupon QR or paste EDC-COUPON:…'
                    : 'Scan QR or type Ticket (e.g. EDC-AITR-…)'
                }
                autoFocus
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-3.5 pr-10 text-base sm:text-sm text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none focus:ring-1 focus:ring-[#C01E30]"
              />
              <QrCode className="absolute right-3.5 top-3.5 h-5 w-5 text-[var(--text-muted)] pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              disabled={busy || !tokenInput.trim()}
              className={`w-full sm:flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-3.5 text-xs sm:text-sm font-bold text-white transition-all disabled:opacity-50 min-h-[46px] ${
                mode === 'food'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#C01E30] hover:bg-[#a01828]'
              }`}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'food' ? (
                <UtensilsCrossed className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>{busy ? 'Verifying…' : mode === 'food' ? 'Redeem Meal Coupon' : 'Verify & Check In'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleCamera()}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] px-4 py-3 text-xs sm:text-sm font-semibold transition-all min-h-[46px] ${
                cameraOn
                  ? 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                  : 'bg-[var(--surface-subtle)] text-[var(--color-2-mood)] hover:bg-[var(--surface)]'
              }`}
            >
              <Camera className="h-4 w-4" />
              <span>{cameraOn ? 'Stop Camera' : 'Live Camera Scan'}</span>
            </button>
          </div>

          {/* Quick Fallback: Snap Photo or Select from Gallery */}
          <div className="pt-1 flex items-center justify-between border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
            <span>Camera permission issue?</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 font-semibold text-[#C01E30] hover:underline"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Snap / Upload QR Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoCapture}
              className="hidden"
            />
          </div>
        </form>
      </div>

      {/* Live Camera Viewfinder with jsQR Overlay & Torch Control */}
      {cameraOn && (
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-black p-2 sm:p-3">
          <div className="relative w-full aspect-square sm:aspect-video rounded-xl overflow-hidden bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              className="w-full h-full object-cover rounded-xl"
            />
            {/* Viewfinder Target Rect */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="h-48 w-48 sm:h-56 sm:w-56 rounded-2xl border-2 border-emerald-500/80 animate-pulse bg-emerald-500/10 flex flex-col items-center justify-between p-2">
                <span className="text-[10px] uppercase font-bold text-emerald-400 bg-black/60 px-2 py-0.5 rounded-full">
                  Align QR Inside
                </span>
                <span className="text-[9px] text-emerald-300 bg-black/60 px-1.5 py-0.5 rounded-full">
                  Auto-Detecting…
                </span>
              </div>
            </div>

            {/* Flashlight / Torch Toggle for low-light halls */}
            {hasTorch && (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                className="absolute top-3 right-3 rounded-full bg-black/70 p-2.5 text-white hover:bg-black/90 transition-all border border-white/20"
                title={torchOn ? 'Turn Flashlight Off' : 'Turn Flashlight On'}
              >
                {torchOn ? (
                  <FlashlightOff className="h-4 w-4 text-amber-400" />
                ) : (
                  <Flashlight className="h-4 w-4 text-white" />
                )}
              </button>
            )}
          </div>
          <div className="mt-2 text-center text-[11px] text-gray-400">
            Powered by high-speed in-browser QR decoder · Works on all phones
          </div>
        </div>
      )}

      {/* Result Card */}
      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border p-4 sm:p-5 transition-all ${
            result.ok
              ? 'border-emerald-500/30 bg-emerald-500/10'
              : result.isAlreadyRedeemed
              ? 'border-rose-500/40 bg-rose-500/15'
              : 'border-amber-500/30 bg-amber-500/10'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.ok ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : result.isAlreadyRedeemed ? (
              <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}

            <div className="space-y-1 flex-1">
              <h4
                className={`text-sm font-bold ${
                  result.ok
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : result.isAlreadyRedeemed
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {result.message}
              </h4>

              {result.detail && (
                <p className="text-xs text-[var(--color-2-mood)] font-medium">
                  {result.detail}
                </p>
              )}

              {result.offlineQueued && (
                <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Will automatically upload to server when internet resumes.</span>
                </div>
              )}

              {result.isAlreadyRedeemed && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  <XCircle className="h-3.5 w-3.5" />
                  <span>STRICT POLICY: Repeat meal denied to prevent double-claiming.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
