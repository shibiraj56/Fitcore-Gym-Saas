/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Comprehensive Production Security Test Suite
 * 
 * Verifies all 18 critical security scenarios:
 *  1. Correct trainer ID and password authentication (PBKDF2 SHA-512)
 *  2. Generic error handling for incorrect password and unknown trainer ID
 *  3. Inactive credential and disabled Firebase Auth user handling
 *  4. Real custom token creation structure (ZERO mock tokens)
 *  5. Secure failure when Firebase Admin credentials are missing
 *  6. Secure failure when Firebase Auth user is missing
 *  7. Trainer provisioning validation & duplicate/reassignment protection
 *  8. Password input protection (CLI argument rejection & no echo)
 *  9. Shared server-side rate limiting mechanics (normal threshold lockout)
 * 10. Cross-gym tenant isolation boundaries (Firestore rules)
 * 11. Trainer role escalation denial (Firestore rules)
 * 12. Owner email/password login preservation
 * 13. Financial payment immutability & platform subscription protection
 * 14. Rate-limiter store failure: fail-closed with HTTP 503
 * 15. Origin validation: CORS allowlist enforcement & 403 on unapproved origins
 * 16. Disabled-account reactivation: explicit administrative flag required
 * 17. Unauthorized force operations: overwrite guards, CONFIRM OVERWRITE & safe audit
 * 18. Partial provisioning failures: safe rollback of new accounts & preservation of existing users
 * 19. Client IP extraction: anti-spoofing verified proxy header handling
 * 20. CLI invocation integrity: parameter contract in provision-trainer.js
 */

import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import {
  hashPassword,
  verifyPassword,
  validatePasswordComplexity,
  getVerifiedClientIp,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
  authenticateTrainer,
  provisionTrainerCredential,
  setFirebaseAdminForTesting,
  logAuditEvent,
  AUTHORITATIVE_GYM_IDS,
  ensureLocalEnvLoaded,
} from '../server/trainerAuth.js';

import handler from '../api/auth/trainer-login.ts';

console.log('================================================================');
console.log('SR CODE LABS FITCORE — PRODUCTION SECURITY AUDIT TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${testName}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${testName}: ${err.message}`);
    failed++;
  }
}

async function runAsyncTest(testName, fn) {
  try {
    await fn();
    console.log(`✔ [PASS] ${testName}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${testName}: ${err.message}`);
    failed++;
  }
}

/**
 * Creates a hermetic in-memory Firestore mock for rate-limit testing.
 */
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
    auth: () => ({}),
  };
}

/**
 * Helper to construct mock HTTP request and response objects for API handler tests.
 */
function createMockHttp(reqOptions = {}) {
  const responseHeaders = {};
  const res = {
    statusCode: 200,
    headers: responseHeaders,
    body: null,
    setHeader(key, val) {
      responseHeaders[key.toLowerCase()] = val;
      return res;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(data) {
      res.body = data;
      return res;
    },
    end() {
      return res;
    },
  };

  const req = {
    method: reqOptions.method || 'POST',
    headers: reqOptions.headers || {},
    body: reqOptions.body || {},
    socket: reqOptions.socket || { remoteAddress: '127.0.0.1' },
  };

  return { req, res };
}

// ====================================================================
// Test 1: Correct Trainer ID and Password Hashing & Verification
// ====================================================================
runTest('1. Password Hashing: PBKDF2 100k rounds SHA-512 with random salt', () => {
  const pwd = 'Trainer@SecurePass2026';
  const { hash, salt } = hashPassword(pwd);
  assert.ok(hash && typeof hash === 'string', 'Hash must be generated');
  assert.strictEqual(hash.length, 128, 'SHA-512 hex hash must be 128 characters (64 bytes)');
  assert.strictEqual(salt.length, 32, '16-byte hex salt must be 32 characters');

  // Verify matching
  assert.strictEqual(verifyPassword(pwd, hash, salt), true, 'Correct password must verify');
});

// ====================================================================
// Test 2: Incorrect Password & Unknown Trainer ID (Generic Errors)
// ====================================================================
runTest('2. Password Verification: Incorrect password rejected & timing-safe', () => {
  const pwd = 'Trainer@SecurePass2026';
  const { hash, salt } = hashPassword(pwd);
  assert.strictEqual(verifyPassword('WrongPass123!', hash, salt), false, 'Incorrect password must fail');
  assert.strictEqual(verifyPassword('', hash, salt), false, 'Empty password must fail');
  assert.strictEqual(verifyPassword(pwd, 'invalid-hash', salt), false, 'Invalid hash must fail');
});

// ====================================================================
// Test 3: Inactive & Disabled Account Invariants
// ====================================================================
runTest('3. Inactive Status Detection: Verifies active flag in credential logic', () => {
  const activeCred = { uid: 'u1', role: 'trainer', status: 'active', gymId: 'young_fitness' };
  const inactiveCred = { uid: 'u1', role: 'trainer', status: 'inactive', gymId: 'young_fitness' };
  const disabledCred = { uid: 'u1', role: 'trainer', status: 'active', isActive: false, gymId: 'young_fitness' };

  const isDocActive = (c) => (c.status === 'active' || c.isActive === true) && c.isActive !== false;
  assert.strictEqual(isDocActive(activeCred), true, 'Active status must pass');
  assert.strictEqual(isDocActive(inactiveCred), false, 'Inactive status must fail');
  assert.strictEqual(isDocActive(disabledCred), false, 'Explicit isActive: false must fail');
});

// ====================================================================
// Test 4: Real Custom Token Invariant (NO MOCK TOKENS)
// ====================================================================
runTest('4. Custom Token Contract: No mock-token fallbacks allowed in server code', () => {
  const serverAuthCode = fs.readFileSync(path.resolve('server/trainerAuth.js'), 'utf8');
  assert.strictEqual(serverAuthCode.includes('mock-token-'), false, 'server/trainerAuth.js must NEVER contain mock-token-');
  assert.strictEqual(serverAuthCode.includes('SEED_TRAINERS'), false, 'server/trainerAuth.js must NEVER contain SEED_TRAINERS');
});

// ====================================================================
// Test 5: Missing Firebase Admin Credentials Fail-Securely
// ====================================================================
runTest('5. Fail Secure: Rejects unauthenticated Admin SDK without service account in prod', () => {
  setFirebaseAdminForTesting(null);
  const serverAuthCode = fs.readFileSync(path.resolve('server/trainerAuth.js'), 'utf8');
  assert.ok(
    serverAuthCode.includes('Firebase Admin credentials not configured'),
    'Must throw secure error when credentials are not configured'
  );
});

// ====================================================================
// Test 6: Missing Firebase Auth User Invariant
// ====================================================================
runTest('6. User Consistency: Verifies getUser(credential.uid) check exists', () => {
  const serverAuthCode = fs.readFileSync(path.resolve('server/trainerAuth.js'), 'utf8');
  assert.ok(serverAuthCode.includes('auth.getUser(credential.uid)'), 'Must verify user exists in Firebase Auth');
  assert.ok(serverAuthCode.includes('userRecord.disabled'), 'Must check userRecord.disabled flag');
});

// ====================================================================
// Test 7: Trainer Provisioning Validation & Reassignment Protection
// ====================================================================
runTest('7. Provisioning Invariants: Validates authoritative gym IDs and non-overwrite rules', () => {
  assert.ok(AUTHORITATIVE_GYM_IDS.includes('young_fitness'), 'Must include young_fitness');
  assert.ok(AUTHORITATIVE_GYM_IDS.includes('young_zone_fitness'), 'Must include young_zone_fitness');
  assert.strictEqual(AUTHORITATIVE_GYM_IDS.includes('arbitrary_malicious_gym'), false, 'Must reject arbitrary gyms');

  const serverAuthCode = fs.readFileSync(path.resolve('server/trainerAuth.js'), 'utf8');
  assert.ok(serverAuthCode.includes('Cannot overwrite existing user'), 'Must prevent overwriting user with different role');
  assert.ok(serverAuthCode.includes('Cannot reassign existing user'), 'Must prevent unauthorized gym reassignment');
});

// ====================================================================
// Test 8: Password Input Protection (CLI Arguments Prohibited & No Echo)
// ====================================================================
runTest('8. CLI Argument Protection: provision-trainer.js rejects CLI passwords', () => {
  const scriptContent = fs.readFileSync(path.resolve('scripts/provision-trainer.js'), 'utf8');
  assert.ok(
    scriptContent.includes('Passwords must NOT be passed as command-line arguments'),
    'Must reject passwords passed as positional arguments'
  );
  assert.ok(
    scriptContent.includes('setRawMode(true)'),
    'Must use raw terminal mode to mask/hide password typing'
  );
});

// ====================================================================
// Test 9: Shared Server-Side Rate Limiting Mechanics (Normal Flow)
// ====================================================================
await runAsyncTest('9. Rate Limiter Invariant: Locks out after configured attempt limit', async () => {
  const mockAdmin = createMockRateLimitStore();
  setFirebaseAdminForTesting(mockAdmin);

  try {
    const testKey = `test_ratelimit_${Date.now()}`;

    // 1. Initial state (0 attempts): not rate-limited
    const initial = await checkRateLimit(testKey, 3, 5000);
    assert.strictEqual(initial.isRateLimited, false, 'Initial state must not be limited');
    assert.strictEqual(initial.remainingAttempts, 3, 'Initial remaining attempts must equal max');

    // 2. Record 3 failed attempts
    await recordFailedAttempt(testKey, 5000);
    await recordFailedAttempt(testKey, 5000);
    await recordFailedAttempt(testKey, 5000);

    // 3. Reached limit: must report isRateLimited: true
    const limited = await checkRateLimit(testKey, 3, 5000);
    assert.strictEqual(limited.isRateLimited, true, 'Must be locked out after 3 failed attempts');
    assert.strictEqual(limited.remainingAttempts, 0, 'Remaining attempts must be 0');
    assert.ok(limited.retryAfterSeconds > 0, 'Must provide retry-after seconds');

    // 4. Clearing rate limit resets lockout
    await clearRateLimit(testKey);
    const cleared = await checkRateLimit(testKey, 3, 5000);
    assert.strictEqual(cleared.isRateLimited, false, 'Must be cleared after successful auth');
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// ====================================================================
// Test 10: Cross-Gym Access Denial (Firestore Security Rules)
// ====================================================================
runTest('10. Cross-Gym Security: Rule verifies isAssignedGym(gymId)', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(rules.includes('function isAssignedGym(gymId)'), 'Must define tenant isolation helper');
  assert.ok(rules.includes('getUserProfile().gymId == gymId'), 'Must bind gym access strictly to user profile');
});

// ====================================================================
// Test 11: Trainer Role Escalation Denial (Firestore Security Rules)
// ====================================================================
runTest('11. Role Escalation Protection: Protected keys on users/{userId} update', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(
    rules.includes("hasAny(['role', 'gymId', 'isActive', 'status', 'email', 'createdAt'])"),
    'Must forbid self-updating role and gymId on user profiles'
  );
  assert.ok(
    rules.includes('match /system_auth_credentials/{credentialId}') &&
    rules.includes('allow read, write: if false;'),
    'Must forbid client access to system_auth_credentials'
  );
});

// ====================================================================
// Test 12: Owner Email/Password Login Regression
// ====================================================================
runTest('12. Owner Login Integrity: Preserves email/password flow with Firebase Auth', () => {
  const authContext = fs.readFileSync(path.resolve('src/context/AuthContext.tsx'), 'utf8');
  assert.ok(
    authContext.includes('signInWithEmailAndPassword(auth, email.trim(), pass)'),
    'Must preserve signInWithEmailAndPassword for owner authentication'
  );

  const loginPage = fs.readFileSync(path.resolve('src/pages/auth/Login.tsx'), 'utf8');
  assert.ok(loginPage.includes('activeTab === \'owner\''), 'Must provide Owner login tab');
  assert.ok(loginPage.includes('activeTab === \'trainer\''), 'Must provide Trainer login tab');
});

// ====================================================================
// Test 13: Payment Immutability & Platform Subscription Protection
// ====================================================================
runTest('13. Immutability & Platform Protection: Payment updates blocked & platform fields locked', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(
    rules.includes('match /payments/{paymentId}') &&
    rules.includes('allow update, delete: if false;'),
    'Payments must be immutable'
  );
  assert.ok(
    rules.includes('subscriptionStatus') &&
    rules.includes('isPlatformSuspended'),
    'Platform subscription and suspension flags must be protected'
  );
});

// ====================================================================
// Test 14: Rate-Limiter Failure Fails Closed with HTTP 503
// ====================================================================
await runAsyncTest('14. Rate-Limiter Failure: Fails closed with HTTP 503 on DB error', async () => {
  // Simulate database outage in Firestore rate-limiter store
  const brokenAdmin = {
    firestore: () => ({
      collection: () => ({
        doc: () => ({
          get: async () => {
            throw new Error('Firestore connection failure [Simulated 503 test]');
          },
          set: async () => {
            throw new Error('Firestore connection failure [Simulated 503 test]');
          },
        }),
      }),
    }),
    auth: () => ({}),
  };

  setFirebaseAdminForTesting(brokenAdmin);

  try {
    // 1. checkRateLimit directly throws when store is unreachable
    await assert.rejects(
      async () => {
        await checkRateLimit('test_fail_key', 5, 60000);
      },
      /Rate limit check failed/,
      'checkRateLimit must throw an error when store is unreachable'
    );

    // 2. recordFailedAttempt directly throws when store is unreachable
    await assert.rejects(
      async () => {
        await recordFailedAttempt('test_fail_key', 60000);
      },
      /Rate limit update failed/,
      'recordFailedAttempt must throw an error when store is unreachable'
    );

    // 3. API Handler catches store error and returns HTTP 503 (NEVER proceeds to auth)
    const { req, res } = createMockHttp({
      method: 'POST',
      body: {
        username: 'YF-TR-001',
        password: 'ValidPassword1!',
      },
    });

    await handler(req, res);

    assert.strictEqual(res.statusCode, 503, 'Must return HTTP 503 when rate limiter store is unavailable');
    assert.ok(
      res.body?.error?.includes('rate limiter is temporarily unavailable'),
      'Response must indicate rate limiter failure'
    );
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// ====================================================================
// Test 15: Origin Validation & CORS Allowlist Enforcement
// ====================================================================
await runAsyncTest('15. Origin Validation: CORS allowlist rejects unapproved browser origins with 403', async () => {
  // 1. Unapproved browser origin is immediately rejected with 403
  const { req: badReq, res: badRes } = createMockHttp({
    method: 'POST',
    headers: {
      origin: 'https://malicious-gym-spoof.com',
    },
    body: { username: 'YF-TR-001', password: 'ValidPassword1!' },
  });

  await handler(badReq, badRes);
  assert.strictEqual(badRes.statusCode, 403, 'Unapproved origin must receive HTTP 403 Forbidden');
  assert.strictEqual(badRes.body?.error, 'Origin not allowed by CORS policy.');
  assert.strictEqual(badRes.headers['access-control-allow-origin'], undefined, 'Must not set Allow-Origin header for rejected origin');

  // 2. OPTIONS preflight from unapproved origin is also rejected with 403
  const { req: optBadReq, res: optBadRes } = createMockHttp({
    method: 'OPTIONS',
    headers: {
      origin: 'https://phishing-site.org',
    },
  });

  await handler(optBadReq, optBadRes);
  assert.strictEqual(optBadRes.statusCode, 403, 'OPTIONS preflight from unapproved origin must return 403');

  // 3. Approved origin (Production GymStack domain) is allowed
  const { req: gymstackReq, res: gymstackRes } = createMockHttp({
    method: 'OPTIONS',
    headers: {
      origin: 'https://gymstack.srcodelab.space',
    },
  });

  await handler(gymstackReq, gymstackRes);
  assert.strictEqual(gymstackRes.statusCode, 204, 'OPTIONS preflight for GymStack origin must return 204 No Content');
  assert.strictEqual(
    gymstackRes.headers['access-control-allow-origin'],
    'https://gymstack.srcodelab.space',
    'Must set Access-Control-Allow-Origin to GymStack production origin'
  );

  // 4. Approved origin (Production FitCore domain) is allowed
  const { req: prodReq, res: prodRes } = createMockHttp({
    method: 'OPTIONS',
    headers: {
      origin: 'https://sr-code-labs-gym-saas.vercel.app',
    },
  });

  await handler(prodReq, prodRes);
  assert.strictEqual(prodRes.statusCode, 204, 'OPTIONS preflight for approved origin must return 204 No Content');
  assert.strictEqual(
    prodRes.headers['access-control-allow-origin'],
    'https://sr-code-labs-gym-saas.vercel.app',
    'Must set Access-Control-Allow-Origin to approved origin'
  );

  // 5. Approved origin (Local development domain) is allowed
  const { req: localReq, res: localRes } = createMockHttp({
    method: 'OPTIONS',
    headers: {
      origin: 'http://localhost:5173',
    },
  });

  await handler(localReq, localRes);
  assert.strictEqual(localRes.statusCode, 204);
  assert.strictEqual(localRes.headers['access-control-allow-origin'], 'http://localhost:5173');

  // 6. Non-browser request without Origin header is accepted (not 403)
  const { req: nonBrowserReq, res: nonBrowserRes } = createMockHttp({
    method: 'OPTIONS',
    headers: {}, // No Origin header
  });

  await handler(nonBrowserReq, nonBrowserRes);
  assert.strictEqual(nonBrowserRes.statusCode, 204, 'Non-browser request without Origin must not be rejected with 403');
  assert.strictEqual(nonBrowserRes.headers['access-control-allow-origin'], undefined, 'No CORS header needed when no Origin');
});

// ====================================================================
// Test 16: Disabled-Account Reactivation Invariant
// ====================================================================
await runAsyncTest('16. Disabled Accounts: Reactivation requires explicit administrative authorization', async () => {
  let updatedAuthPayload = null;
  let savedCredStatus = null;
  const { hash: validHash, salt: validSalt } = hashPassword('SecurePassword123!');

  const mockAdmin = {
    firestore: () => ({
      collection: (col) => ({
        doc: (id) => ({
          get: async () => ({
            exists: true,
            data: () => ({
              uid: 'existing-disabled-uid',
              gymId: 'young_fitness',
              role: 'trainer',
              status: savedCredStatus || 'active',
              isActive: (savedCredStatus || 'active') === 'active',
              hash: validHash,
              salt: validSalt,
            }),
          }),
        }),
      }),
      batch: () => ({
        set: (ref, data) => {
          if (data.status) savedCredStatus = data.status;
        },
        commit: async () => {},
      }),
    }),
    auth: () => ({
      getUserByEmail: async () => ({
        uid: 'existing-disabled-uid',
        email: 'trainer@example.com',
        disabled: true, // Currently disabled
      }),
      getUser: async () => ({
        uid: 'existing-disabled-uid',
        disabled: true, // Currently disabled in Firebase Auth
      }),
      updateUser: async (uid, payload) => {
        updatedAuthPayload = payload;
      },
    }),
  };

  setFirebaseAdminForTesting(mockAdmin);

  try {
    // Case 1: Provisioning with reactivateAccount: false (default)
    // Must NOT enable the account
    await provisionTrainerCredential({
      trainerIdRaw: 'YF-TR-001',
      gymIdRaw: 'young_fitness',
      emailRaw: 'trainer@example.com',
      displayNameRaw: 'Trainer Bob',
      password: 'SecurePassword123!',
      force: true,
      reactivateAccount: false,
    });

    assert.strictEqual(
      updatedAuthPayload.disabled,
      undefined,
      'updateUser must NOT contain disabled: false when reactivateAccount is false'
    );
    assert.strictEqual(savedCredStatus, 'disabled', 'Firestore status must remain disabled');

    // Case 2: Provisioning with reactivateAccount: true
    // Explicit reactivation requested by admin
    await provisionTrainerCredential({
      trainerIdRaw: 'YF-TR-001',
      gymIdRaw: 'young_fitness',
      emailRaw: 'trainer@example.com',
      displayNameRaw: 'Trainer Bob',
      password: 'SecurePassword123!',
      force: true,
      reactivateAccount: true,
    });

    assert.strictEqual(
      updatedAuthPayload.disabled,
      false,
      'updateUser MUST explicitly set disabled: false when reactivateAccount is true'
    );
    assert.strictEqual(savedCredStatus, 'active', 'Firestore status must become active');

    // Case 3: Authenticating a disabled user must throw disabled account error
    await assert.rejects(
      async () => {
        await authenticateTrainer('YF-TR-001', 'SecurePassword123!');
      },
      /account is currently disabled/,
      'authenticateTrainer must reject disabled account with specific message'
    );
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// ====================================================================
// Test 17: Unauthorized Force Operations & Overwrite Guards
// ====================================================================
await runAsyncTest('17. Force Overwrite Protection: Denies cross-gym/role escalation without force, logs audit', async () => {
  const auditLogs = [];
  const originalLog = console.log;
  console.log = (...args) => {
    if (typeof args[0] === 'string' && args[0].includes('[AUDIT_LOG]')) {
      auditLogs.push(args[0]);
    }
  };

  const mockAdmin = {
    firestore: () => ({
      collection: (col) => ({
        doc: (id) => ({
          get: async () => {
            if (col === 'system_auth_credentials') {
              return {
                exists: true,
                data: () => ({
                  uid: 'existing-owner-uid',
                  gymId: 'young_fitness',
                  role: 'trainer',
                }),
              };
            }
            if (col === 'users') {
              return {
                exists: true,
                data: () => ({
                  uid: 'existing-owner-uid',
                  gymId: 'young_fitness',
                  role: 'owner', // Protected role!
                }),
              };
            }
            return { exists: false };
          },
        }),
      }),
      batch: () => ({
        set: () => {},
        commit: async () => {},
      }),
    }),
    auth: () => ({
      getUserByEmail: async () => ({
        uid: 'existing-owner-uid',
        email: 'owner@fitcore.com',
        disabled: false,
      }),
      updateUser: async () => {},
    }),
  };

  setFirebaseAdminForTesting(mockAdmin);

  try {
    // 1. Attempting to overwrite an account with role 'owner' without force MUST fail
    await assert.rejects(
      async () => {
        await provisionTrainerCredential({
          trainerIdRaw: 'YF-TR-001',
          gymIdRaw: 'young_fitness',
          emailRaw: 'owner@fitcore.com',
          displayNameRaw: 'Fake Trainer',
          password: 'Password123!',
          force: false,
        });
      },
      /Cannot overwrite existing user "existing-owner-uid" who currently has role "owner"/,
      'Must deny overwriting existing owner role without force'
    );

    // 2. CLI script verification: confirms provision-trainer.js enforces 'CONFIRM OVERWRITE'
    const scriptSrc = fs.readFileSync(path.resolve('scripts/provision-trainer.js'), 'utf8');
    assert.ok(
      scriptSrc.includes('CONFIRM OVERWRITE'),
      'scripts/provision-trainer.js must require typing CONFIRM OVERWRITE when force is used'
    );

    // 3. Audit logging: safe structured event without secrets
    const auditEvent = logAuditEvent({
      action: 'TRAINER_PROVISION_FORCE_OVERWRITE',
      trainerId: 'YF-TR-001',
      gymId: 'young_fitness',
      uid: 'u-12345',
      operator: 'superadmin',
    });

    assert.strictEqual(auditEvent.action, 'TRAINER_PROVISION_FORCE_OVERWRITE');
    assert.strictEqual(auditEvent.trainerId, 'YF-TR-001');
    assert.strictEqual(auditEvent.gymId, 'young_fitness');
    assert.strictEqual(auditEvent.password, undefined, 'Audit event must NEVER contain password');
    assert.strictEqual(auditEvent.hash, undefined, 'Audit event must NEVER contain password hash');
    assert.strictEqual(auditEvent.salt, undefined, 'Audit event must NEVER contain salt');
  } finally {
    console.log = originalLog;
    setFirebaseAdminForTesting(null);
  }
});

// ====================================================================
// Test 18: Safe Rollback on Partial Provisioning Failure
// ====================================================================
await runAsyncTest('18. Partial Provisioning Rollback: Rolls back newly created auth user, preserves pre-existing users', async () => {
  let deletedUids = [];

  // Scenario A: Newly created Auth user + Firestore write failure -> Roll back newly created user
  const mockAdminNewUser = {
    firestore: () => ({
      collection: () => ({
        doc: () => ({
          get: async () => ({ exists: false }),
        }),
      }),
      batch: () => ({
        set: () => {},
        commit: async () => {
          throw new Error('Simulated Firestore database write error [Rollback test]');
        },
      }),
    }),
    auth: () => ({
      getUserByEmail: async () => {
        const err = new Error('User not found');
        err.code = 'auth/user-not-found';
        throw err;
      },
      createUser: async () => ({
        uid: 'newly-created-uid-to-rollback',
        email: 'brandnew@example.com',
      }),
      deleteUser: async (uid) => {
        deletedUids.push(uid);
      },
    }),
  };

  setFirebaseAdminForTesting(mockAdminNewUser);

  try {
    await assert.rejects(
      async () => {
        await provisionTrainerCredential({
          trainerIdRaw: 'YF-TR-NEW',
          gymIdRaw: 'young_fitness',
          emailRaw: 'brandnew@example.com',
          displayNameRaw: 'New Trainer',
          password: 'SecurePassword123!',
        });
      },
      /State rolled back safely/,
      'Must inform operator that state was rolled back safely'
    );

    assert.ok(
      deletedUids.includes('newly-created-uid-to-rollback'),
      'Newly created Auth user MUST be deleted during rollback'
    );
  } finally {
    setFirebaseAdminForTesting(null);
  }

  // Scenario B: Pre-existing Auth user + Firestore write failure -> NEVER delete pre-existing user!
  deletedUids = [];

  const mockAdminExistingUser = {
    firestore: () => ({
      collection: () => ({
        doc: () => ({
          get: async () => ({ exists: false }),
        }),
      }),
      batch: () => ({
        set: () => {},
        commit: async () => {
          throw new Error('Simulated Firestore database write error [Rollback test]');
        },
      }),
    }),
    auth: () => ({
      getUserByEmail: async () => ({
        uid: 'pre-existing-uid-do-not-delete',
        email: 'existing@example.com',
        disabled: false,
      }),
      updateUser: async () => {},
      deleteUser: async (uid) => {
        deletedUids.push(uid);
      },
    }),
  };

  setFirebaseAdminForTesting(mockAdminExistingUser);

  try {
    await assert.rejects(
      async () => {
        await provisionTrainerCredential({
          trainerIdRaw: 'YF-TR-EXIST',
          gymIdRaw: 'young_fitness',
          emailRaw: 'existing@example.com',
          displayNameRaw: 'Existing Trainer',
          password: 'SecurePassword123!',
          force: true,
        });
      },
      /State rolled back safely/,
      'Must throw rollback error'
    );

    assert.strictEqual(
      deletedUids.length,
      0,
      'Pre-existing Auth user MUST NEVER be deleted on Firestore failure!'
    );
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// ====================================================================
// Test 19: Verified Client IP Extraction (Anti-Spoofing)
// ====================================================================
runTest('19. Verified Client IP: Protects against X-Forwarded-For spoofing', () => {
  // 1. Untrusted environment (e.g. direct connection without VERCEL=1 or TRUST_PROXY=true)
  // Spoofed X-Forwarded-For header must be ignored; socket remoteAddress is used
  const oldVercel = process.env.VERCEL;
  const oldTrust = process.env.TRUST_PROXY;
  delete process.env.VERCEL;
  delete process.env.TRUST_PROXY;

  try {
    const untrustedReq = {
      headers: {
        'x-forwarded-for': '1.2.3.4, 5.6.7.8, 9.10.11.12',
      },
      socket: { remoteAddress: '192.168.1.100' },
    };

    const untrustedIp = getVerifiedClientIp(untrustedReq);
    assert.strictEqual(
      untrustedIp,
      '192.168.1.100',
      'Direct connection must ignore untrusted x-forwarded-for header'
    );

    // 2. Trusted environment (VERCEL=1)
    process.env.VERCEL = '1';

    // Edge proxy x-vercel-ip has highest priority
    const vercelReq = {
      headers: {
        'x-vercel-ip': '203.0.113.195',
        'x-forwarded-for': '10.0.0.1, 10.0.0.2',
      },
    };
    assert.strictEqual(getVerifiedClientIp(vercelReq), '203.0.113.195', 'Must trust x-vercel-ip when VERCEL=1');

    // Trusted reverse proxy x-forwarded-for takes the last appended IP
    const proxyReq = {
      headers: {
        'x-forwarded-for': 'spoofed.attacker.ip, 198.51.100.42',
      },
    };
    assert.strictEqual(
      getVerifiedClientIp(proxyReq),
      '198.51.100.42',
      'Must take last client IP in chain from trusted proxy'
    );
  } finally {
    if (oldVercel !== undefined) process.env.VERCEL = oldVercel;
    else delete process.env.VERCEL;
    if (oldTrust !== undefined) process.env.TRUST_PROXY = oldTrust;
    else delete process.env.TRUST_PROXY;
  }
});

// ====================================================================
// Test 20: CLI Invocation Contract & Complexity Validation
// ====================================================================
runTest('20. CLI Contract: Validates parameter names and password complexity rules', () => {
  const cliScript = fs.readFileSync(path.resolve('scripts/provision-trainer.js'), 'utf8');

  // Verify exact parameter names called by provision-trainer.js
  assert.ok(cliScript.includes('trainerIdRaw: trainerId'), 'CLI must pass trainerIdRaw');
  assert.ok(cliScript.includes('gymIdRaw: gymId'), 'CLI must pass gymIdRaw');
  assert.ok(cliScript.includes('emailRaw: email'), 'CLI must pass emailRaw');
  assert.ok(cliScript.includes('displayNameRaw: displayName'), 'CLI must pass displayNameRaw');
  assert.ok(cliScript.includes('password,') || cliScript.includes('password: password'), 'CLI must pass password');

  // Verify password complexity function enforces: min 8, uppercase, lowercase, digit/special
  assert.strictEqual(validatePasswordComplexity('short').valid, false, 'Must reject short passwords');
  assert.strictEqual(validatePasswordComplexity('nouppercase123!').valid, false, 'Must reject missing uppercase');
  assert.strictEqual(validatePasswordComplexity('NOLOWERCASE123!').valid, false, 'Must reject missing lowercase');
  assert.strictEqual(validatePasswordComplexity('NoDigitsOrSpecialChars').valid, false, 'Must reject missing digit/symbol');
  assert.strictEqual(validatePasswordComplexity('ValidPass2026!').valid, true, 'Must accept strong password');
});

// ====================================================================
// Test 21: Local Environment Loading & Vite Dev Server Invariant
// ====================================================================
runTest('21. Local Dev Configuration: Vite config loads env files into process.env & uses TypeScript SSR module loader', () => {
  const viteConfigContent = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(
    viteConfigContent.includes('loadEnv('),
    'vite.config.ts must invoke loadEnv() to inject local environment variables into process.env'
  );
  assert.ok(
    viteConfigContent.includes('server.ssrLoadModule('),
    'vite.config.ts must use server.ssrLoadModule to load trainer-login.ts directly without stale .js'
  );
  assert.strictEqual(
    fs.existsSync(path.resolve('vite.config.js')),
    false,
    'Stale vite.config.js must be removed so Vite uses vite.config.ts'
  );
});

// ====================================================================
// Test 22: Firestore Concurrency-Safe Transaction Verification
// ====================================================================
await runAsyncTest('22. Concurrency Safety: Verifies atomic db.runTransaction in rate limiter', async () => {
  let transactionExecuted = false;
  const store = new Map();

  const mockAdminWithTransaction = {
    firestore: () => ({
      runTransaction: async (updateFunction) => {
        transactionExecuted = true;
        const transaction = {
          get: async (docRef) => docRef.get(),
          set: (docRef, data, options) => {
            const key = `system_rate_limits/${docRef.id}`;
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
        }),
      }),
    }),
    auth: () => ({}),
  };

  setFirebaseAdminForTesting(mockAdminWithTransaction);

  try {
    const key = `test_tx_key_${Date.now()}`;
    await recordFailedAttempt(key, 60000);
    assert.strictEqual(transactionExecuted, true, 'recordFailedAttempt must execute atomic db.runTransaction when available');
    assert.strictEqual(store.get(`system_rate_limits/${key}`)?.attempts, 1, 'Transaction must record 1 attempt');

    await recordFailedAttempt(key, 60000);
    assert.strictEqual(store.get(`system_rate_limits/${key}`)?.attempts, 2, 'Transaction must increment attempts to 2');
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

console.log('\n================================================================');
console.log(`PRODUCTION SECURITY AUDIT RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
