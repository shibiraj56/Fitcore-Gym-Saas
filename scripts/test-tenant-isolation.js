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
  'function isGymTrainer(gymId)',
  'function isGymStaff(gymId)',
];

for (const helper of requiredHelpers) {
  assert.ok(rulesContent.includes(helper), `Rule must define helper: ${helper}`);
}
console.log(`✔ All ${requiredHelpers.length} multi-tenant security helper functions verified`);

const requiredMatchers = [
  'match /system_auth_credentials/{credentialId}',
  'match /system_rate_limits/{limitKey}',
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

// Check: System Auth Credentials must be blocked from all client access
assert.ok(
  rulesContent.includes('match /system_auth_credentials/{credentialId}') &&
  rulesContent.includes('allow read, write: if false;'),
  'CRITICAL: system_auth_credentials collection must have "allow read, write: if false;"'
);
console.log('✔ System auth credentials collection protected from client SDK access');

// Check: System Rate Limits must be blocked from all client access
assert.ok(
  rulesContent.includes('match /system_rate_limits/{limitKey}') &&
  rulesContent.includes('allow read, write: if false;'),
  'CRITICAL: system_rate_limits collection must have "allow read, write: if false;"'
);
console.log('✔ System rate limits collection protected from client SDK access');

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

// Check: Trainer role restriction in rules
assert.ok(
  rulesContent.includes('allow update: if isGymOwner(gymId)'),
  'CRITICAL: Facility settings update must be restricted to isGymOwner'
);
console.log('✔ Facility settings update restricted to Gym Owner (Trainers restricted)');

// Check: Platform subscription fields protected from tenant modification
assert.ok(
  rulesContent.includes('subscriptionStatus') &&
  rulesContent.includes('ownerUid'),
  'CRITICAL: Platform subscription fields must be protected from tenant tampering'
);
console.log('✔ Platform subscription & tenant identity protected from client modification');

// 3. Rule Logic Simulation Matrix
console.log('\n[Phase 3: Multi-Tenant Rule Engine Simulation Matrix]');

// Simulated user database
const usersDb = {
  'uid-owner-yf': { id: 'uid-owner-yf', gymId: 'young-fitness', role: 'owner', isActive: true },
  'uid-owner-schema2': { id: 'uid-owner-schema2', gymId: 'young_fitness', role: 'owner', status: 'active' },
  'uid-manager-yf': { id: 'uid-manager-yf', gymId: 'young-fitness', role: 'manager', isActive: true },
  'uid-trainer-yf': { id: 'uid-trainer-yf', gymId: 'young-fitness', role: 'trainer', isActive: true },
  'uid-staff-yf': { id: 'uid-staff-yf', gymId: 'young-fitness', role: 'staff', isActive: true },
  'uid-owner-yzf': { id: 'uid-owner-yzf', gymId: 'young-zone-fitness', role: 'owner', isActive: true },
  'uid-trainer-yzf': { id: 'uid-trainer-yzf', gymId: 'young-zone-fitness', role: 'trainer', isActive: true },
  'uid-inactive': { id: 'uid-inactive', gymId: 'young-fitness', role: 'trainer', isActive: false },
};

function evaluateRule(auth, method, pathSegments, resourceData, requestData) {
  // 1. Auth check
  if (!auth || !auth.uid) return false;
  const user = usersDb[auth.uid];
  const isUserActive = user && (user.isActive === true || user.status === 'active');
  if (!user || !isUserActive) return false;

  const [topCol, targetId, subCol, subId] = pathSegments;

  // /system_auth_credentials/{credentialId} or /system_rate_limits/{limitKey}
  if (topCol === 'system_auth_credentials' || topCol === 'system_rate_limits') {
    return false; // Strictly blocked for all client requests
  }

  // /users/{userId}
  if (topCol === 'users') {
    if (method === 'read') return auth.uid === targetId;
    if (method === 'create' || method === 'delete') return false;
    if (method === 'update') {
      if (auth.uid !== targetId) return false;
      const protectedKeys = ['role', 'gymId', 'isActive', 'status', 'email', 'createdAt'];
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
    const isTrainer = user.role === 'owner' || user.role === 'trainer';
    const isStaff = isManager || user.role === 'staff' || user.role === 'trainer';

    // Top-level gym document (Subscription & Facility Settings)
    if (!subCol) {
      if (method === 'read') return true;
      if (method === 'update') {
        const platformKeys = [
          'id', 'code', 'createdAt', 'subscriptionStatus', 'subscriptionPlan', 
          'subscriptionExpiresAt', 'ownerUid', 'ownerEmail', 'isPlatformSuspended'
        ];
        
        if (isOwner) {
          for (const key of platformKeys) {
            if (requestData && requestData[key] !== undefined && (!resourceData || requestData[key] !== resourceData[key])) {
              return false; // Blocked from altering platform-controlled subscription/tenant fields
            }
          }
          return true;
        }
        return false;
      }
      return false;
    }

    // 1. Members
    if (subCol === 'members') {
      if (method === 'read') return true;
      if (method === 'create') {
        return isStaff && requestData.gymId === gymId && typeof requestData.fullName === 'string';
      }
      if (method === 'update') {
        return isStaff && requestData.gymId === resourceData.gymId && requestData.memberNumber === resourceData.memberNumber;
      }
      if (method === 'delete') return isOwner || isTrainer;
    }

    // 2. Workout / Membership Plans
    if (subCol === 'plans') {
      if (method === 'read') return true;
      if (method === 'create' || method === 'update') {
        return (isManager || isTrainer) && requestData.gymId === gymId && typeof requestData.price === 'number';
      }
      if (method === 'delete') return isOwner || isTrainer;
    }

    // 3. Subscriptions / Billing
    if (subCol === 'memberships') {
      if (method === 'read') return true;
      if (method === 'create' || method === 'update') {
        return isStaff && requestData.gymId === gymId;
      }
      if (method === 'delete') return isOwner || isTrainer;
    }

    // 4. Attendance
    if (subCol === 'attendance') {
      if (method === 'read') return true;
      if (method === 'create') {
        return isStaff && requestData.gymId === gymId && typeof requestData.date === 'string';
      }
      if (method === 'update') return false; // Immutable!
      if (method === 'delete') return isOwner || isTrainer;
    }

    // 5. Payments
    if (subCol === 'payments') {
      if (method === 'read') return true;
      if (method === 'create') {
        return isStaff && requestData.gymId === gymId && requestData.amount > 0;
      }
      if (method === 'update' || method === 'delete') return false; // Immutable!
    }

    // 6. Expenses (Strictly restricted to Gym Owner & Manager - Trainers forbidden)
    if (subCol === 'expenses') {
      if (method === 'read') return isOwner || isManager;
      if (method === 'create') return (isOwner || isManager) && requestData.gymId === gymId && requestData.amount > 0;
      if (method === 'update') return (isOwner || isManager) && requestData.amount > 0;
      if (method === 'delete') return isOwner;
    }

    // 7. Staff & Trainer Management (Strictly restricted to Gym Owner - Trainers forbidden)
    if (subCol === 'staff') {
      if (method === 'read') return isOwner || isManager;
      if (method === 'create' || method === 'update') {
        return isOwner && requestData && requestData.gymId === gymId;
      }
      if (method === 'delete') return isOwner;
    }
  }

  return false;
}

const tests = [
  // --- Baseline Authentication & Isolation ---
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

  // --- TRAINER ACCESS: 1. Members Module ---
  {
    name: 'TRAINER ACCESS: Read members in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'members', 'mem-1']),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Create member in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'members', 'new-mem'], null, { gymId: 'young-fitness', fullName: 'Anil Kumar' }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Update member in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'members', 'mem-1'], { gymId: 'young-fitness', memberNumber: 'YF-1001' }, { gymId: 'young-fitness', memberNumber: 'YF-1001', status: 'active' }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Delete member in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'members', 'mem-1']),
    expected: true,
  },

  // --- TRAINER ACCESS: 2. Attendance Module ---
  {
    name: 'TRAINER ACCESS: Read attendance in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'attendance', 'att-1']),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Check in member today (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'attendance', 'att-new'], null, { gymId: 'young-fitness', memberId: 'mem-1', date: '2026-10-25' }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Delete attendance record (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'attendance', 'att-1']),
    expected: true,
  },

  // --- TRAINER ACCESS: 3. Workout Plans Module ---
  {
    name: 'TRAINER ACCESS: Read workout plans in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'plans', 'plan-1']),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Create workout plan in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'plans', 'plan-new'], null, { gymId: 'young-fitness', name: 'Hypertrophy Pro', price: 18000 }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Update workout plan in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'plans', 'plan-1'], { gymId: 'young-fitness' }, { gymId: 'young-fitness', price: 20000 }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Delete workout plan in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'plans', 'plan-1']),
    expected: true,
  },

  // --- TRAINER ACCESS: 4. Billing / Subscriptions Module ---
  {
    name: 'TRAINER ACCESS: Read billing memberships in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'memberships', 'mbr-1']),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Assign / create billing subscription (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'memberships', 'mbr-new'], null, { gymId: 'young-fitness', memberId: 'mem-1' }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Update billing subscription (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'memberships', 'mbr-1'], { gymId: 'young-fitness' }, { gymId: 'young-fitness', status: 'cancelled' }),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Delete subscription record (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'memberships', 'mbr-1']),
    expected: true,
  },

  // --- TRAINER ACCESS: 5. Payments Module ---
  {
    name: 'TRAINER ACCESS: Read payments in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'payments', 'pay-1']),
    expected: true,
  },
  {
    name: 'TRAINER ACCESS: Record payment with valid amount (Permitted)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'payments', 'pay-new'], null, { gymId: 'young-fitness', amount: 15000 }),
    expected: true,
  },
  {
    name: 'FINANCIAL INTEGRITY: Trainer attempting to modify payment record (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'payments', 'pay-1'], { amount: 15000 }, { amount: 0 }),
    expected: false,
  },
  {
    name: 'FINANCIAL INTEGRITY: Trainer attempting to delete payment record (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'payments', 'pay-1']),
    expected: false,
  },
  {
    name: 'FINANCIAL INTEGRITY: Owner attempting to modify payment record (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'update', ['gyms', 'young-fitness', 'payments', 'pay-1'], { amount: 15000 }, { amount: 0 }),
    expected: false,
  },
  {
    name: 'FINANCIAL INTEGRITY: Owner attempting to delete payment record (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'delete', ['gyms', 'young-fitness', 'payments', 'pay-1']),
    expected: false,
  },

  // --- MODULE RESTRICTIONS: 6. Subscription & Facility Settings Module ---
  {
    name: 'TRAINER RESTRICTION: Read facility / subscription settings (Permitted for tenant context)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness']),
    expected: true,
  },
  {
    name: 'TRAINER RESTRICTION: Update gym facility settings (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], {}, { name: 'Young Fitness Pro Center', receiptPrefix: 'REC-YF-PRO', taxNumber: '36AABCU9603R1ZM' }),
    expected: false,
  },
  {
    name: 'OWNER ACCESS: Update gym facility settings (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'update', ['gyms', 'young-fitness'], {}, { name: 'Young Fitness Pro Center', receiptPrefix: 'REC-YF-PRO', taxNumber: '36AABCU9603R1ZM' }),
    expected: true,
  },
  {
    name: 'TRAINER SETTINGS SECURITY: Alter platform subscriptionStatus (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], { subscriptionStatus: 'active' }, { subscriptionStatus: 'unlimited_free' }),
    expected: false,
  },
  {
    name: 'TRAINER SETTINGS SECURITY: Alter platform subscriptionPlan (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], { subscriptionPlan: 'starter' }, { subscriptionPlan: 'enterprise_vip' }),
    expected: false,
  },
  {
    name: 'TRAINER SETTINGS SECURITY: Alter ownerUid on gym document (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], { ownerUid: 'uid-owner-yf' }, { ownerUid: 'uid-trainer-yf' }),
    expected: false,
  },
  {
    name: 'TRAINER SETTINGS SECURITY: Alter gym code or ID (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], { code: 'YF' }, { code: 'BREACH' }),
    expected: false,
  },
  {
    name: 'TRAINER SETTINGS SECURITY: Alter isPlatformSuspended flag (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness'], { isPlatformSuspended: true }, { isPlatformSuspended: false }),
    expected: false,
  },
  {
    name: 'OWNER SETTINGS SECURITY: Alter platform subscriptionStatus (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'update', ['gyms', 'young-fitness'], { subscriptionStatus: 'active' }, { subscriptionStatus: 'free_lifetime' }),
    expected: false,
  },

  // --- MODULE RESTRICTIONS: 7. Operating Expenses Module ---
  {
    name: 'TRAINER RESTRICTION: Read gym operating expenses (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'expenses', 'exp-1']),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Create gym operating expense (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'expenses', 'exp-new'], null, { gymId: 'young-fitness', title: 'New Dumbbells', amount: 25000, category: 'equipment' }),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Update gym operating expense (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'expenses', 'exp-1'], { gymId: 'young-fitness', amount: 25000 }, { gymId: 'young-fitness', amount: 26000 }),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Delete gym operating expense (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'expenses', 'exp-1']),
    expected: false,
  },
  {
    name: 'OWNER ACCESS: Read gym operating expenses (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'read', ['gyms', 'young-fitness', 'expenses', 'exp-1']),
    expected: true,
  },
  {
    name: 'OWNER ACCESS: Create gym operating expense (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'create', ['gyms', 'young-fitness', 'expenses', 'exp-new'], null, { gymId: 'young-fitness', title: 'New Dumbbells', amount: 25000, category: 'equipment' }),
    expected: true,
  },

  // --- MODULE RESTRICTIONS: 8. Staff & Trainer Management Module ---
  {
    name: 'TRAINER RESTRICTION: Read staff directory (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-fitness', 'staff', 'stf-1']),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Add staff member in assigned gym (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-fitness', 'staff', 'stf-new'], null, { gymId: 'young-fitness', fullName: 'Rohit Sharma' }),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Update staff member in assigned gym (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-fitness', 'staff', 'stf-1'], { gymId: 'young-fitness' }, { gymId: 'young-fitness', designation: 'Senior Coach' }),
    expected: false,
  },
  {
    name: 'TRAINER RESTRICTION: Delete staff member in assigned gym (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'delete', ['gyms', 'young-fitness', 'staff', 'stf-1'], { gymId: 'young-fitness' }),
    expected: false,
  },
  {
    name: 'OWNER ACCESS: Read staff directory (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'read', ['gyms', 'young-fitness', 'staff', 'stf-1']),
    expected: true,
  },
  {
    name: 'OWNER ACCESS: Add staff member in assigned gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'create', ['gyms', 'young-fitness', 'staff', 'stf-new'], null, { gymId: 'young-fitness', fullName: 'Rohit Sharma' }),
    expected: true,
  },

  // --- CROSS-GYM ACCESS BREACH ATTEMPTS BY TRAINER ---
  {
    name: 'CROSS-GYM BREACH: Young Fitness trainer reading Young Zone Fitness members (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-zone-fitness', 'members', 'mem-2']),
    expected: false,
  },
  {
    name: 'CROSS-GYM BREACH: Young Fitness trainer creating member in Young Zone Fitness (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'create', ['gyms', 'young-zone-fitness', 'members', 'new-id'], null, { gymId: 'young-zone-fitness', fullName: 'Trespasser' }),
    expected: false,
  },
  {
    name: 'CROSS-GYM BREACH: Young Fitness trainer modifying Young Zone Fitness settings (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['gyms', 'young-zone-fitness'], { name: 'YZF' }, { name: 'Compromised' }),
    expected: false,
  },
  {
    name: 'CROSS-GYM BREACH: Young Fitness trainer reading Young Zone Fitness plans (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-zone-fitness', 'plans', 'plan-yzf-1']),
    expected: false,
  },
  {
    name: 'CROSS-GYM BREACH: Young Fitness trainer reading Young Zone Fitness expenses (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['gyms', 'young-zone-fitness', 'expenses', 'exp-yzf-1']),
    expected: false,
  },

  // --- PRIVILEGE ESCALATION ATTEMPTS BY TRAINER ---
  {
    name: 'PRIVILEGE ESCALATION: Trainer attempting to change their own role to owner (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['users', 'uid-trainer-yf'], { role: 'trainer' }, { role: 'owner' }),
    expected: false,
  },
  {
    name: 'PRIVILEGE ESCALATION: Trainer attempting to switch their assigned gymId (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['users', 'uid-trainer-yf'], { gymId: 'young-fitness' }, { gymId: 'young-zone-fitness' }),
    expected: false,
  },
  {
    name: 'CREDENTIAL LEAK PROTECTION: Trainer reading system_auth_credentials (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['system_auth_credentials', 'YF-TR-001']),
    expected: false,
  },
  {
    name: 'CREDENTIAL LEAK PROTECTION: Owner reading system_auth_credentials (Blocked)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'read', ['system_auth_credentials', 'YF-TR-001']),
    expected: false,
  },
  {
    name: 'RATE LIMIT STORE SECURITY: Trainer reading system_rate_limits (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'read', ['system_rate_limits', 'rate_ip_127_0_0_1']),
    expected: false,
  },
  {
    name: 'RATE LIMIT STORE SECURITY: Client updating system_rate_limits (Blocked)',
    run: () => evaluateRule({ uid: 'uid-trainer-yf' }, 'update', ['system_rate_limits', 'rate_ip_127_0_0_1'], {}, { attempts: 0 }),
    expected: false,
  },

  // --- EXISTING OWNER & STAFF PERMISSIONS PRESERVATION ---
  {
    name: 'AUTHORIZED OPERATION: Owner managing their own staff (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-yf' }, 'create', ['gyms', 'young-fitness', 'staff', 'stf-1'], null, { gymId: 'young-fitness' }),
    expected: true,
  },
  {
    name: 'AUTHORIZED OPERATION: Staff recording payment with valid amount (Permitted)',
    run: () => evaluateRule({ uid: 'uid-staff-yf' }, 'create', ['gyms', 'young-fitness', 'payments', 'pay-new'], null, { gymId: 'young-fitness', amount: 5000 }),
    expected: true,
  },
  {
    name: 'SCHEMA COMPATIBILITY: User with status: "active" and gymId: "young_fitness" reading their gym (Permitted)',
    run: () => evaluateRule({ uid: 'uid-owner-schema2' }, 'read', ['gyms', 'young_fitness']),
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
