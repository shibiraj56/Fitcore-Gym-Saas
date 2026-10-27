/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Member Joining Date & Existing Member Registration Test Suite
 *
 * Verifies all 6 core requirements from the user specification:
 *  1. New member defaults to today's date (local timezone-safe YYYY-MM-DD).
 *  2. Existing member can be registered with a past joining date (e.g. 2023-01-15).
 *  3. Future joining dates are strictly rejected both in UI validation and backend service.
 *  4. The selected joining date persists after saving and reopening the member for editing.
 *  5. Membership plan start date (today) and expiry date remain logically separated and not backdated to past joining date.
 *  6. Both gym tenants retain proper data isolation (Gym A vs Gym B member directories).
 *  7. UI Form Contract: AddEditMemberModal contains Joining Date datepicker with max date and helper text near Member ID & Full Name.
 *  8. Immutability & Preservation: Updating unrelated profile fields preserves the member's original joining date without reset.
 *  9. Optional Fields: Email and other optional fields work smoothly when blank or undefined.
 * 10. Service & Sanitizer: Normalize payload safely trims joinDate and protects Firestore writes.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('SR CODE LABS FITCORE — MEMBER JOINING DATE & ONBOARDING AUDIT');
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

// --------------------------------------------------------------------
// Date helpers mirroring src/utils/formatters.ts
// --------------------------------------------------------------------
function getTodayDateStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calculateEndDate(startDateString, durationDays) {
  const parts = (startDateString || '').split('T')[0].split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    const d = new Date();
    d.setDate(d.getDate() + Number(durationDays || 30));
    return d.toISOString().split('T')[0];
  }
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() + Number(durationDays || 0));
  return d.toISOString().split('T')[0];
}

function isValidPastOrTodayDate(dateString) {
  if (!dateString || typeof dateString !== 'string') return false;
  const trimmed = dateString.trim().split('T')[0];
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return false;
  return trimmed <= getTodayDateStr();
}

// --------------------------------------------------------------------
// Mock in-memory repository implementing memberService & demoStore rules
// --------------------------------------------------------------------
class MockTenantMemberStore {
  constructor() {
    this.members = [];
    this.memberships = [];
  }

  addMember(gymId, data) {
    const rawMemberNumber = data.memberNumber?.trim();
    if (!rawMemberNumber) {
      throw new Error('Member ID is required.');
    }

    const duplicate = this.members.find(
      (m) => m.gymId === gymId && m.memberNumber.trim().toLowerCase() === rawMemberNumber.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A member with ID "${rawMemberNumber}" already exists in this gym.`);
    }

    const today = getTodayDateStr();
    const cleanJoinDate = data.joinDate ? String(data.joinDate).trim().split('T')[0] : today;
    if (cleanJoinDate > today) {
      throw new Error('Joining date cannot be in the future.');
    }

    const sanitizedKey = encodeURIComponent(rawMemberNumber.toUpperCase()).replace(/%/g, '_');
    const newMember = {
      ...data,
      id: `mem_${sanitizedKey}`,
      gymId,
      memberNumber: rawMemberNumber,
      joinDate: cleanJoinDate,
      createdAt: new Date().toISOString(),
    };

    this.members.push(newMember);
    return newMember;
  }

  updateMember(gymId, memberId, updates) {
    if (updates.joinDate !== undefined) {
      const today = getTodayDateStr();
      const cleanJoinDate = String(updates.joinDate).trim().split('T')[0];
      if (!cleanJoinDate) {
        throw new Error('Joining date is required.');
      }
      if (cleanJoinDate > today) {
        throw new Error('Joining date cannot be in the future.');
      }
      updates = { ...updates, joinDate: cleanJoinDate };
    }

    const safeUpdates = { ...updates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.memberNumber;
    delete safeUpdates.createdAt;

    const idx = this.members.findIndex((m) => m.gymId === gymId && m.id === memberId);
    if (idx === -1) throw new Error('Member not found');

    this.members[idx] = {
      ...this.members[idx],
      ...safeUpdates,
      updatedAt: new Date().toISOString(),
    };
    return this.members[idx];
  }

  assignMembership(gymId, data) {
    const newMbr = {
      id: `mbr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      gymId,
      ...data,
      createdAt: new Date().toISOString(),
    };
    this.memberships.push(newMbr);
    return newMbr;
  }

  getMembers(gymId) {
    return this.members.filter((m) => m.gymId === gymId);
  }

  getMemberships(gymId) {
    return this.memberships.filter((m) => m.gymId === gymId);
  }
}

// ====================================================================
// Test 1: UI Form Contract: AddEditMemberModal.tsx
// ====================================================================
runTest('1. UI Form Contract: AddEditMemberModal includes Joining Date date picker with max and helper text', () => {
  const modalSrc = fs.readFileSync(path.resolve('src/pages/members/AddEditMemberModal.tsx'), 'utf8');

  // Verify Joining Date input field exists and has the required properties
  assert.ok(modalSrc.includes('label="Joining Date"'), 'Must have "Joining Date" input label');
  assert.ok(modalSrc.includes('type="date"'), 'Must use native date picker');
  assert.ok(modalSrc.includes('max={getTodayDateStr()}'), 'Must restrict picker to non-future dates via max');
  assert.ok(
    modalSrc.includes('helperText="For existing members, select their original gym joining date."'),
    'Must display exact helper text for onboarding existing members'
  );
  assert.ok(modalSrc.includes('error={errors.joinDate}'), 'Must display joining date validation errors');

  // Verify placement near Member ID and Full Name
  const memberIdPos = modalSrc.indexOf('label="Member ID"');
  const joinDatePos = modalSrc.indexOf('label="Joining Date"');
  const fullNamePos = modalSrc.indexOf('label="Full Name"');

  assert.ok(memberIdPos !== -1, 'Member ID field must exist');
  assert.ok(joinDatePos !== -1, 'Joining Date field must exist');
  assert.ok(fullNamePos !== -1, 'Full Name field must exist');
  assert.ok(
    joinDatePos > memberIdPos && joinDatePos < fullNamePos,
    'Joining Date must be positioned between Member ID and Full Name in the top grid'
  );
});

// ====================================================================
// Test 2: New member registration defaults to today's date
// ====================================================================
runTest('2. New Member Registration: Defaults joining date to today when not specified or initialized empty', () => {
  const store = new MockTenantMemberStore();
  const today = getTodayDateStr();

  const newMember = store.addMember('gym_alpha', {
    memberNumber: 'NEW-001',
    fullName: 'Aarav Patel',
    phone: '9876543210',
    gender: 'male',
    status: 'active',
  });

  assert.strictEqual(newMember.joinDate, today, 'New member joining date must default to today');
  assert.strictEqual(isValidPastOrTodayDate(newMember.joinDate), true, 'Default joining date must be valid today');
});

// ====================================================================
// Test 3: Existing member registration with a past joining date
// ====================================================================
runTest('3. Existing Member Onboarding: Saves historical past joining date accurately', () => {
  const store = new MockTenantMemberStore();
  const pastDate = '2023-04-15';

  const existingMember = store.addMember('gym_alpha', {
    memberNumber: 'VET-1001',
    fullName: 'Vikram Seth',
    phone: '9876543211',
    gender: 'male',
    status: 'active',
    joinDate: pastDate,
  });

  assert.strictEqual(existingMember.joinDate, pastDate, 'Saved joining date must match the entered past date');
  assert.strictEqual(isValidPastOrTodayDate(existingMember.joinDate), true, 'Past date must be recognized as valid');
});

// ====================================================================
// Test 4: Future joining dates are strictly rejected
// ====================================================================
runTest('4. Future Date Prevention: Future joining dates are rejected with a clear error', () => {
  const store = new MockTenantMemberStore();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  assert.strictEqual(isValidPastOrTodayDate(tomorrow), false, 'Tomorrow must be rejected by validator');
  assert.strictEqual(isValidPastOrTodayDate('2099-01-01'), false, 'Far future date must be rejected');

  assert.throws(
    () => {
      store.addMember('gym_alpha', {
        memberNumber: 'FUT-001',
        fullName: 'Future Member',
        phone: '9876543212',
        gender: 'female',
        status: 'active',
        joinDate: tomorrow,
      });
    },
    /Joining date cannot be in the future/i,
    'Store must throw error for future joining date'
  );
});

// ====================================================================
// Test 5: Selected date persists after saving and reopening
// ====================================================================
runTest('5. Persistence & Editing: Selected joining date persists and can be modified or preserved', () => {
  const store = new MockTenantMemberStore();
  const initialPastDate = '2022-08-10';

  const member = store.addMember('gym_alpha', {
    memberNumber: 'MEM-005',
    fullName: 'Pooja Hegde',
    phone: '9876543213',
    gender: 'female',
    status: 'active',
    joinDate: initialPastDate,
  });

  // Reopen / edit other fields without touching joinDate
  const updatedMember = store.updateMember('gym_alpha', member.id, {
    notes: 'Prefers morning strength training slots',
  });

  assert.strictEqual(
    updatedMember.joinDate,
    initialPastDate,
    'Joining date must NOT be reset to today when updating unrelated profile fields'
  );

  // Authorized modification to an earlier date
  const modifiedDate = '2022-01-01';
  const reUpdated = store.updateMember('gym_alpha', member.id, {
    joinDate: modifiedDate,
  });
  assert.strictEqual(reUpdated.joinDate, modifiedDate, 'Authorized change to past date must persist');
});

// ====================================================================
// Test 6: Membership start date and plan expiry remain logically separate
// ====================================================================
runTest('6. Membership Lifecycle: Paid membership starts today and does NOT backdate to past joining date', () => {
  const store = new MockTenantMemberStore();
  const historicalJoinDate = '2021-03-01';
  const today = getTodayDateStr();

  // Register existing member who joined in 2021
  const member = store.addMember('gym_alpha', {
    memberNumber: 'HIST-001',
    fullName: 'Rohan Mehra',
    phone: '9876543214',
    gender: 'male',
    status: 'active',
    joinDate: historicalJoinDate,
    activePlanId: 'plan-quarterly',
    activePlanName: 'Quarterly Gold Pass',
  });

  // Calculate membership start and expiry
  const durationDays = 90;
  const membershipStartDate = today; // Must start today, NOT backdated to 2021!
  const membershipEndDate = calculateEndDate(membershipStartDate, durationDays);

  const membership = store.assignMembership('gym_alpha', {
    memberId: member.id,
    memberName: member.fullName,
    memberNumber: member.memberNumber,
    planId: 'plan-quarterly',
    planName: 'Quarterly Gold Pass',
    startDate: membershipStartDate,
    endDate: membershipEndDate,
    price: 3500,
    paidAmount: 0,
    status: 'active',
    paymentStatus: 'unpaid',
  });

  assert.strictEqual(member.joinDate, historicalJoinDate, 'Member profile must retain historical gym joining date (2021)');
  assert.strictEqual(membership.startDate, today, 'Membership validity must start on registration date (today)');
  assert.ok(membership.endDate > today, 'Membership expiry must be in the future (today + 90 days)');
  assert.strictEqual(membership.endDate, calculateEndDate(today, 90), 'Expiry matches duration from today');
});

// ====================================================================
// Test 7: Multi-tenant isolation across gyms
// ====================================================================
runTest('7. Multi-Tenant Isolation: Members with past joining dates remain strictly partitioned by gymId', () => {
  const store = new MockTenantMemberStore();

  store.addMember('gym_alpha', {
    memberNumber: '1001',
    fullName: 'Shibi Alpha',
    phone: '9876543201',
    gender: 'male',
    status: 'active',
    joinDate: '2023-01-01',
  });

  store.addMember('gym_beta', {
    memberNumber: '1001', // Identical Member ID allowed in different gym
    fullName: 'Shibi Beta',
    phone: '9876543202',
    gender: 'male',
    status: 'active',
    joinDate: '2024-05-15',
  });

  const alphaMembers = store.getMembers('gym_alpha');
  const betaMembers = store.getMembers('gym_beta');

  assert.strictEqual(alphaMembers.length, 1);
  assert.strictEqual(betaMembers.length, 1);
  assert.strictEqual(alphaMembers[0].fullName, 'Shibi Alpha');
  assert.strictEqual(alphaMembers[0].joinDate, '2023-01-01');
  assert.strictEqual(betaMembers[0].fullName, 'Shibi Beta');
  assert.strictEqual(betaMembers[0].joinDate, '2024-05-15');
});

// ====================================================================
// Test 8: Member Service and Demo Store Contracts
// ====================================================================
runTest('8. Service Contracts: memberService & demoStore enforce joinDate validation & sanitization', () => {
  const serviceSrc = fs.readFileSync(path.resolve('src/services/memberService.ts'), 'utf8');
  const demoStoreSrc = fs.readFileSync(path.resolve('src/data/demoStore.ts'), 'utf8');

  // memberService checks
  assert.ok(serviceSrc.includes('cleanJoinDate > today'), 'memberService must reject future joinDate');
  assert.ok(serviceSrc.includes('getTodayDateStr()'), 'memberService must use local timezone-safe date');
  assert.ok(serviceSrc.includes('cleanJoinDate'), 'memberService must sanitize and format joinDate');

  // demoStore checks
  assert.ok(demoStoreSrc.includes('cleanJoinDate > today'), 'demoStore must reject future joinDate');
  assert.ok(demoStoreSrc.includes('getTodayDateStr()'), 'demoStore must use local timezone-safe date');
});

// ====================================================================
// Test 9: MemberList Contract: Separate membership startDate from joinDate
// ====================================================================
runTest('9. MemberList Contract: Membership start date uses getTodayDateStr() instead of backdating to data.joinDate', () => {
  const memberListSrc = fs.readFileSync(path.resolve('src/pages/members/MemberList.tsx'), 'utf8');

  // Verify that assignMembership at member registration uses getTodayDateStr() for startDate
  assert.ok(
    !memberListSrc.includes('const startDate = data.joinDate ||'),
    'MemberList must NOT backdate membership startDate to data.joinDate'
  );
  assert.ok(
    memberListSrc.includes('const startDate = getTodayDateStr();'),
    'MemberList must use getTodayDateStr() for membership start date'
  );
});

// ====================================================================
// Test 10: Formatters Contract: exports getTodayDateStr and isValidPastOrTodayDate
// ====================================================================
runTest('10. Formatters Contract: src/utils/formatters.ts exports date utilities', () => {
  const formattersSrc = fs.readFileSync(path.resolve('src/utils/formatters.ts'), 'utf8');

  assert.ok(formattersSrc.includes('export function getTodayDateStr'), 'Must export getTodayDateStr');
  assert.ok(formattersSrc.includes('export function isValidPastOrTodayDate'), 'Must export isValidPastOrTodayDate');
  assert.ok(formattersSrc.includes('export function calculateEndDate'), 'Must export calculateEndDate');
});

console.log('\n================================================================');
console.log(`MEMBER JOINING DATE AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
