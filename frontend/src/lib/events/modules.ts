export interface EventModulesConfig {
  tasks: boolean;
  teams: boolean;
  certificates: boolean;
  sub_events: boolean;
  food_coupons: boolean;
  guests_and_speakers: boolean;
  pre_event_manuals: boolean;
  google_sheet_sync: boolean;
}

export const DEFAULT_EVENT_MODULES: EventModulesConfig = {
  tasks: false,
  teams: false,
  certificates: true,
  sub_events: false,
  food_coupons: false,
  guests_and_speakers: false,
  pre_event_manuals: false,
  google_sheet_sync: false,
};

const LEGACY_ALL_ENABLED: EventModulesConfig = {
  tasks: true,
  teams: true,
  certificates: true,
  sub_events: true,
  food_coupons: false,
  guests_and_speakers: true,
  pre_event_manuals: true,
  google_sheet_sync: false,
};

/**
 * Normalizes `events.enabled_modules` across legacy string arrays, partial JSONB objects,
 * and `squads_and_tasks` into one consistent boolean map.
 */
export function normalizeEventModules(raw: unknown): EventModulesConfig {
  if (!raw) return { ...LEGACY_ALL_ENABLED };

  if (Array.isArray(raw)) {
    if (raw.length === 0) return { ...LEGACY_ALL_ENABLED };
    const set = new Set(raw.map(String));
    const hasSquads = set.has('squads_and_tasks');
    return {
      tasks: set.has('tasks') || hasSquads,
      teams: set.has('teams') || hasSquads,
      certificates: set.has('certificates'),
      sub_events: set.has('sub_events'),
      food_coupons: set.has('food_coupons'),
      guests_and_speakers: set.has('guests_and_speakers'),
      pre_event_manuals: set.has('pre_event_manuals'),
      google_sheet_sync: set.has('google_sheet_sync'),
    };
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const hasSquads = Boolean(obj.squads_and_tasks);
    return {
      tasks: obj.tasks !== undefined ? Boolean(obj.tasks) : hasSquads,
      teams: obj.teams !== undefined ? Boolean(obj.teams) : hasSquads,
      certificates: obj.certificates !== undefined ? Boolean(obj.certificates) : true,
      sub_events: Boolean(obj.sub_events),
      food_coupons: Boolean(obj.food_coupons),
      guests_and_speakers: Boolean(obj.guests_and_speakers),
      pre_event_manuals: Boolean(obj.pre_event_manuals),
      google_sheet_sync: Boolean(obj.google_sheet_sync),
    };
  }

  return { ...LEGACY_ALL_ENABLED };
}
