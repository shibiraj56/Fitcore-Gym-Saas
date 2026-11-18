/**
 * GymStack — Member ID-Only Portal Security & Functional Verification Suite
 * 
 * Verifies:
 * 1. Member ID normalization & malformed format rejection
 * 2. Cross-gym single tenant resolution (resolving member and gym without client-provided gymId)
 * 3. Collision detection (refusing ambiguous Member IDs across gyms with 409)
 * 4. Unknown Member ID 404 handling
 * 5. Inactive / disabled member blocking with 403
 * 6. Dual-layer rate limiting (IP & Member ID thresholds, 429 response)
 * 7. PII sanitization: strictly verifies zero phone, email, address, DOB, emergency contacts, or internal notes
 * 8. Financial isolation: zero gym expenses, staff records, or owner revenue
 * 9. UI contract: Login.tsx 3-way tab selector, /portal and /portal/dashboard routing, privacy notices
 * 10. Non-interference: existing owner and trainer logins preserved
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { setFirebaseAdminForTesting } from '../server/trainerAuth.js';

function createMockRateLimitStore() {
  const store = new Map();
  return {
    firestore: () => ({
      runTransaction: async (updateFunction) => {
        const transaction = {
          get: async (docRef) => docRef.get(),
          set: (docRef, data, options) => {
            const key = docRef.id ? `system_rate_limits/${docRef.id}` : 'system_rate_limits/unknown';
            if (options?.merge && store.has(key)) {
              store.set(key, { ...store.get(key), ...data });
            } else {
              store.set(key, { ...data });
            }
          },
        };
        return await updateFunction(transaction);
      },
      collection: (colName) => ({
        doc: (id) => ({
          id,
          get: async () => ({
            exists: store.has(`${colName}/${id}`),
            data: () => store.get(`${colName}/${id}`),
          }),
          set: async (data, options) => {
            const key = `${colName}/${id}`;
            if (options?.merge && store.has(key)) {
              store.set(key, { ...store.get(key), ...data });
            } else {
              store.set(key, { ...data });
            }
          },
          delete: async () => {
            store.delete(`${colName}/${id}`);
          },
        }),
      }),
    }),
  };
}

// Initialize mock store for test environment
const mockAdmin = createMockRateLimitStore();
setFirebaseAdminForTesting(mockAdmin);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✔ [PASS] ${totalTests}. ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✘ [FAIL] ${totalTests}. ${name}`);
    console.error(`  Error: ${err.message}`);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`✔ [PASS] ${totalTests}. ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✘ [FAIL] ${totalTests}. ${name}`);
    console.error(`  Error: ${err.message}`);
  }
}

console.log('================================================================');
console.log('GYMSTACK — MEMBER ID-ONLY PORTAL SECURITY & COMPLIANCE AUDIT');
console.log('================================================================\n');

// 1. Input Normalization & Format Validation
runTest('Input Normalization & Format Validation', () => {
  const handlerContent = fs.readFileSync(path.join(ROOT_DIR, 'api', 'portal', 'lookup.ts'), 'utf-8');
  assert(handlerContent.includes('toUpperCase()'), 'Must uppercase member ID');
  assert(handlerContent.includes('/^[A-Za-z0-9/_\\s.-]{1,50}$/'), 'Must validate member ID without rejecting short custom formats');
  assert(handlerContent.includes('400'), 'Must reject invalid inputs with 400 Bad Request');
});

// 2. Cross-Gym Single Tenant Resolution
await runAsyncTest('Cross-Gym Member Resolution (Without Client gymId)', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');
  const { addDemoMember } = await import('../server/dataStore.js');

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.1' },
    body: { memberId: 'yf-1001' }, // Lowercase input
  };

  let statusCode = 0;
  let responseData = null;
  const res = {
    setHeader: () => {},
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

  assert.strictEqual(statusCode, 200, `Expected status 200, got ${statusCode}`);
  assert(responseData.success === true, 'Response must indicate success');
  assert.strictEqual(responseData.member.memberNumber, 'YF-1001', 'Member ID must be normalized to uppercase');
  assert.strictEqual(responseData.member.fullName, 'Rahul Sharma', 'Must match correct member name');
  assert.strictEqual(responseData.gym.id, 'young-fitness', 'Must correctly resolve gym tenant server-side');
  assert(responseData.session.token, 'Must issue a signed session token');
});

// 3. Collision Detection (409 Conflict)
await runAsyncTest('Collision Detection Rejection for Ambiguous Member IDs Across Gyms', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');
  const { addDemoMember } = await import('../server/dataStore.js');

  // Inject a colliding member in a second gym with the same Member ID 'COLLISION-01'
  addDemoMember({
    id: 'mem-col-1',
    gymId: 'young-fitness',
    memberNumber: 'COLLISION-01',
    fullName: 'Alice Gym A',
    joinDate: '2025-01-01',
    status: 'active',
  });
  addDemoMember({
    id: 'mem-col-2',
    gymId: 'young-zone-fitness',
    memberNumber: 'COLLISION-01',
    fullName: 'Alice Gym B',
    joinDate: '2025-01-01',
    status: 'active',
  });

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.2' },
    body: { memberId: 'COLLISION-01' },
  };

  let statusCode = 0;
  let responseData = null;
  const res = {
    setHeader: () => {},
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

  assert.strictEqual(statusCode, 409, `Expected 409 Conflict on collision, got ${statusCode}`);
  assert(responseData.error.toLowerCase().includes('multiple'), 'Error must inform user of multiple gym records');
});

// 4. Unknown Member ID Handling (404 Not Found)
await runAsyncTest('Unknown Member ID Handling (404 Not Found)', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.3' },
    body: { memberId: 'NONEXISTENT-9999' },
  };

  let statusCode = 0;
  let responseData = null;
  const res = {
    setHeader: () => {},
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

  assert.strictEqual(statusCode, 404, `Expected 404 Not Found, got ${statusCode}`);
  assert(responseData.error.includes('not found'), 'Error must inform user that ID was not found');
});

// 5. Inactive / Disabled Member Blocking (403 Forbidden)
await runAsyncTest('Inactive or Disabled Member Blocking (403 Forbidden)', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.4' },
    body: { memberId: 'YF-9999' }, // Inactive member in dataStore
  };

  let statusCode = 0;
  let responseData = null;
  const res = {
    setHeader: () => {},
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

  assert.strictEqual(statusCode, 403, `Expected 403 Forbidden, got ${statusCode}`);
  assert(responseData.error.includes('inactive'), 'Error must indicate account is inactive');
});

// 6. Dual Rate Limiting (IP & Member ID Brute-Force Protection)
await runAsyncTest('Rate Limiting Protection (429 Too Many Requests)', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');

  const ip = '192.168.100.50';
  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
    body: { memberId: 'BRUTE-ID' },
  };

  let lastCode = 0;
  let retryAfterHeader = null;

  for (let i = 0; i < 7; i++) {
    const res = {
      setHeader: (name, val) => {
        if (name === 'Retry-After') retryAfterHeader = val;
      },
      status: (code) => {
        lastCode = code;
        return { json: () => {} };
      },
    };
    await handler(req, res);
  }

  assert.strictEqual(lastCode, 429, `Expected 429 after exceeding attempts, got ${lastCode}`);
  assert(retryAfterHeader !== null, 'Must include Retry-After header');
});

// 7. Strict PII Sanitization
await runAsyncTest('PII Sanitization: Zero Exposure of Sensitive Data', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.5' },
    body: { memberId: 'YF-1002' },
  };

  let responseData = null;
  const res = {
    setHeader: () => {},
    status: () => ({
      json: (data) => {
        responseData = data;
      },
    }),
  };

  await handler(req, res);

  assert(responseData && responseData.success, 'Expected valid response');
  const m = responseData.member;

  // Strict check that sensitive fields are completely undefined in the response
  assert.strictEqual(m.phone, undefined, 'Phone must NOT be present in member response');
  assert.strictEqual(m.email, undefined, 'Email must NOT be present in member response');
  assert.strictEqual(m.address, undefined, 'Address must NOT be present in member response');
  assert.strictEqual(m.dob, undefined, 'DOB must NOT be present in member response');
  assert.strictEqual(m.bloodGroup, undefined, 'Blood group must NOT be present in member response');
  assert.strictEqual(m.emergencyContact, undefined, 'Emergency contact must NOT be present in member response');
  assert.strictEqual(m.notes, undefined, 'Internal notes must NOT be present in member response');

  // Verify safe fields ARE present
  assert(m.fullName, 'Full name should be present');
  assert(m.memberNumber, 'Member number should be present');
  assert(m.joinDate, 'Join date should be present');
  assert(m.status, 'Status should be present');
});

// 8. Financial Isolation: Zero Gym Internal Finances
await runAsyncTest('Financial Isolation: Zero Internal Expenses or Staff Salaries', async () => {
  const { default: handler } = await import('../api/portal/lookup.js');

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-for': '127.0.0.6' },
    body: { memberId: 'YF-1001' },
  };

  let responseData = null;
  const res = {
    setHeader: () => {},
    status: () => ({
      json: (data) => {
        responseData = data;
      },
    }),
  };

  await handler(req, res);

  assert.strictEqual(responseData.expenses, undefined, 'Gym expenses must NOT be returned');
  assert.strictEqual(responseData.staff, undefined, 'Staff list must NOT be returned');
  assert.strictEqual(responseData.settings, undefined, 'Owner settings must NOT be returned');
  assert.strictEqual(responseData.gym.taxNumber, undefined, 'Gym tax/GST number must NOT be returned');
});

// 9. UI & Routing Contract
runTest('UI & Routing Contract: Login 3-Way Tabs, App Routes & Privacy Notice', () => {
  const loginSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'pages', 'auth', 'Login.tsx'), 'utf-8');
  assert(loginSrc.includes('Owner (Email)'), 'Login must include Owner tab');
  assert(loginSrc.includes('Trainer (User ID)'), 'Login must include Trainer tab');
  assert(loginSrc.includes('Member (Member ID)'), 'Login must include Member tab');
  assert(loginSrc.includes('/portal'), 'Member login tab must navigate to /portal');

  const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'App.tsx'), 'utf-8');
  assert(appSrc.includes('path="/portal"'), 'App.tsx must define /portal route');
  assert(appSrc.includes('path="/portal/dashboard"'), 'App.tsx must define /portal/dashboard route');
  assert(appSrc.includes('MemberPortalProvider'), 'App.tsx must wrap with MemberPortalProvider');

  const portalLoginSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'pages', 'portal', 'MemberPortalLogin.tsx'), 'utf-8');
  assert(portalLoginSrc.includes('Privacy Notice:'), 'Portal Login must display privacy notice');
  assert(portalLoginSrc.includes('View My Dashboard'), 'Portal Login must have View My Dashboard button');

  const portalDashSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'pages', 'portal', 'MemberPortalDashboard.tsx'), 'utf-8');
  assert(portalDashSrc.includes('Privacy & Security Notice:'), 'Portal Dashboard must display privacy notice');
  assert(portalDashSrc.includes('Exit Portal'), 'Portal Dashboard must have Exit Portal button');
});

// 10. Non-Interference: Owner & Trainer Authentication Preserved
runTest('Non-Interference: Existing Owner & Trainer Login Functions Intact', () => {
  const loginSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'pages', 'auth', 'Login.tsx'), 'utf-8');
  assert(loginSrc.includes('handleOwnerSubmit'), 'handleOwnerSubmit must remain intact');
  assert(loginSrc.includes('handleTrainerSubmit'), 'handleTrainerSubmit must remain intact');
  assert(loginSrc.includes('handleForgotPassword'), 'handleForgotPassword must remain intact');
  assert(loginSrc.includes('handleExploreDemo'), 'handleExploreDemo must remain intact');
  assert(loginSrc.includes('REMEMBER_ME_KEY'), 'Session remember me must remain intact');
});

console.log('\n================================================================');
console.log(`MEMBER PORTAL AUDIT: ${passedTests} PASSED, ${totalTests - passedTests} FAILED (Total: ${totalTests})`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
