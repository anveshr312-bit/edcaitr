'use client';

import { useEffect, useRef, useState, type FormEvent, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  SwitchCamera,
  Ticket,
  UtensilsCrossed,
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
  venue: string | null;
}

interface ScanResult {
  ok: boolean;
  message: string;
  detail?: string;
  isAlreadyRedeemed?: boolean;
  mealTitle?: string;
  offlineQueued?: boolean;
  resolvedEvent?: ScannerEventOption | null;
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
}: {
  eventId: string;
  activeEvents?: ScannerEventOption[];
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
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const start = resolvedEvent?.starts_at ? new Date(resolvedEvent.starts_at).getTime() : NaN;
    if (!Number.isNaN(start)) {
      const diffDays = Math.floor((Date.now() - start) / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, Math.min(5, diffDays));
    }
    return 1;
  });
  const [tokenInput, setTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  // Camera & Scanner State
  const [cameraOn, setCameraOn] = useState(false);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<{ token: string; timestamp: number } | null>(null);
  const scanTickRef = useRef(0);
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
          if (activeMode === 'food') {
            playFeedback(false);
            setResult({
              ok: false,
              message: 'Device is offline.',
              detail: 'Connect to internet to verify & tear meal coupons.',
            });
          } else {
            const handled = tryOfflineVerification();
            if (!handled) {
              playFeedback(false);
              setResult({
                ok: false,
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
            playFeedback(false);
            setResult({
              ok: false,
              message: data.error ?? 'Verification rejected.',
              detail: data.participant_name
                ? `${data.participant_name}${data.ticket_code ? ` (${data.ticket_code})` : ''}`
                : undefined,
              isAlreadyRedeemed: Boolean(data.is_already_redeemed),
              mealTitle: data.meal_title,
              resolvedEvent: evMeta,
            });
          } else {
            playFeedback(true);
            setResult({
              ok: true,
              message:
                activeMode === 'food'
                  ? data.message ?? 'Food Coupon Redeemed Successfully!'
                  : `Checked in for Day ${selectedDay}: ${data.participant_name} (${data.ticket_code})`,
              detail:
                activeMode === 'food'
                  ? `${data.meal_title} · ${data.participant_name}`
                  : data.sheets_synced
                    ? 'Synced to Google Sheets.'
                    : evMeta?.title || 'Recorded in portal.',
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
            body: JSON.stringify({ qr_token: token, day_number: selectedDay }),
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
              message: `Checked in for Day ${selectedDay}: ${data.participant_name} (${data.ticket_code})`,
              detail: data.sheets_synced
                ? 'Synced to Google Sheets.'
                : data.sheets_note || 'Recorded in portal.',
            });
            setStats((prev) => ({ ...prev, checkedIn: prev.checkedIn + 1 }));
          }
        }
        setTokenInput('');
      } catch {
        if (activeMode === 'food') {
          playFeedback(false);
          setResult({
            ok: false,
            message: 'Network timeout verifying meal coupon.',
            detail: 'Live connection is required to verify and tear meal coupons without duplicates.',
          });
        } else {
          // Network timeout or drop: fallback to offline admission verification!
          const handled = tryOfflineVerification();
          if (!handled) {
            playFeedback(false);
            setResult({
              ok: false,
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
    [eventId, isOffline, mode, offlineAttendees, offlineQueue, selectedDay, selectedMeal]
  );

  const processTokenRef = useRef(processToken);
  processTokenRef.current = processToken;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void processToken(tokenInput);
  }

  // Scan frame with universal jsQR (high-res center reticle crop + full-frame fallback)
  const scanVideoFrame = useCallback(() => {
    if (busyRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < video.HAVE_CURRENT_DATA) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    scanTickRef.current += 1;

    // 1. Native-resolution center reticle crop (72% of shorter edge) for crisp dense QR decoding
    const cropSize = Math.floor(Math.min(vw, vh) * 0.72);
    const sx = Math.floor((vw - cropSize) / 2);
    const sy = Math.floor((vh - cropSize) / 2);
    if (cropSize > 120) {
      canvas.width = cropSize;
      canvas.height = cropSize;
      ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, cropSize, cropSize);
      const roiData = ctx.getImageData(0, 0, cropSize, cropSize);
      const roiCode = jsQR(roiData.data, roiData.width, roiData.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (roiCode && roiCode.data) {
        void processTokenRef.current(roiCode.data);
        return;
      }
    }

    // 2. Full-frame fallback on alternate frames for off-center / close-up QRs
    if (scanTickRef.current % 2 === 0) {
      const scale = vw > 900 ? 900 / vw : 1;
      const fw = Math.floor(vw * scale);
      const fh = Math.floor(vh * scale);
      canvas.width = fw;
      canvas.height = fh;
      ctx.drawImage(video, 0, 0, fw, fh);
      const fullData = ctx.getImageData(0, 0, fw, fh);
      const fullCode = jsQR(fullData.data, fullData.width, fullData.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (fullCode && fullCode.data) {
        void processTokenRef.current(fullCode.data);
      }
    }
  }, []);

  // Helper to query media stream across fallback constraints
  async function acquireCameraStream(facing: 'environment' | 'user'): Promise<MediaStream> {
    const attempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      },
      {
        video: { facingMode: facing },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let lastError: any = null;
    for (const c of attempts) {
      try {
        const s = await navigator.mediaDevices.getUserMedia(c);
        if (s) return s;
      } catch (err: any) {
        lastError = err;
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          throw err;
        }
      }
    }
    throw lastError || new Error('No camera stream available');
  }

  // Start Camera with explicit permissions & constraints
  const startCamera = useCallback(
    async (facing: 'environment' | 'user' = 'environment') => {
      setIsRequestingCamera(true);
      setCameraError(null);

      // Clean up any existing stream & scan loops
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is not supported in this browser. Please use Chrome/Safari or photo upload.');
        setCameraOn(false);
        setIsRequestingCamera(false);
        return;
      }

      try {
        const stream = await acquireCameraStream(facing);
        streamRef.current = stream;

        // Check torch capabilities
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          const capabilities = (videoTrack as any).getCapabilities?.() || {};
          setHasTorch(Boolean(capabilities.torch));
        }

        // Attach stream to video element and guarantee active playback before showing
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.playsInline = true;
          video.muted = true;
          video.setAttribute('playsinline', 'true');
          video.setAttribute('webkit-playsinline', 'true');

          try {
            await video.play();
          } catch (playErr) {
            console.warn('Video play deferred, waiting for user activation or stream render', playErr);
          }
        }

        setCameraOn(true);
        setFacingMode(facing);
        setCameraError(null);

        // Run high-speed scanner frame processing every 120ms
        scanIntervalRef.current = setInterval(scanVideoFrame, 120);
      } catch (err: any) {
        console.warn('Camera permission or device error:', err);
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
    },
    [scanVideoFrame]
  );

  // Stop camera
  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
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
    await startCamera(nextMode);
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

    busyRef.current = true;
    setBusy(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = img.width > 1200 ? 1200 / img.width : 1;
        canvas.width = Math.floor(img.width * scale);
        canvas.height = Math.floor(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          busyRef.current = false;
          setBusy(false);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded && decoded.data) {
          void processToken(decoded.data);
        } else {
          playFeedback(false);
          setResult({
            ok: false,
            message: 'No readable QR code found in photo.',
            detail: 'Please take a clearer, well-lit photo of the ticket QR.',
          });
          busyRef.current = false;
          setBusy(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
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

  return (
    <div className="mx-auto w-full max-w-xl space-y-3 px-0.5">
      {/* 0. TOP EVENT TOGGLE SWITCHER & AUTO-DETECT STATUS */}
      <div className="rounded-[20px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-3 shadow-[0_10px_28px_-16px_rgba(32,32,32,0.12)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#777570] dark:text-[#A39E96]">
              {activeEventId === 'auto' ? 'Smart Mode · Auto-Detect Active' : 'Locked Event Gate'}
            </div>
            <div className="font-display text-sm font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
              {activeEventId === 'auto'
                ? resolvedEvent
                  ? `Detected: ${resolvedEvent.title}`
                  : 'Any Event QR Pass'
                : eventOptions.find((e) => e.id === activeEventId)?.title || resolvedEvent?.title || 'Selected Event'}
            </div>
          </div>

          <select
            aria-label="Toggle scanner event"
            value={activeEventId}
            onChange={(e) => handleSwitchEvent(e.target.value)}
            className="rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] max-w-[165px] truncate focus:border-[#C51E2E] focus:outline-none cursor-pointer"
          >
            <option value="auto">Auto-Detect (Any)</option>
            {eventOptions.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        {/* Scrollable Event Toggle Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => handleSwitchEvent('auto')}
            className={`m-0 border-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeEventId === 'auto'
                ? 'bg-[#C51E2E] text-white'
                : 'bg-[#EAE7E0] dark:bg-[#2A2825] text-[#4C4943] dark:text-[#D5D1C9] hover:text-[#202020]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Auto-Detect</span>
          </button>

          {eventOptions.map((ev) => {
            const isSel = activeEventId === ev.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => handleSwitchEvent(ev.id)}
                className={`m-0 border-0 rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isSel
                    ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                    : 'bg-[#F4F3EF] dark:bg-[#171614] text-[#777570] dark:text-[#A39E96] hover:text-[#202020]'
                }`}
              >
                {ev.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. TOP STATUS & QUICK MODE BAR */}
      <div className="flex items-center justify-between gap-2 rounded-[18px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-2 shadow-xs">
        {/* Mode Selector Tabs */}
        <div className="inline-flex rounded-xl bg-[var(--surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('admission');
              setResult(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
              mode === 'admission'
                ? 'bg-[#C01E30] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
              mode === 'food'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--color-2-mood)]'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            <span>Meals</span>
          </button>
        </div>

        {/* Checked In Count & Network Status */}
        <div className="flex items-center gap-2 pr-1 text-xs">
          <div className="flex items-center gap-1 text-[var(--color-2-mood)] font-bold">
            <span className="text-[11px] text-[var(--text-muted)] font-normal">Checked in:</span>
            <span>{stats.checkedIn}/{stats.total}</span>
          </div>

          <div
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isOffline
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
            }`}
            title={isOffline ? 'Weak network - caching locally' : 'Live server connected'}
          >
            {isOffline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
            <span className="hidden sm:inline">{isOffline ? 'Offline' : 'Online'}</span>
          </div>
        </div>
      </div>

      {/* 2. THE CAMERA SCANNER VIEWFINDER - FIRST THING THE VOLUNTEER SEES */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--border-hairline)] bg-black shadow-lg">
        {/* Video Screen container */}
        <div className="relative w-full aspect-[4/3] sm:aspect-video overflow-hidden bg-neutral-950 flex items-center justify-center">
          {/* Video element with native playsInline, muted and onPlaying events */}
          <video
            ref={(el) => {
              videoRef.current = el;
              if (el && streamRef.current && el.srcObject !== streamRef.current) {
                el.srcObject = streamRef.current;
                el.play().catch(() => {});
              }
            }}
            muted
            playsInline
            autoPlay
            onPlaying={() => setCameraOn(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              cameraOn ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'
            }`}
          />

          {/* Active Viewfinder Reticle Overlay */}
          {cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4">
              {/* Target Scan Reticle */}
              <div className="relative h-48 w-48 sm:h-56 sm:w-56 rounded-2xl border-2 border-emerald-400/70 shadow-[0_0_24px_rgba(16,185,129,0.25)] flex flex-col items-center justify-between p-2">
                {/* Corner Accents */}
                <span className="absolute -top-1 -left-1 h-4 w-4 border-t-4 border-l-4 border-emerald-400 rounded-tl-md" />
                <span className="absolute -top-1 -right-1 h-4 w-4 border-t-4 border-r-4 border-emerald-400 rounded-tr-md" />
                <span className="absolute -bottom-1 -left-1 h-4 w-4 border-b-4 border-l-4 border-emerald-400 rounded-bl-md" />
                <span className="absolute -bottom-1 -right-1 h-4 w-4 border-b-4 border-r-4 border-emerald-400 rounded-br-md" />

                {/* Laser animation bar */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse my-auto" />

                <span className="text-[11px] font-semibold text-emerald-300 bg-black/70 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  Align QR Inside Box
                </span>
              </div>
            </div>
          )}

          {/* Camera Controls Overlay (Top Buttons) */}
          {cameraOn && (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-2 z-10">
              {hasTorch && (
                <button
                  type="button"
                  onClick={() => void toggleTorch()}
                  className={`rounded-full p-2.5 backdrop-blur-md transition-all ${
                    torchOn
                      ? 'bg-amber-500 text-black shadow-md'
                      : 'bg-black/60 text-white hover:bg-black/80 border border-white/20'
                  }`}
                  title={torchOn ? 'Turn Off Flashlight' : 'Turn On Flashlight'}
                >
                  {torchOn ? <FlashlightOff className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => void switchFacingMode()}
                className="rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80 backdrop-blur-md transition-all border border-white/20"
                title="Flip to front/back camera"
              >
                <SwitchCamera className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void toggleCamera()}
                className="rounded-full bg-rose-600/90 p-2.5 text-white hover:bg-rose-700 backdrop-blur-md transition-all shadow-md"
                title="Stop Camera"
              >
                <CameraOff className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Placeholder / Permission Request Screen when camera is not running */}
          {!cameraOn && (
            <div className="relative z-10 flex flex-col items-center justify-center p-6 text-center max-w-sm">
              <div className="h-16 w-16 rounded-2xl bg-white/10 flex items-center justify-center mb-3 border border-white/10 text-white">
                {isRequestingCamera ? (
                  <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                ) : (
                  <Camera className="h-8 w-8 text-emerald-400" />
                )}
              </div>

              <h3 className="text-base font-bold text-white mb-1">
                {isRequestingCamera ? 'Accessing Camera…' : 'Camera Scanner Ready'}
              </h3>

              <p className="text-xs text-gray-300 mb-4 leading-relaxed">
                {cameraError ? (
                  <span className="text-rose-300 font-medium">{cameraError}</span>
                ) : (
                  'Point your phone camera at an attendee’s ticket QR code to check them in instantly.'
                )}
              </p>

              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                disabled={isRequestingCamera}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-lg hover:bg-emerald-500 active:scale-95 transition-all min-h-[46px]"
              >
                {isRequestingCamera ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                <span>{cameraError ? 'Allow Camera Permission & Retry' : 'Tap to Start Camera'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Viewfinder Bottom Bar: Quick Snap Photo Fallback */}
        <div className="flex items-center justify-between px-3 py-2 bg-neutral-900 border-t border-neutral-800 text-[11px] text-gray-400">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>High-Speed jsQR Scanner</span>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Snap / Upload Photo</span>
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
      </div>

      {/* 3. INSTANT SCAN FEEDBACK BANNER (Appears immediately below camera) */}
      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`relative rounded-2xl border p-4 transition-all shadow-md animate-in fade-in duration-200 ${
            result.ok
              ? 'border-emerald-500/40 bg-emerald-500/15'
              : result.isAlreadyRedeemed
              ? 'border-rose-500/40 bg-rose-500/15'
              : 'border-amber-500/40 bg-amber-500/15'
          }`}
        >
          <button
            type="button"
            onClick={() => setResult(null)}
            className="absolute top-2.5 right-2.5 rounded-full p-1 text-[var(--text-muted)] hover:text-[var(--color-2-mood)] transition-colors"
            title="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-start gap-3 pr-6">
            {result.ok ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : result.isAlreadyRedeemed ? (
              <ShieldAlert className="h-6 w-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}

            <div className="space-y-1">
              <h4
                className={`text-sm sm:text-base font-bold ${
                  result.ok
                    ? 'text-emerald-800 dark:text-emerald-200'
                    : result.isAlreadyRedeemed
                    ? 'text-rose-800 dark:text-rose-200'
                    : 'text-amber-800 dark:text-amber-200'
                }`}
              >
                {result.message}
              </h4>

              {result.detail && (
                <p className="text-xs text-[var(--color-2-mood)] font-medium">
                  {result.detail}
                </p>
              )}

              {result.resolvedEvent && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-[12px] bg-[#FCFBF8]/85 dark:bg-[#1E1D1B]/85 px-2.5 py-1.5 text-[11px] border border-black/[0.06] dark:border-white/[0.08]">
                  <span className="font-semibold text-[#202020] dark:text-[#F4F3EF]">
                    {result.resolvedEvent.title}
                  </span>
                  {result.resolvedEvent.venue && (
                    <span className="inline-flex items-center gap-1 text-[#777570]">
                      <MapPin className="h-3 w-3" />
                      {result.resolvedEvent.venue}
                    </span>
                  )}
                  {activeEventId === 'auto' && (
                    <button
                      type="button"
                      onClick={() => handleSwitchEvent(result.resolvedEvent!.id)}
                      className="m-0 border-0 ml-auto rounded-full bg-[#242424] px-2.5 py-0.5 text-[10px] font-medium text-white cursor-pointer"
                    >
                      Lock Gate to Event
                    </button>
                  )}
                </div>
              )}

              {result.offlineQueued && (
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Clock className="h-3 w-3" />
                  <span>Will sync to cloud automatically when network resumes.</span>
                </div>
              )}

              {result.isAlreadyRedeemed && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                  <XCircle className="h-3 w-3" />
                  <span>
                    {result.mealTitle
                      ? `REPEAT SCAN DENIED: ${result.mealTitle} already redeemed.`
                      : 'REPEAT SCAN DENIED: Already marked as attended.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3b. EVENT DAY SELECTOR */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-2">
        <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1 uppercase">
          Event Day:
        </span>
        {[1, 2, 3, 4, 5].map((day) => {
          const isSel = selectedDay === day;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all min-h-[34px] ${
                isSel
                  ? 'bg-[#C51E2E]/15 text-[#C51E2E] border border-[#C51E2E]/40'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] border border-transparent'
              }`}
            >
              Day {day}
            </button>
          );
        })}
      </div>

      {/* 4. MEAL SESSION FILTER PILLS (When in Food mode) */}
      {mode === 'food' && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-2">
          <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1 uppercase">
            Active Meal:
          </span>
          {(['all', 'breakfast', 'lunch', 'high_tea', 'dinner'] as const).map((m) => {
            const isSel = selectedMeal === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMeal(m)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-all min-h-[34px] ${
                  isSel
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] border border-transparent'
                }`}
              >
                {m === 'all' ? 'All' : m.replace('_', ' ')}
              </button>
            );
          })}
        </div>
      )}

      {/* 5. MANUAL TOKEN INPUT & BACKUP CHECK-IN FORM */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-xs">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Manual Ticket Code Input
            </label>
            <span className="text-[10px] text-[var(--text-muted)]">
              (Use if attendee phone screen is cracked)
            </span>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={
                  mode === 'food'
                    ? 'Paste coupon token…'
                    : 'Type Ticket Code (e.g. EDC-AITR-…)'
                }
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 pr-9 text-xs sm:text-sm text-[var(--color-2-mood)] placeholder:text-[var(--text-muted)] focus:border-[#C01E30] focus:outline-none focus:ring-1 focus:ring-[#C01E30]"
              />
              <QrCode className="absolute right-3 top-3 h-4 w-4 text-[var(--text-muted)] pointer-events-none" />
            </div>

            <button
              type="submit"
              disabled={busy || !tokenInput.trim()}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition-all disabled:opacity-50 min-h-[42px] ${
                mode === 'food'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#C01E30] hover:bg-[#a01828]'
              }`}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Verify</span>
            </button>
          </div>
        </form>

        {/* Sync Offline Queue Button if items exist */}
        {offlineQueue.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
            <span className="text-amber-600 dark:text-amber-400 font-medium">
              {offlineQueue.length} check-in(s) stored locally
            </span>
            <button
              type="button"
              onClick={() => void syncOfflineQueue()}
              disabled={syncingQueue || isOffline}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1 font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
              <span>{syncingQueue ? 'Syncing…' : 'Sync to Cloud Now'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
