import { createAdminClient } from '@/lib/auth/authorization';
import {
  type FoodCoupon,
  type MealType,
  MEAL_THEMES,
  parseEventFoodConfig,
} from './foodCoupons';

const VALID_MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'high_tea', 'dinner'];

/**
 * Fetches redeemed food coupons for a registration from both food_coupons and event_manuals fallback.
 */
export async function getRedemptionsForRegistration(
  eventId: string,
  registrationId: string
): Promise<Record<string, { redeemed_at: string; redeemed_by?: string }>> {
  const admin = createAdminClient();
  const redemptions: Record<string, { redeemed_at: string; redeemed_by?: string }> = {};

  try {
    const { data: dbCoupons, error } = await admin
      .from('food_coupons')
      .select('qr_token, status, redeemed_at, redeemed_by')
      .eq('registration_id', registrationId)
      .eq('status', 'redeemed');

    if (!error && dbCoupons) {
      for (const c of dbCoupons) {
        if (c.redeemed_at) {
          redemptions[c.qr_token] = {
            redeemed_at: c.redeemed_at,
            redeemed_by: c.redeemed_by ?? undefined,
          };
        }
      }
    }
  } catch {}

  try {
    const { data: logs, error } = await admin
      .from('event_manuals')
      .select('title, created_at, description')
      .eq('event_id', eventId)
      .like('title', `[FOOD_REDEEM]:EDC-COUPON:${eventId}:${registrationId}:%`);

    if (!error && logs) {
      for (const log of logs) {
        const token = log.title.replace('[FOOD_REDEEM]:', '');
        let meta: { redeemed_at?: string; redeemed_by?: string } = {};
        if (log.description) {
          try {
            meta = JSON.parse(log.description);
          } catch {}
        }
        redemptions[token] = {
          redeemed_at: meta.redeemed_at || log.created_at,
          redeemed_by: meta.redeemed_by,
        };
      }
    }
  } catch {}

  return redemptions;
}

/**
 * Redeems a food coupon with strict atomic anti-duplicate enforcement.
 * Server-only execution.
 */
export async function redeemFoodCoupon(
  eventId: string,
  qrToken: string,
  scannerId: string,
  expectedMealType?: MealType | 'all'
): Promise<{
  ok: boolean;
  coupon?: FoodCoupon;
  participant_name?: string;
  meal_title?: string;
  redeemed_at?: string;
  error?: string;
}> {
  const admin = createAdminClient();
  const trimmedToken = qrToken.trim();

  // Token format: EDC-COUPON:eventId:registrationId:mealType:index
  const parts = trimmedToken.split(':');
  if (parts.length < 5 || parts[0] !== 'EDC-COUPON') {
    return { ok: false, error: 'INVALID_TOKEN: Scanned QR is not a valid EDC Food Coupon.' };
  }

  const [, tokenEventId, registrationId, rawMealType, rawSeq] = parts;
  if (tokenEventId !== eventId) {
    return { ok: false, error: 'EVENT_MISMATCH: This coupon belongs to a different event.' };
  }

  const mealType = rawMealType as MealType;
  if (!VALID_MEAL_TYPES.includes(mealType)) {
    return { ok: false, error: 'INVALID_MEAL: Unrecognized meal coupon category.' };
  }

  if (expectedMealType && expectedMealType !== 'all' && mealType !== expectedMealType) {
    const expectedLabel = MEAL_THEMES[expectedMealType]?.title || expectedMealType;
    const actualLabel = MEAL_THEMES[mealType]?.title || mealType;
    return {
      ok: false,
      error: `MEAL_MISMATCH: Scanner is set to ${expectedLabel}. This coupon is for ${actualLabel}.`,
    };
  }

  // Fetch event & registration in parallel to verify validity
  const [{ data: ev }, { data: reg, error: regErr }] = await Promise.all([
    admin
      .from('events')
      .select('id, title, published_social_links')
      .eq('id', eventId)
      .maybeSingle(),
    admin
      .from('registrations')
      .select('id, status, user_id, event_id, profiles:user_id(full_name)')
      .eq('id', registrationId)
      .maybeSingle(),
  ]);

  if (regErr || !reg || reg.event_id !== eventId) {
    return { ok: false, error: 'REGISTRATION_NOT_FOUND: Pass registration record not found.' };
  }

  if (reg.status !== 'confirmed') {
    return {
      ok: false,
      error: `REGISTRATION_${reg.status.toUpperCase()}: Only confirmed registrations can redeem food coupons.`,
    };
  }

  const foodConfig = parseEventFoodConfig(ev);
  const mealCfg = foodConfig.meals[mealType];
  const seqNum = Number.parseInt(rawSeq, 10);
  if (
    !foodConfig.enabled ||
    !mealCfg?.enabled ||
    !Number.isFinite(seqNum) ||
    seqNum < 1 ||
    seqNum > Math.max(1, Math.min(10, Math.floor(mealCfg.quantity || 1)))
  ) {
    return { ok: false, error: 'COUPON_INVALID: This meal coupon is not enabled for this event.' };
  }

  const participantName = Array.isArray(reg.profiles)
    ? reg.profiles[0]?.full_name
    : (reg.profiles as { full_name?: string } | null)?.full_name || 'Attendee';

  const count = Math.max(1, Math.min(10, Math.floor(mealCfg.quantity || 1)));
  const seqLabel = count > 1 ? `#${seqNum}` : '';
  const mealTitle = `${mealCfg.title || MEAL_THEMES[mealType].title} ${seqLabel}`.trim();
  const shortReg = registrationId.replace(/-/g, '').slice(0, 8).toUpperCase();
  const couponCode = `FOOD-${shortReg}-${mealType.toUpperCase().slice(0, 4)}${count > 1 ? `-${seqNum}` : ''}`;
  const now = new Date().toISOString();

  // 1. Primary atomic persistence via food_coupons table (unique qr_token & atomic conditional update)
  let usedFoodCouponsTable = false;
  try {
    const { data: dbCoupon, error: selectErr } = await admin
      .from('food_coupons')
      .select('id, status, meal_title, redeemed_at')
      .eq('qr_token', trimmedToken)
      .maybeSingle();

    if (!selectErr) {
      if (dbCoupon) {
        if (dbCoupon.status === 'redeemed') {
          return {
            ok: false,
            error: 'ALREADY_REDEEMED',
            meal_title: dbCoupon.meal_title || mealTitle,
            participant_name: participantName,
            redeemed_at: dbCoupon.redeemed_at ?? undefined,
          };
        }

        const { data: updatedRow, error: updateErr } = await admin
          .from('food_coupons')
          .update({
            status: 'redeemed',
            redeemed_at: now,
            redeemed_by: scannerId,
          })
          .eq('id', dbCoupon.id)
          .eq('status', 'active')
          .select('id, redeemed_at')
          .maybeSingle();

        if (!updateErr && updatedRow) {
          usedFoodCouponsTable = true;
          return {
            ok: true,
            participant_name: participantName,
            meal_title: dbCoupon.meal_title || mealTitle,
            redeemed_at: updatedRow.redeemed_at || now,
          };
        }

        // Another concurrent scan won the race
        const { data: recheck } = await admin
          .from('food_coupons')
          .select('status, redeemed_at, meal_title')
          .eq('id', dbCoupon.id)
          .maybeSingle();

        if (recheck?.status === 'redeemed') {
          return {
            ok: false,
            error: 'ALREADY_REDEEMED',
            meal_title: recheck.meal_title || mealTitle,
            participant_name: participantName,
            redeemed_at: recheck.redeemed_at ?? undefined,
          };
        }
      } else {
        // Coupon was never pre-inserted; atomically insert it as redeemed (UNIQUE on qr_token stops duplicates)
        const { data: insertedRow, error: insertErr } = await admin
          .from('food_coupons')
          .insert({
            event_id: eventId,
            registration_id: registrationId,
            user_id: reg.user_id,
            coupon_code: couponCode,
            meal_type: mealType,
            meal_title: mealTitle,
            qr_token: trimmedToken,
            status: 'redeemed',
            redeemed_at: now,
            redeemed_by: scannerId,
          })
          .select('id, redeemed_at')
          .single();

        if (!insertErr && insertedRow) {
          usedFoodCouponsTable = true;
          return {
            ok: true,
            participant_name: participantName,
            meal_title: mealTitle,
            redeemed_at: insertedRow.redeemed_at || now,
          };
        }

        if (insertErr?.code === '23505') {
          const { data: dupRow } = await admin
            .from('food_coupons')
            .select('redeemed_at, meal_title')
            .eq('qr_token', trimmedToken)
            .maybeSingle();

          return {
            ok: false,
            error: 'ALREADY_REDEEMED',
            meal_title: dupRow?.meal_title || mealTitle,
            participant_name: participantName,
            redeemed_at: dupRow?.redeemed_at ?? undefined,
          };
        }
      }
    }
  } catch {
    // Table unavailable; proceed to event_manuals fallback below
  }

  if (usedFoodCouponsTable) {
    return {
      ok: true,
      participant_name: participantName,
      meal_title: mealTitle,
      redeemed_at: now,
    };
  }

  // 2. Fallback persistence via event_manuals using verified schema columns (description, file_ref, created_by)
  const redemptionTag = `[FOOD_REDEEM]:${trimmedToken}`;
  const { data: existingLogs, error: logQueryErr } = await admin
    .from('event_manuals')
    .select('id, created_at, description')
    .eq('event_id', eventId)
    .eq('title', redemptionTag)
    .order('created_at', { ascending: true })
    .limit(1);

  if (logQueryErr) {
    return {
      ok: false,
      error: `STORAGE_ERROR: Unable to verify coupon ledger (${logQueryErr.message}).`,
    };
  }

  if (existingLogs && existingLogs.length > 0) {
    const existingLog = existingLogs[0];
    let details: { meal_title?: string; participant_name?: string; redeemed_at?: string } = {};
    try {
      details = JSON.parse(existingLog.description || '{}');
    } catch {}
    return {
      ok: false,
      error: 'ALREADY_REDEEMED',
      meal_title: details.meal_title || mealTitle,
      participant_name: details.participant_name || participantName,
      redeemed_at: details.redeemed_at || existingLog.created_at,
    };
  }

  const { data: insertedManual, error: insertManualErr } = await admin
    .from('event_manuals')
    .insert({
      event_id: eventId,
      title: redemptionTag,
      description: JSON.stringify({
        token: trimmedToken,
        meal_type: mealType,
        meal_title: mealTitle,
        registration_id: registrationId,
        participant_name: participantName,
        redeemed_at: now,
        redeemed_by: scannerId,
      }),
      file_ref: `coupon://${trimmedToken}`,
      is_public: false,
      created_by: scannerId,
    })
    .select('id')
    .single();

  if (insertManualErr || !insertedManual) {
    return {
      ok: false,
      error: `STORAGE_ERROR: Could not record coupon redemption (${insertManualErr?.message || 'insert failed'}).`,
    };
  }

  // Race guard: confirm our row is the earliest redemption log for this token
  const { data: allRows } = await admin
    .from('event_manuals')
    .select('id, created_at')
    .eq('event_id', eventId)
    .eq('title', redemptionTag)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (allRows && allRows.length > 1 && allRows[0].id !== insertedManual.id) {
    await admin.from('event_manuals').delete().eq('id', insertedManual.id);
    return {
      ok: false,
      error: 'ALREADY_REDEEMED',
      meal_title: mealTitle,
      participant_name: participantName,
      redeemed_at: allRows[0].created_at,
    };
  }

  return {
    ok: true,
    participant_name: participantName,
    meal_title: mealTitle,
    redeemed_at: now,
  };
}
