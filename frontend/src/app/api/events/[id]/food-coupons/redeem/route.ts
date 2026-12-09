import { NextResponse } from 'next/server';
import { createAdminClient, getUserContext, hasRole } from '@/lib/auth/authorization';
import { createClient } from '@/lib/supabase/server';
import { redeemFoodCoupon } from '@/lib/events/foodCouponsServer';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;
  const ctx = await getUserContext();

  if (!ctx) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  // Verify permission: creator, primary SPOC, or core team
  const supabase = await createClient();
  let hasAccess = hasRole(ctx, 'core_team');

  if (!hasAccess && supabase) {
    const { data: isSpoc } = await supabase
      .from('event_spocs')
      .select('id')
      .eq('event_id', eventId)
      .eq('user_id', ctx.id)
      .maybeSingle();

    const { data: isCreator } = await supabase
      .from('events')
      .select('id')
      .eq('id', eventId)
      .eq('created_by', ctx.id)
      .maybeSingle();

    hasAccess = Boolean(isSpoc || isCreator);
  }

  if (!hasAccess) {
    return NextResponse.json(
      { error: 'Forbidden: Only designated event coordinators or core team can redeem food coupons.' },
      { status: 403 }
    );
  }

  let body: {
    qr_token?: string;
    expected_meal_type?: string;
    day_number?: number;
    redemption_date?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const { qr_token, expected_meal_type, day_number, redemption_date } = body;
  if (!qr_token || typeof qr_token !== 'string') {
    return NextResponse.json({ error: 'qr_token is required.' }, { status: 400 });
  }

  const redemptionDate =
    typeof redemption_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(redemption_date)
      ? redemption_date
      : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  const parts = qr_token.trim().split(':');
  const admin = createAdminClient();
  if (parts.length >= 5 && parts[0] === 'EDC-COUPON') {
    const [, , registrationId, mealType] = parts;
    const { data: existingToday } = await admin
      .from('food_coupons')
      .select('meal_title, redeemed_at')
      .eq('registration_id', registrationId)
      .eq('meal_type', mealType)
      .eq('redemption_date', redemptionDate)
      .eq('status', 'redeemed')
      .maybeSingle();

    if (existingToday) {
      return NextResponse.json(
        {
          error: `ALREADY REDEEMED: ${existingToday.meal_title || mealType} has already been used on ${redemptionDate}.`,
          meal_title: existingToday.meal_title,
          redeemed_at: existingToday.redeemed_at,
          redemption_date: redemptionDate,
          day_number: day_number ?? null,
          is_already_redeemed: true,
        },
        { status: 409 }
      );
    }
  }

  const validMealFilter =
    expected_meal_type && ['all', 'breakfast', 'lunch', 'high_tea', 'dinner'].includes(expected_meal_type)
      ? (expected_meal_type as 'all' | 'breakfast' | 'lunch' | 'high_tea' | 'dinner')
      : undefined;

  const result = await redeemFoodCoupon(eventId, qr_token, ctx.id, validMealFilter);

  if (!result.ok) {
    const status = result.error === 'ALREADY_REDEEMED' ? 409 : 400;
    return NextResponse.json(
      {
        error:
          result.error === 'ALREADY_REDEEMED'
            ? `ALREADY REDEEMED: This ${result.meal_title} has already been used for ${result.participant_name}. Repeat meals are blocked.`
            : result.error,
        meal_title: result.meal_title,
        participant_name: result.participant_name,
        redeemed_at: result.redeemed_at,
        is_already_redeemed: result.error === 'ALREADY_REDEEMED',
      },
      { status }
    );
  }

  try {
    await admin
      .from('food_coupons')
      .update({
        day_number: day_number ?? null,
        redemption_date: redemptionDate,
      })
      .eq('qr_token', qr_token.trim());
  } catch {
    // Non-fatal if migration 024 not yet applied
  }

  return NextResponse.json({
    ok: true,
    message: `Meal redeemed successfully: ${result.meal_title} for ${result.participant_name}.`,
    meal_title: result.meal_title,
    participant_name: result.participant_name,
    redeemed_at: result.redeemed_at,
    day_number: day_number ?? null,
    redemption_date: redemptionDate,
  });
}
