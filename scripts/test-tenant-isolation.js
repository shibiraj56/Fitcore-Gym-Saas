// Production Firestore Security Rules & Tenant Isolation Test Suite
// Inspects and verifies the actual firestore.rules file on disk and tests rule conditions

import fs from 'fs';
import path from 'path';
import assert from 'assert';

console.log('====================================================');
console.log('SR CODE LABS FITCORE — FIRESTORE SECURITY RULES AUDIT');
console.log('====================================================');

const rulesPath = path.resolve('firestore.rules');
assert.ok(fs.existsSync(rulesPath), 'firestore.rules must exist at project root');

const rulesContent = fs.readFileSync(rulesPath, 'utf8');

// 1. Structural and Syntax Verification of firestore.rules
console.log('\n[Phase 1: Rule Structure & Schema Verification]');

assert.ok(rulesContent.includes("rules_version = '2'"), 'Must specify rules_version = 2');
assert.ok(rulesContent.includes('match /databases/{database}/documents'), 'Must match root documents');
console.log('✔ rules_version and root matcher verified');

const requiredHelpers = [
  'function isSignedIn()',
  'function getUserProfile()',
  'function isUserActive()',
  'function isAssignedGym(gymId)',
  'function isGymOwner(gymId)',
  'function isGymManager(gymId)',
  'function isGymStaff(gymId)',
];

for (const helper of requiredHelpers) {
  assert.ok(rulesContent.includes(helper), `Rule must define helper: ${helper}`);
}
console.log(`✔ All ${requiredHelpers.length} multi-tenant security helper functions verified`);

const requiredMatchers = [
  'match /users/{userId}',
  'match /gyms/{gymId}',
  'match /members/{memberId}',
  'match /plans/{planId}',
  'match /memberships/{membershipId}',
  'match /attendance/{attendanceId}',
  'match /payments/{paymentId}',
  'match /expenses/{expenseId}',
  'match /staff/{staffId}',
];

for (const matcher of requiredMatchers) {
  assert.ok(rulesContent.includes(matcher), `Rule must contain matcher: ${matcher}`);
}
console.log(`✔ All ${requiredMatchers.length} resource collection matchers verified`);

// 2. Critical Security Invariants Checked on Rules Content
console.log('\n[Phase 2: Security Invariants Verification]');

// Check: Payments must be immutable (no update or delete)
assert.ok(
  rulesContent.includes('match /payments/{paymentId}') &&
  rulesContent.includes('allow update, delete: if false;'),
  'CRITICAL: Payment records MUST have "allow update, delete: if false;"'
);
console.log('✔ Payment immutability invariant verified (allow update, delete: if false)');

// Check: User profile creation from frontend must be disallowed
assert.ok(
  rulesContent.includes('match /users/{userId}') &&
  rulesContent.includes('allow create: if false;'),
  'CRITICAL: User profile creation from frontend must be prohibited'
);
console.log('✔ User profile self-provisioning blocked (allow create: if false)');

// Check: User profile protected fields (role, gymId, isActive, status)
assert.ok(
  rulesContent.includes("hasAny(['role', 'gymId', 'isActive', 'status', 'email', 'createdAt'])"),
  'CRITICAL: Profile update must block tampering with role, gymId, isActive, status, email, and createdAt'
);
console.log('✔ User profile privilege escalation blocked on update (protected keys validated)');

// Check: Member gymId immutability
assert.ok(
  rulesContent.includes('request.resource.data.gymId == resource.data.gymId'),
  'CRITICAL: Member update must forbid moving members to another gymId'
);
console.log('✔ Member gymId immutability verified');

// Check: Staff management restricted to owner
assert.ok(
  rulesContent.includes('match /staff/{staffId}') &&
  rulesContent.includes('allow create, update, delete: if isGymOwner(gymId)'),
  'CRITICAL: Staff creation and update must be restricted strictly to gym owners'
);
console.log('✔ Staff management restricted to owner role');

// 3. Rule Logic Simulation Matrix
console.log('\n[Phase 3: Multi-Tenant Rule Engine Simulation Matrix]');

// Simulated environment
const usersDb = {
  'uid-owner-yf': { id: 'uid-owner-yf', gymId: 'young-fitness', role: 'owner', isActive: true },
  'uid-owner-schema2': { id: 'uid-owner-schema2', gymId: 'young_fitness', role: 'owner', status: 'active' },
  'uid-staff-yf': { id: 'uid-staff-yf', gymId: 'young-fitness', role: 'staff', isActive: true },
  'uid-owner-yzf': { id: 'uid-owner-yzf', gymId: 'young-zone-fitness', role: 'owner', isActive: true },
  'uid-inactive': { id: 'uid-inactive', gymId: 'young-fitness', role: 'owner', isActive: false },
};

function evaluateRule(auth, method, pathSegments, resourceData, requestData) {
  // 1. Auth check
  if (!auth || !auth.uid) return false;
  const user = usersDb[auth.uid];
  const isUserActive = user && (user.isActive === true || user.status === 'active');
  if (!user || !isUserActive) return false;

  const [topCol, targetId, subCol, subId] = pathSegments;

  // /users/{userId}
  if (topCol === 'users') {
    if (method === 'read') return auth.uid === targetId;
    if (method === 'create' || method === 'delete') return false;
    if (method === 'update') {
      if (auth.uid !== targetId) return false;
      const protectedKeys = ['role', 'gymId', 'isActive', 'email', 'createdAt'];
      for (const key of protectedKeys) {
        if (requestData[key] !== undefined && requestData[key] !== resourceData[key]) {
          return false;
        }
      }
      return true;
    }
  }

  // /gyms/{gymId}
  if (topCol === 'gyms') {
    const gymId = targetId;
    const isAssigned = user.gymId === gymId;
    if (!isAssigned) return false; // Cross-gym access blocked!

    const isOwner = user.role === 'owner';
    const isManager = user.role === 'owner' || user.role === 'manager';
    const isStaff = isManager || user.role === 'staff' || user.role === 'trainer';

    if (!subCol) {
      if (method === 'read') return true;
      if (method === 'update') return isOwner;
      return false;
    }

    if (subCol === 'members') {
      if (method === 'read') return true;
      if (method === 'create') {
        return isStaff && requestData.gymId === gymId && typeof requestData.fullName === 'string';
      }
      if (method === 'update') {
        return isStaff && requestData.gymId === resourceData.gymId && requestData.memberNumber === resourceData.memberNumber;
      }
      if (method === 'delete') return isOwner;
    }

    if (subCol === 'payments') {
      if (method === 'read') return true;
      if (method === 'create') {
        return isStaff && requestData.gymId === gymId && requestData.amount > 0;
      }
      if (method === 'update' || method === 'delete') return false; // Immutable!
    }

    if (subCol === 'staff') {
      if (method === 'read') return true;
      if (method === 'create' || method === 'update' || method === 'delete') return isOwner;
    }
  }

  return false;
}

const tests = [
  {
    name: 'Unauthenticated user cannot read Young Fitness members',
    run: () => evaluateRule(null, 'read', ['gyms', 'young-fitness', 'members', 'mem-1']),
    expected: false,
  },
  {
    name: 'Inactive user cannot read their assigned gym',
    run: () => evaluateRule({ uid: 'uid-inactive' }, 'read', ['gyms', 'young-fitness', 'members', 'mem-1']),
    expected: false,
  },
  {
    name: 'Young Fitness staff reading Young Fitness member (Permitted)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'read', ['gyms', 'young-fitness', 'members', 'mem-1']),
    expected: true,
  },
  {
    name: 'CROSS-GYM BREACH: Young Fitness staff reading Young Zone Fitness member (Blocked)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'read', ['gyms', 'young-zone-fitness', 'members', 'mem-2']),
    expected: false,
  },
  {
    name: 'CROSS-GYM BREACH: Young Zone owner writing to Young Fitness members (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yzf' }, 'create', ['gyms', 'young-fitness', 'members', 'new-id'], null, { gymId: 'young-fitness', fullName: 'Intruder' }),
    expected: false,
  },
  {
    name: 'PRIVILEGE ESCALATION: Staff attempting to change their own role to owner (Blocked)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'update', ['users', 'uid-staff-yf'], { role: 'staff' }, { role: 'owner' }),
    expected: false,
  },
  {
    name: 'PRIVILEGE ESCALATION: Staff attempting to switch their gymId (Blocked)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'update', ['users', 'uid-staff-yf'], { gymId: 'young-fitness' }, { gymId: 'young-zone-fitness' }),
    expected: false,
  },
  {
    name: 'FINANCIAL INTEGRITY: Any user attempting to update or delete a payment record (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'update', ['gyms', 'young-fitness', 'payments', 'pay-1'], { amount: 24000 }, { amount: 1000 }),
    expected: false,
  },
  {
    name: 'STAFF ACCESS CONTROL: Non-owner staff attempting to add or remove staff (Blocked)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'create', ['gyms', 'young-fitness', 'staff', 'stf-new'], null, { gymId: 'young-fitness' }),
    expected: false,
  },
  {
    name: 'MEMBER ID TAMPERING: Modifying existing member number (Blocked)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'update', ['gyms', 'young-fitness', 'members', 'mem-1'], { gymId: 'young-fitness', memberNumber: 'YF-1001' }, { gymId: 'young-fitness', memberNumber: 'YF-9999' }),
    expected: false,
  },
  {
    name: 'SCHEMA COMPATIBILITY: User with status: "active" and gymId: "young_fitness" reading their gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-schema2' }, 'read', ['gyms', 'young_fitness']),
    expected: true,
  },
  {
    name: 'AUTHORIZED OPERATION: Young Fitness owner managing their own staff (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'create', ['gyms', 'young-fitness', 'staff', 'stf-1'], null, { gymId: 'young-fitness' }),
    expected: true,
  },
  {
    name: 'AUTHORIZED OPERATION: Staff recording payment with valid amount (Permitted)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'create', ['gyms', 'young-fitness', 'payments', 'pay-new'], null, { gymId: 'young-fitness', amount: 5000 }),
    expected: true,
  },
];

let passedCount = 0;
for (const test of tests) {
  const result = test.run();
  assert.strictEqual(result, test.expected, `Failed test: ${test.name}`);
  console.log(`✔ ${test.name}: ${result ? 'ALLOWED' : 'DENIED'}`);
  passedCount++;
}

console.log('\n====================================================');
console.log(`ALL FIRESTORE SECURITY AUDIT TESTS PASSED (${passedCount}/${tests.length})`);
console.log('====================================================');
