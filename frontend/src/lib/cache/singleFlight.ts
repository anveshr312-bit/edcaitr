interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const valueStore = new Map<string, CacheEntry<unknown>>();
const inflightStore = new Map<string, Promise<unknown>>();

/**
 * In-process TTL cache with single-flight stampede protection.
 * Concurrent callers on a cold or expired key share a single loader execution.
 */
export async function withSingleFlightCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const cached = valueStore.get(key) as CacheEntry<T> | undefined;
  if (cached && now < cached.expiresAt) {
    return cached.value;
  }

  const inflight = inflightStore.get(key) as Promise<T> | undefined;
  if (inflight) {
    return inflight;
  }

  const promise = loader()
    .then((result) => {
      valueStore.set(key, { value: result, expiresAt: Date.now() + ttlMs });
      return result;
    })
    .finally(() => {
      inflightStore.delete(key);
    });

  inflightStore.set(key, promise);
  return promise;
}

export function clearSingleFlightKey(keyPrefix: string) {
  for (const key of Array.from(valueStore.keys())) {
    if (key.startsWith(keyPrefix)) {
      valueStore.delete(key);
    }
  }
}
