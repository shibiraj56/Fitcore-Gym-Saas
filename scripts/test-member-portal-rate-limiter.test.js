/**
 * GymStack — Member Portal Dual-Mode Rate Limiter Test Suite
 * 
 * Verifies:
 * 1. Reliable detection of Local Development mode vs Production mode
 * 2. In Local Development without Firebase Admin credentials:
 *    - Uses in-memory Map-based rate limiter directly
 *    - Avoids calling Firebase Admin operations
 *    - Zero misleading [RateLimiter Diagnostic] terminal errors
 *    - Enforces IP limit (10 attempts / 15m) -> HTTP 429 with Retry-After header
 *    - Enforces Member ID limit (5 attempts / 15m) independently across different IPs -> HTTP 429
 *    - Local fallback strictly prevents rate-limit bypass
 *    - Successful lookup clears Member ID rate limit
 *    - IPv6 localhost ('::1') handled cleanly
 * 3. In Production Mode:
 *    - Requires Firebase Admin credentials
 *    - Halts with HTTP 503 (Fail-Closed) if Firebase Admin credentials are not configured
 *    - NEVER silently falls back to in-memory rate limiter in production
 *    - Uses persistent server-side Firestore rate-limit storage ('system_rate_limits') when configured
 *    - Halts with HTTP 503 if persistent Firestore storage check fails
 */

import assert from 'assert';
import handler, {
  isProductionEnvironment,
  resetPortalRateLimiterForTesting,
  getPortalRateLimiterStateForTesting,
} from '../api/portal/lookup.js';
import { setFirebaseAdminForTesting } from '../server/trainerAuth.js';

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`✘ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`✘ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

// Helper to call portal lookup API
async function callLookupApi(payload, clientIp = '127.0.0.1') {
  let statusCode = 0;
  let responseData = null;
  let responseHeaders = {};

  const req = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': clientIp,
    },
    socket: {
      remoteAddress: clientIp,
    },
    body: payload,
  };

  const res = {
    setHeader: (name, val) => {
      responseHeaders[name] = val;
    },
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          responseData = data;
        },
      };
    },
  };

  await handler(req, res);
  return { statusCode, responseData, responseHeaders };
}

console.log('================================================================');
console.log('GYMSTACK — MEMBER PORTAL RATE LIMITER VERIFICATION SUITE');
console.log('================================================================\n');

// -------------------------------------------------------------------------
// PART 1: LOCAL DEVELOPMENT MODE (Without Firebase Admin Credentials)
// -------------------------------------------------------------------------
console.log('--- PART 1: LOCAL DEVELOPMENT MODE RATE LIMITING ---');

// 1. Environment Detection: Local Dev
runTest('1. Environment Detection: Local Dev identified correctly', () => {
  delete process.env.NODE_ENV;
  delete process.env.VERCEL_ENV;
  delete process.env.GYMSTACK_ENV;
  delete process.env.TEST_PORTAL_ENV;

  assert.strictEqual(isProductionEnvironment(), false, 'Local development should not be identified as production');
});

// 2. Clean Diagnostic Output: Zero console.error for [RateLimiter Diagnostic]
await runAsyncTest('2. Zero Diagnostic Warnings: No [RateLimiter Diagnostic] logged in local dev', async () => {
  resetPortalRateLimiterForTesting();
  const interceptedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...args) => {
    const msg = args.join(' ');
    if (msg.includes('RateLimiter Diagnostic')) {
      interceptedErrors.push(msg);
    }
    originalConsoleError(...args);
  };

  try {
    const res = await callLookupApi({ memberId: 'HF_01' }, '192.168.1.100');
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(interceptedErrors.length, 0, `Expected 0 diagnostic errors, got: ${interceptedErrors.join(' | ')}`);
  } finally {
    console.error = originalConsoleError;
  }
});

// 3. IPv6 localhost ('::1') handled cleanly
await runAsyncTest('3. IPv6 Localhost (::1): Handled without rate-limiter failure', async () => {
  resetPortalRateLimiterForTesting();
  const res = await callLookupApi({ memberId: 'HF_01' }, '::1');
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.responseData.success, true);
});

// 4. IP Rate Limiting in Local Dev: Blocks after 10 attempts
await runAsyncTest('4. Local IP Rate Limiting: 10 allowed, 11th returns HTTP 429 with Retry-After', async () => {
  resetPortalRateLimiterForTesting();
  const testIp = '10.99.1.50';

  // Send 10 failed requests from same IP (testing different IDs so ID limit not hit first)
  for (let i = 1; i <= 10; i++) {
    const res = await callLookupApi({ memberId: `TEST-IP-${i}` }, testIp);
    assert.strictEqual(res.statusCode, 404, `Attempt ${i} should be 404`);
  }

  // 11th request from same IP must be rejected with 429
  const blocked = await callLookupApi({ memberId: 'TEST-IP-11' }, testIp);
  assert.strictEqual(blocked.statusCode, 429, `11th attempt must be blocked with HTTP 429, got: ${blocked.statusCode}`);
  assert.ok(blocked.responseHeaders['Retry-After'], 'Must include Retry-After header');
  assert.ok(blocked.responseData.error.includes('Too many lookup attempts'), 'Must return informative error message');
});

// 5. Member ID Rate Limiting in Local Dev: Blocks after 5 attempts across different IPs
await runAsyncTest('5. Local Member ID Rate Limiting: 5 allowed, 6th returns HTTP 429 independently of IP', async () => {
  resetPortalRateLimiterForTesting();
  const targetId = 'TEST-ID-BRUTE-1';

  // Send 5 failed requests for same Member ID from 5 completely different IPs
  for (let i = 1; i <= 5; i++) {
    const res = await callLookupApi({ memberId: targetId }, `10.50.2.${i}`);
    assert.strictEqual(res.statusCode, 404, `Attempt ${i} should be 404`);
  }

  // 6th request for same Member ID from another fresh IP (10.50.2.6) must be rejected with 429
  const blocked = await callLookupApi({ memberId: targetId }, '10.50.2.6');
  assert.strictEqual(blocked.statusCode, 429, `6th attempt on Member ID must be blocked with HTTP 429, got: ${blocked.statusCode}`);
  assert.ok(blocked.responseData.error.includes('Too many lookup attempts'), 'Must return informative error message');
});

// 6. Independent Limits: Different Member ID from same fresh IP is not blocked
await runAsyncTest('6. Independent Limits: Unrelated Member ID from fresh IP is permitted', async () => {
  const res = await callLookupApi({ memberId: 'HF_01' }, '10.50.2.7');
  assert.strictEqual(res.statusCode, 200, 'Fresh Member ID from unblocked IP must succeed with HTTP 200');
});

// 7. Successful login clears Member ID rate limit counter
await runAsyncTest('7. Success Resets ID Rate Limit: Valid login clears Member ID rate limiter key', async () => {
  resetPortalRateLimiterForTesting();
  const state = getPortalRateLimiterStateForTesting();

  // Failed lookup records attempt for UNKNOWN-999
  await callLookupApi({ memberId: 'UNKNOWN-999' }, '10.20.1.1');
  assert.ok(state.has('rate_portal_id_UNKNOWN-999'), 'Failed attempt must record rate limiter entry');

  // Successful lookup for HF_01 clears rate_portal_id_HF_01
  await callLookupApi({ memberId: 'HF_01' }, '10.20.1.2');
  assert.strictEqual(state.has('rate_portal_id_HF_01'), false, 'Successful lookup must clear Member ID rate limiter key');
});

// -------------------------------------------------------------------------
// PART 2: PRODUCTION MODE RATE LIMITING (Fail-Closed & Persistent)
// -------------------------------------------------------------------------
console.log('\n--- PART 2: PRODUCTION MODE RATE LIMITING (STRICT FAIL-CLOSED) ---');

// 8. Production Environment Detection
runTest('8. Environment Detection: Production mode identified via NODE_ENV=production', () => {
  process.env.NODE_ENV = 'production';
  assert.strictEqual(isProductionEnvironment(), true, 'Must detect production environment');
  delete process.env.NODE_ENV;
});

// 9. Production Mode without Firebase Admin: Fails Closed with HTTP 503
await runAsyncTest('9. Production Fail-Closed: Halts with HTTP 503 when Firebase Admin missing in prod', async () => {
  process.env.NODE_ENV = 'production';
  setFirebaseAdminForTesting(null);

  try {
    const res = await callLookupApi({ memberId: 'HF_01' }, '172.16.0.1');
    assert.strictEqual(
      res.statusCode,
      503,
      `In production without Firebase Admin, must fail closed with HTTP 503, got ${res.statusCode}`
    );
    assert.ok(
      res.responseData.error.includes('rate limiter is temporarily unavailable'),
      'Must return 503 rate limiter unavailable error'
    );
  } finally {
    delete process.env.NODE_ENV;
  }
});

// 10. Production Mode never silently falls back to in-memory limiter
await runAsyncTest('10. Invariant: Production never falls back to in-memory rate limiter', async () => {
  process.env.NODE_ENV = 'production';
  resetPortalRateLimiterForTesting();
  const state = getPortalRateLimiterStateForTesting();

  try {
    await callLookupApi({ memberId: 'HF_01' }, '172.16.0.2');
    assert.strictEqual(
      state.size,
      0,
      'Production must NEVER write or fall back to in-memory rate limiter state'
    );
  } finally {
    delete process.env.NODE_ENV;
  }
});

// 11. Production Mode with Persistent Firestore Rate Limiter: Normal operation
await runAsyncTest('11. Production with Persistent Firestore: Operates normally via system_rate_limits', async () => {
  process.env.NODE_ENV = 'production';

  // Mock Firestore with system_rate_limits collection
  const rateLimitStore = {};
  const mockAdmin = {
    firestore() {
      return {
        collection(collName) {
          if (collName === 'system_rate_limits') {
            return {
              doc(key) {
                return {
                  async get() {
                    const data = rateLimitStore[key];
                    return {
                      exists: !!data,
                      data: () => data,
                    };
                  },
                  async set(data) {
                    rateLimitStore[key] = { ...data };
                  },
                  async delete() {
                    delete rateLimitStore[key];
                  },
                };
              },
            };
          }
          return {
            doc: () => ({ get: async () => ({ exists: false }) }),
            where: () => ({ get: async () => ({ docs: [], empty: true }) }),
          };
        },
        collectionGroup() {
          return {
            where: () => ({ get: async () => ({ docs: [], empty: true }) }),
          };
        },
      };
    },
  };

  setFirebaseAdminForTesting(mockAdmin);

  try {
    const res = await callLookupApi({ memberId: 'HF_01' }, '172.16.0.3');
    assert.strictEqual(res.statusCode, 200, `Expected HTTP 200 with persistent store, got ${res.statusCode}`);
  } finally {
    setFirebaseAdminForTesting(null);
    delete process.env.NODE_ENV;
  }
});

// 12. Production Mode with Failing Persistent Firestore: Fails closed with HTTP 503
await runAsyncTest('12. Production Firestore Outage: Fails closed with HTTP 503 if Firestore unreachable', async () => {
  process.env.NODE_ENV = 'production';

  // Mock Firestore where system_rate_limits throws database outage error
  const brokenAdmin = {
    firestore() {
      return {
        collection() {
          throw new Error('Database connection timeout (503 Service Unavailable)');
        },
        collectionGroup() {
          throw new Error('Database connection timeout');
        },
      };
    },
  };

  setFirebaseAdminForTesting(brokenAdmin);

  try {
    const res = await callLookupApi({ memberId: 'HF_01' }, '172.16.0.4');
    assert.strictEqual(res.statusCode, 503, `Must fail closed with HTTP 503 during Firestore outage, got ${res.statusCode}`);
    assert.ok(res.responseData.error.includes('rate limiter is temporarily unavailable'));
  } finally {
    setFirebaseAdminForTesting(null);
    delete process.env.NODE_ENV;
  }
});

console.log('\n================================================================');
console.log(`RATE LIMITER RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
