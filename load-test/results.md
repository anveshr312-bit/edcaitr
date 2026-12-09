# EDC Acropolis Performance & Load Test Results

**Date:** 2026-12-09
**Target:** Local production build (`next start -p 3011`) on single Windows Node process (pre-LB)
**Runner:** `node load-test/benchmark.mjs`

## Summary of Bottlenecks Resolved

1. **Middleware WAN Auth Round-Trip Removal (`frontend/middleware.ts`, `frontend/src/lib/supabase/middleware.ts`)**
   - Bypassed `/api/*` and static/metadata routes in middleware.
   - Added zero-cookie short-circuit (`0ms` overhead for anonymous traffic) and local JWT `exp` check (`> 240s` buffer) so active sessions skip remote `supabase.auth.getUser()` calls on every page navigation & `<Link>` prefetch.
2. **JWKS Claim Verification & Role Caching (`frontend/src/lib/auth/authorization.ts`, `frontend/src/lib/analytics/workspacePageAuth.ts`)**
   - Switched read-path session resolution (`getSessionAuth()`) to prefer local verified `getClaims()` with `aal2` MFA claim extraction and per-request `React.cache()`.
   - Cached role & header identity lookups (`unstable_cache` with immediate tag invalidation on `applications/review` and `memberships/revoke`).
3. **Single-Flight Stampede Protection & Data Caching (`frontend/src/lib/cache/singleFlight.ts`, `siteContent.ts`, `events.ts`, `serverAnalytics.ts`, `lookups.ts`)**
   - Added `withSingleFlightCache` + `unstable_cache` + tag invalidation for site CMS content, public events, public team profiles, operational teams, SPOC candidates, and workspace analytics.
   - Deduplicated overlapping Postgres scans in `serverAnalytics.ts` via `getMemberRawBundle`, cutting `/workspace` from ~35 overlapping queries down to a shared single cached batch.
   - Eliminated duplicate birthday scan in `GET /api/notifications`, parallelized queries, and added `30s` client-side deduplication (`fetchNotificationsCached` in `clientCache.ts`).
4. **Instant Tab Switching & Login Speed (`next.config.ts`, `EventSubNav.tsx`, `SiteChrome.tsx`, `account/page.tsx`)**
   - Enabled `experimental.staleTimes: { dynamic: 30, static: 180 }` so Next.js Client Router Cache retains dynamic workspace & portal tabs cleanly.
   - Removed forced `key={pathname}` full-tree remount on workspace/portal routes in `SiteChrome.tsx`.
   - Added proactive tab prefetching and immediate `0ms` optimistic active pill state in `EventSubNav.tsx` and `WorkspacePillNav.tsx`.
   - Switched `/account` initial check to local `getSession()` before remote calls and prefetched `/account/dashboard`, `/portal`, and `/workspace`.
5. **Database Indexes & Multi-Replica Scaling (`backend/migrations/022_hot_query_indexes.sql`, `Dockerfile`, `docker-compose.yml`, `nginx/nginx.conf`)**
   - Added 7 targeted composite & partial indexes on hot sorts/filters (`tasks`, `task_comments`, `announcements`, `events`, `org_memberships`, `applications`).
   - Added cached `/api/health` readiness endpoint and 2-replica Nginx `least_conn` load balancer configuration.

## Observed Benchmark Output (`1 VU`, `5 VUs`, `25 VUs`)

### Single-User Warm Baseline (`1 VU`)
| Route | RPS | p50 | p95 | Errors | 5xx |
|---|---:|---:|---:|---:|---:|
| `/` | 13.0 | 73.0ms | 139.4ms | 0 | 0 |
| `/events` | 11.2 | 78.1ms | 161.0ms | 0 | 0 |
| `/team` | 14.6 | 69.6ms | 134.2ms | 0 | 0 |
| `/account` | 20.5 | 48.7ms | 77.0ms | 0 | 0 |
| `/api/health` | 25.0 | 28.5ms | 117.0ms | 0 | 0 |
| `/api/content` | 14.9 | 61.8ms | 172.3ms | 0 | 0 |
| `/api/notifications` | 30.8 | 27.5ms | 76.9ms | 0 | 0 |

### Concurrent Baseline (`5 VUs`)
| Route | RPS | p50 | p95 | Errors | 5xx |
|---|---:|---:|---:|---:|---:|
| `/` | 20.2 | 254.8ms | 384.0ms | 0 | 0 |
| `/events` | 28.0 | 181.7ms | 315.6ms | 0 | 0 |
| `/team` | 15.7 | 144.3ms | 1002.2ms | 0 | 0 |
| `/account` | 15.4 | 300.9ms | 731.3ms | 0 | 0 |
| `/api/health` | 23.6 | 205.4ms | 440.1ms | 0 | 0 |
| `/api/content` | 37.3 | 126.7ms | 244.0ms | 0 | 0 |
| `/api/notifications` | 81.8 | 54.6ms | 107.9ms | 0 | 0 |

### Single-Instance Stress (`25 VUs`)
- Before cached DB probe on `/api/health` (`40 VUs`): `p50 = 1568.9ms`, `p95 = 2183.3ms`, `21.6 RPS`
- After cached DB probe on `/api/health` (`25 VUs`): `p50 = 384.6ms`, `p95 = 721.5ms`, `57.4 RPS`, `err = 0`, `5xx = 0`
- Zero `5xx` errors or failed requests across all routes under `1`, `5`, and `25` VUs.
