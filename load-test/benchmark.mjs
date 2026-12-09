#!/usr/bin/env node
/**
 * Zero-dependency concurrent HTTP load test runner for EDC Acropolis.
 * Usage: node load-test/benchmark.mjs [baseUrl] [concurrency] [durationSec]
 */

import { performance } from 'node:perf_hooks';

const BASE_URL = (process.argv[2] || 'http://127.0.0.1:3010').replace(/\/$/, '');
const CONCURRENCY = Number(process.argv[3] || 40);
const DURATION_SEC = Number(process.argv[4] || 10);

const ROUTES = [
  '/',
  '/events',
  '/team',
  '/account',
  '/api/health',
  '/api/content',
  '/api/notifications',
];

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runScenario(route, concurrency, durationMs) {
  const latencies = [];
  let ok = 0;
  let errors = 0;
  let status5xx = 0;

  const endAt = performance.now() + durationMs;

  async function worker() {
    while (performance.now() < endAt) {
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}${route}`, {
          headers: { 'x-load-test': '1' },
        });
        await res.arrayBuffer();
        const ms = performance.now() - t0;
        latencies.push(ms);
        if (res.status >= 500) {
          status5xx++;
          errors++;
        } else if (res.ok || res.status === 401) {
          ok++;
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }
  }

  const wallStart = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = (performance.now() - wallStart) / 1000;

  latencies.sort((a, b) => a - b);
  const total = ok + errors;

  return {
    route,
    total,
    ok,
    errors,
    status5xx,
    rps: +(total / elapsedSec).toFixed(1),
    p50: +percentile(latencies, 50).toFixed(1),
    p95: +percentile(latencies, 95).toFixed(1),
    p99: +percentile(latencies, 99).toFixed(1),
  };
}

async function main() {
  console.log(`Running concurrent benchmark against ${BASE_URL} (VUs=${CONCURRENCY}, ${DURATION_SEC}s total)...`);
  const perRouteMs = Math.max(1200, Math.floor((DURATION_SEC * 1000) / ROUTES.length));
  const results = [];
  for (const route of ROUTES) {
    // Warmup single hit
    try {
      await fetch(`${BASE_URL}${route}`).then((r) => r.arrayBuffer());
    } catch {}
    const res = await runScenario(route, CONCURRENCY, perRouteMs);
    results.push(res);
    console.log(
      `${res.route.padEnd(20)} | req=${String(res.total).padStart(5)} | RPS=${String(res.rps).padStart(7)} | p50=${String(res.p50).padStart(6)}ms | p95=${String(res.p95).padStart(6)}ms | err=${res.errors} (5xx=${res.status5xx})`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
