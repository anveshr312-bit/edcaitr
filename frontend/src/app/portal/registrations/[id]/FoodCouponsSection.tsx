'use client';

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Clock,
  Maximize2,
  Scissors,
  ShieldAlert,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import TearTicket from '../../../../components/ui/TearTicket';
import StyledQrCode from '../../../../components/ui/StyledQrCode';
import { createClient } from '../../../../lib/supabase/client';
import {
  type FoodCoupon,
  MEAL_THEMES,
} from '../../../../lib/events/foodCoupons';

interface Props {
  initialCoupons: FoodCoupon[];
  registrationId: string;
}

export default function FoodCouponsSection({ initialCoupons, registrationId }: Props) {
  const [coupons, setCoupons] = useState<FoodCoupon[]>(initialCoupons);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [zoomedCouponId, setZoomedCouponId] = useState<string | null>(null);

  const hasUnredeemed = useMemo(
    () => coupons.some((c) => c.status !== 'redeemed'),
    [coupons]
  );

  // Generate high-contrast QR Data URLs with clean quiet zone for fast mobile scanning
  useEffect(() => {
    let active = true;
    async function makeQrs() {
      const qrs: Record<string, string> = {};
      for (const c of coupons) {
        try {
          const url = await QRCode.toDataURL(c.qr_token, {
            width: 300,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: { dark: '#000000', light: '#ffffff' },
          });
          qrs[c.id] = url;
        } catch {}
      }
      if (active) setQrImages(qrs);
    }
    void makeQrs();
    return () => {
      active = false;
    };
  }, [coupons]);

  // Live Realtime + 2s polling so food coupon auto-tears right after coordinator scans it
  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function syncCoupons() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(`/api/registrations/${registrationId}/food-coupons?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active && Array.isArray(data.coupons)) {
          setCoupons(data.coupons);
          // Close zoomed QR modal automatically as soon as the zoomed coupon is redeemed!
          setZoomedCouponId((currentZoomId) => {
            if (!currentZoomId) return null;
            const match = data.coupons.find((c: FoodCoupon) => c.id === currentZoomId);
            return match?.status === 'redeemed' ? null : currentZoomId;
          });
        }
      } catch {}
    }

    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncCoupons();
      }
    };
    window.addEventListener('focus', handleVisible);
    document.addEventListener('visibilitychange', handleVisible);

    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    if (supabase && hasUnredeemed) {
      channel = supabase
        .channel(`food-coupons-${registrationId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'food_coupons',
            filter: `registration_id=eq.${registrationId}`,
          },
          () => {
            void syncCoupons();
          }
        )
        .subscribe();
    }

    const interval = hasUnredeemed ? setInterval(syncCoupons, 2000) : null;

    return () => {
      active = false;
      if (interval) clearInterval(interval);
      window.removeEventListener('focus', handleVisible);
      document.removeEventListener('visibilitychange', handleVisible);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [registrationId, hasUnredeemed]);

  if (!coupons || coupons.length === 0) {
    return null;
  }

  const redeemedCount = coupons.filter((c) => c.status === 'redeemed').length;
  const zoomedCoupon = zoomedCouponId ? coupons.find((c) => c.id === zoomedCouponId) : null;

  return (
    <div className="mt-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <UtensilsCrossed className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Meal passes ({coupons.length})</span>
          </p>
          <h2 className="mt-1 font-display text-lg sm:text-xl font-semibold tracking-tight text-[var(--color-2-mood)]">
            Meal Entitlements &amp; Food Passes
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Present the meal QR at the catering desk. The stub tears automatically when scanned.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] tabular-nums">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>{hasUnredeemed ? 'Live sync' : 'All redeemed'}</span>
          <span className="rounded-md border border-[var(--border-hairline)] px-2 py-0.5 text-[11px]">
            {redeemedCount} / {coupons.length}
          </span>
        </div>
      </div>

      {/* Single-Column Stack (Matches 560px Container Cleanly on Mobile & Desktop) */}
      <div className="mt-5 grid grid-cols-1 gap-5">
        {coupons.map((coupon) => {
          const theme = MEAL_THEMES[coupon.meal_type] || MEAL_THEMES.lunch;
          const isRedeemed = coupon.status === 'redeemed';
          const qrSrc = qrImages[coupon.id];

          return (
            <div
              key={coupon.id}
              className="flex flex-col items-center justify-center rounded-xl p-3 sm:p-4 border transition-colors"
              style={{
                borderColor: isRedeemed ? 'var(--border-hairline)' : theme.badgeBorder,
              }}
            >
              {/* Header Meta Row */}
              <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 px-1">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.brandColor,
                    border: `1px solid ${theme.badgeBorder}`,
                  }}
                >
                  <span>{theme.icon}</span>
                  <span>{coupon.meal_title}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                    isRedeemed
                      ? 'text-rose-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isRedeemed ? (
                    <>
                      <ShieldAlert className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                      <span>Redeemed · Torn</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                      <span>Valid · Ready</span>
                    </>
                  )}
                </span>
              </div>

              {/* Explicit w-full max-w-[410px] prevents 0px flex collapse around position:absolute TearTicket stage */}
              <div className="w-full max-w-[410px] mx-auto select-none py-1">
                <TearTicket
                  width={410}
                  height={200}
                  stubSize={106}
                  radius={14}
                  holes={10}
                  holeSize={7}
                  notch={5}
                  roughness={0.4}
                  background={theme.darkBg}
                  stubBackground={theme.darkBg}
                  color={theme.lightText}
                  border={true}
                  borderColor={`${theme.brandColor}80`}
                  borderWidth={1.5}
                  disabled={true} /* Participants cannot manually tear! */
                  torn={isRedeemed} /* Automatically animates tear on scan! */
                  stub={
                    <div
                      className="flex h-full w-full flex-col items-center justify-between p-2.5 text-center border-l border-dashed"
                      style={{ borderColor: `${theme.brandColor}55` }}
                    >
                      <div className="text-[11px] font-medium text-[#C2C7D1]">
                        Meal stub
                      </div>
                      <div
                        className="my-auto flex flex-col items-center justify-center rounded-lg px-2.5 py-2"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
                      >
                        <UtensilsCrossed className="h-4 w-4" style={{ color: theme.brandColor }} strokeWidth={1.5} />
                        <span
                          className="mt-1.5 text-[11px] font-semibold capitalize"
                          style={{ color: theme.brandColor }}
                        >
                          {coupon.meal_type.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold leading-tight text-[#C2C7D1]">
                        {isRedeemed ? (
                          <span className="font-bold text-rose-400">USED</span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Scissors className="h-3 w-3 shrink-0" />
                            <span>Scan to Tear</span>
                          </span>
                        )}
                      </div>
                    </div>
                  }
                >
                  {/* Coupon Body */}
                  <div className="flex h-full w-full items-center justify-between gap-3 p-3.5 sm:p-4">
                    {/* Left details */}
                    <div className="flex flex-col justify-between h-full text-left py-0.5 min-w-0 flex-1">
                      <div>
                        <div
                          className="text-[11px] font-bold"
                          style={{ color: theme.brandColor }}
                        >
                          EDC AITR Catering Pass
                        </div>
                        <h4
                          className="mt-1 text-sm sm:text-base font-bold leading-tight truncate"
                          style={{ color: theme.lightText }}
                        >
                          {coupon.meal_title}
                        </h4>
                        <div className="mt-0.5 text-[11px] text-[#A0A6B2] line-clamp-1">
                          {coupon.event_title}
                        </div>
                      </div>

                      <div className="mt-2">
                        <div className="text-[10px] font-medium text-[#A0A6B2]">
                          Attendee
                        </div>
                        <div
                          className="text-xs font-semibold truncate"
                          style={{ color: theme.lightText }}
                        >
                          {coupon.participant_name}
                        </div>
                        <div className="text-[10px] font-medium text-[#A0A6B2] mt-0.5 truncate tabular-nums">
                          {coupon.coupon_code}
                        </div>
                      </div>
                    </div>

                    {/* Right: Large High-Contrast QR Code for Instant Camera Scanning */}
                    <button
                      type="button"
                      disabled={isRedeemed || !qrSrc}
                      onClick={() => !isRedeemed && setZoomedCouponId(coupon.id)}
                      className="group relative flex flex-col items-center justify-center rounded-xl bg-white p-2 shadow-sm shrink-0 focus:outline-none disabled:cursor-default"
                      title={isRedeemed ? 'Coupon already redeemed' : 'Tap to enlarge QR'}
                    >
                      {coupon.qr_token ? (
                        <StyledQrCode
                          data={coupon.qr_token}
                          size={96}
                          downloadName={`coupon-${coupon.coupon_code}`}
                        />
                      ) : qrSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrSrc}
                          alt="Food Coupon QR"
                          className="h-24 w-24 sm:h-[104px] sm:w-[104px] object-contain rounded"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <div className="h-24 w-24 sm:h-[104px] sm:w-[104px] animate-pulse bg-gray-200 rounded" />
                      )}
                      <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold text-black">
                        <span>{isRedeemed ? 'Redeemed' : 'Counter Scan'}</span>
                        {!isRedeemed && <Maximize2 className="h-2.5 w-2.5 text-neutral-500" />}
                      </span>
                    </button>
                  </div>
                </TearTicket>
              </div>

              {/* Status info beneath card */}
              <div className="mt-3 text-center text-xs text-[var(--text-muted)]">
                {isRedeemed ? (
                  <span className="text-rose-500 font-medium">
                    Redeemed on{' '}
                    {coupon.redeemed_at
                      ? new Date(coupon.redeemed_at).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'counter scan'}{' '}
                    · Repeat scan blocked
                  </span>
                ) : (
                  <span>
                    Show this QR (or tap QR to zoom) at counter · Anti-duplicate lock active
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tap-to-Zoom Full-Brightness QR Modal */}
      {zoomedCoupon && qrImages[zoomedCoupon.id] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setZoomedCouponId(null)}
        >
          <div
            className="relative w-full max-w-xs rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedCouponId(null)}
              className="absolute right-3 top-3 rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              aria-label="Close QR zoom"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs font-bold text-emerald-700">
              {zoomedCoupon.meal_title}
            </p>
            <p className="mt-0.5 text-xs font-medium text-neutral-600 truncate">
              {zoomedCoupon.participant_name}
            </p>
            <div className="mt-4 flex justify-center rounded-xl border border-neutral-200 bg-white p-3">
              {zoomedCoupon.qr_token ? (
                <StyledQrCode
                  data={zoomedCoupon.qr_token}
                  size={220}
                  downloadName={`coupon-${zoomedCoupon.coupon_code}`}
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrImages[zoomedCoupon.id]}
                  alt="Enlarged Food Coupon QR"
                  className="h-56 w-56 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              )}
            </div>
            <p className="mt-3 text-xs font-bold text-neutral-800 tabular-nums">
              {zoomedCoupon.coupon_code}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Will close &amp; tear automatically once scanned.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
