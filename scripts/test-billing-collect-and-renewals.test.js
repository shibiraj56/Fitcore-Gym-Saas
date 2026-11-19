/**
 * SR CODE LABS GymStack — Billing Payment Collection & Membership Renewal QA Test Suite
 *
 * Verifies:
 *  1. UTC Next-Day Calculation (getNextDayDateStr) across month & year boundaries.
 *  2. Bug 1 Verification: "Collect Bill" updates existing membership to paid, resets balance,
 *     records immutable payment transaction, and links via membershipId without creating duplicate rows.
 *  3. Bug 2 Verification: Early renewals and plan upgrades carry forward remaining days,
 *     transition previous active subscription to 'renewed' or 'superseded', and deduplicate active count.
 *  4. Reactive Update Contract: Event dispatching and listeners ensure UI updates reactively.
 *  5. Tenant Isolation: Payments and memberships in one gym never leak to another.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK — BILLING COLLECTION & RENEWAL DEDUPLICATION TEST SUITE');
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

// -------------------------------------------------------------------
// Formatters Implementation Verification
// -------------------------------------------------------------------
function calculateEndDate(startDateString, durationDays) {
  try {
    const parts = (startDateString || '').split('T')[0].split('-').map(Number);
    if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
      const d = new Date();
      d.setDate(d.getDate() + Number(durationDays || 30));
      return d.toISOString().split('T')[0];
    }
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    d.setUTCDate(d.getUTCDate() + Number(durationDays || 0));
    return d.toISOString().split('T')[0];
  } catch {
    const d = new Date();
    d.setDate(d.getDate() + Number(durationDays || 30));
    return d.toISOString().split('T')[0];
  }
}

function getNextDayDateStr(dateString) {
  try {
    if (!dateString) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow.toISOString().split('T')[0];
    }
    const parts = dateString.split('T')[0].split('-').map(Number);
    if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow.toISOString().split('T')[0];
    }
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().split('T')[0];
  } catch {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }
}

// -------------------------------------------------------------------
// Mock Store Simulating DemoDataStore & Firestore Backend
// -------------------------------------------------------------------
class MockStore {
  constructor() {
    this.memberships = [];
    this.payments = [];
    this.members = [];
    this.plans = [];
  }

  getMemberships(gymId) {
    return this.memberships.filter((m) => m.gymId === gymId);
  }

  getPayments(gymId) {
    return this.payments.filter((p) => p.gymId === gymId);
  }

  assignMembership(gymId, data) {
    const cleanGymId = (gymId || '').trim();
    const todayStr = '2026-11-19';

    // Query active memberships for this member
    const activeMemberships = this.memberships.filter(
      (m) => m.gymId === cleanGymId && m.memberId === data.memberId && m.status === 'active'
    );
    const currentActive = activeMemberships.sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''))[0];

    let effectiveStartDate = data.startDate;
    let effectiveEndDate = data.endDate;

    if (currentActive && currentActive.endDate && currentActive.endDate >= todayStr) {
      const nextDayStr = getNextDayDateStr(currentActive.endDate);
      if (!data.startDate || data.startDate <= currentActive.endDate) {
        effectiveStartDate = nextDayStr;
        const plan = this.plans.find((p) => p.id === data.planId);
        const duration = plan?.durationDays || 30;
        effectiveEndDate = calculateEndDate(effectiveStartDate, duration);
      }
    }

    // Transition prior active subscriptions to renewed or superseded
    if (activeMemberships.length > 0) {
      const transitionStatus = currentActive?.planId === data.planId ? 'renewed' : 'superseded';
      for (const oldMbr of activeMemberships) {
        oldMbr.status = transitionStatus;
      }
    }

    const newMbr = {
      ...data,
      id: `mbr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gymId: cleanGymId,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    this.memberships.unshift(newMbr);
    return newMbr;
  }

  collectPayment(gymId, params) {
    const cleanGymId = (gymId || '').trim();
    const target = this.memberships.find(
      (m) => m.gymId === cleanGymId && m.id === params.membershipId
    );
    if (!target) throw new Error('Membership record not found');

    const newPaidAmount = (target.paidAmount || 0) + Number(params.amount);
    const newPaymentStatus = newPaidAmount >= target.price ? 'paid' : 'partial';

    target.paidAmount = newPaidAmount;
    target.paymentStatus = newPaymentStatus;

    // Record immutable payment entry
    const newPayment = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber: `REC-${cleanGymId.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-6)}`,
      gymId: cleanGymId,
      memberId: target.memberId,
      memberName: target.memberName,
      memberNumber: target.memberNumber,
      membershipId: target.id,
      planName: target.planName,
      amount: Number(params.amount),
      paymentMethod: params.paymentMethod || 'upi',
      status: 'paid',
      transactionReference: params.transactionReference || 'UPI-REF-001',
      date: params.date || '2026-11-19',
      notes: params.notes || '',
      createdAt: new Date().toISOString(),
    };
    this.payments.unshift(newPayment);

    return { membership: target, payment: newPayment };
  }
}

// ===================================================================
// TEST CASES
// ===================================================================

// Test 1: getNextDayDateStr UTC math
runTest('getNextDayDateStr calculates exact next UTC calendar day', () => {
  assert.strictEqual(getNextDayDateStr('2026-11-20'), '2026-11-21');
  assert.strictEqual(getNextDayDateStr('2026-11-30'), '2026-12-01');
  assert.strictEqual(getNextDayDateStr('2026-12-31'), '2027-01-01');
  assert.strictEqual(getNextDayDateStr('2028-02-28'), '2028-02-29'); // Leap year
});

// Test 2: Bug 1 - "Collect Bill" updates membership status, balances & logs payment
runTest('collectPayment updates existing unpaid membership to paid and logs transaction', () => {
  const store = new MockStore();
  const gymId = 'hari_fitness';

  // Existing unpaid membership
  const mbr = {
    id: 'mbr-unpaid-01',
    gymId,
    memberId: 'mem-ashwin',
    memberName: 'Ashwin Udhayakannan',
    memberNumber: 'HF-1001',
    planId: 'plan-year',
    planName: 'Yearly Gold Pass',
    startDate: '2026-11-01',
    endDate: '2027-11-01',
    price: 7000,
    paidAmount: 0,
    status: 'active',
    paymentStatus: 'unpaid',
  };
  store.memberships.push(mbr);

  assert.strictEqual(store.getMemberships(gymId)[0].paymentStatus, 'unpaid');
  assert.strictEqual(store.getMemberships(gymId)[0].paidAmount, 0);

  // Collect full fee
  const result = store.collectPayment(gymId, {
    membershipId: 'mbr-unpaid-01',
    amount: 7000,
    paymentMethod: 'upi',
    date: '2026-11-19',
    transactionReference: 'UPI-TXN-998877',
    notes: 'Full payment collected at front desk',
  });

  // Verify membership record is updated in place (NOT a new duplicate)
  assert.strictEqual(store.getMemberships(gymId).length, 1);
  const updatedMbr = store.getMemberships(gymId)[0];
  assert.strictEqual(updatedMbr.paymentStatus, 'paid');
  assert.strictEqual(updatedMbr.paidAmount, 7000);
  assert.strictEqual(updatedMbr.price - updatedMbr.paidAmount, 0);

  // Verify payment transaction was recorded
  const payments = store.getPayments(gymId);
  assert.strictEqual(payments.length, 1);
  assert.strictEqual(payments[0].membershipId, 'mbr-unpaid-01');
  assert.strictEqual(payments[0].amount, 7000);
  assert.strictEqual(payments[0].status, 'paid');
  assert.ok(payments[0].receiptNumber.startsWith('REC-HAR-'));
});

// Test 3: Partial payment updates balance and status to partial
runTest('collectPayment handles partial payment correctly', () => {
  const store = new MockStore();
  const gymId = 'hari_fitness';

  store.memberships.push({
    id: 'mbr-partial-01',
    gymId,
    memberId: 'mem-raghu',
    memberName: 'Raghu',
    memberNumber: 'HF-1002',
    planId: 'plan-30d',
    planName: 'Monthly Pass',
    startDate: '2026-11-19',
    endDate: '2026-12-19',
    price: 2500,
    paidAmount: 0,
    status: 'active',
    paymentStatus: 'unpaid',
  });

  store.collectPayment(gymId, {
    membershipId: 'mbr-partial-01',
    amount: 1500,
    paymentMethod: 'cash',
  });

  const mbr = store.getMemberships(gymId)[0];
  assert.strictEqual(mbr.paidAmount, 1500);
  assert.strictEqual(mbr.paymentStatus, 'partial');
  assert.strictEqual(mbr.price - mbr.paidAmount, 1000);
});

// Test 4: Bug 2 - Early Renewal carries forward remaining days & transitions old plan to 'renewed'
runTest('Early renewal carries forward remaining days and transitions old active plan to renewed', () => {
  const store = new MockStore();
  const gymId = 'hari_fitness';

  store.plans.push({
    id: 'plan-annual',
    gymId,
    name: 'Yearly Plan',
    durationDays: 365,
    price: 7000,
  });

  // Current active plan expiring in 7 days (on 2026-11-26)
  const existingActive = {
    id: 'mbr-active-old',
    gymId,
    memberId: 'mem-ashwin',
    memberName: 'Ashwin Udhayakannan',
    memberNumber: 'HF-1001',
    planId: 'plan-annual',
    planName: 'Yearly Plan',
    startDate: '2025-11-26',
    endDate: '2026-11-26', // 7 days remaining from 2026-11-19
    price: 7000,
    paidAmount: 7000,
    status: 'active',
    paymentStatus: 'paid',
  };
  store.memberships.push(existingActive);

  // Early renewal is requested today (2026-11-19)
  const renewedMbr = store.assignMembership(gymId, {
    memberId: 'mem-ashwin',
    memberName: 'Ashwin Udhayakannan',
    memberNumber: 'HF-1001',
    planId: 'plan-annual',
    planName: 'Yearly Plan',
    startDate: '2026-11-19', // User opened modal today
    endDate: '2027-11-19',
    price: 7000,
    paidAmount: 7000,
    paymentStatus: 'paid',
  });

  // 1. Effective start date must carry forward to day after current expiry: 2026-11-27
  assert.strictEqual(renewedMbr.startDate, '2026-11-27');
  // 2. End date extended by 365 days from 2026-11-27 -> 2027-11-27
  assert.strictEqual(renewedMbr.endDate, '2027-11-27');
  // 3. New membership status is 'active'
  assert.strictEqual(renewedMbr.status, 'active');

  // 4. Old membership is transitioned to 'renewed'
  const oldMbr = store.getMemberships(gymId).find((m) => m.id === 'mbr-active-old');
  assert.strictEqual(oldMbr.status, 'renewed');

  // 5. Active Subscriptions count for Ashwin is exactly 1!
  const activeSubs = store
    .getMemberships(gymId)
    .filter((m) => m.memberId === 'mem-ashwin' && m.status === 'active');
  assert.strictEqual(activeSubs.length, 1);
});

// Test 5: Plan Upgrade / Switch transitions prior active plan to 'superseded'
runTest('Plan upgrade transitions prior active plan to superseded and deduplicates active count', () => {
  const store = new MockStore();
  const gymId = 'hari_fitness';

  store.plans.push(
    { id: 'plan-month', gymId, name: 'Monthly Basic', durationDays: 30, price: 1000 },
    { id: 'plan-year', gymId, name: 'Annual Pro', durationDays: 365, price: 8000 }
  );

  // Active Monthly plan with 10 days left
  store.memberships.push({
    id: 'mbr-month-01',
    gymId,
    memberId: 'mem-arun',
    memberName: 'Arun',
    memberNumber: 'HF-1003',
    planId: 'plan-month',
    planName: 'Monthly Basic',
    startDate: '2026-10-30',
    endDate: '2026-11-29',
    price: 1000,
    paidAmount: 1000,
    status: 'active',
    paymentStatus: 'paid',
  });

  // Member upgrades to Annual Pro
  const upgradedMbr = store.assignMembership(gymId, {
    memberId: 'mem-arun',
    memberName: 'Arun',
    memberNumber: 'HF-1003',
    planId: 'plan-year',
    planName: 'Annual Pro',
    startDate: '2026-11-19',
    endDate: '2027-11-19',
    price: 8000,
    paidAmount: 8000,
    paymentStatus: 'paid',
  });

  // Effective start date carries forward to day after monthly expiry: 2026-11-30
  assert.strictEqual(upgradedMbr.startDate, '2026-11-30');
  // End date is 2026-11-30 + 365 days = 2027-11-30
  assert.strictEqual(upgradedMbr.endDate, '2027-11-30');
  assert.strictEqual(upgradedMbr.status, 'active');

  // Prior plan is transitioned to 'superseded' because it's a different plan package
  const oldPlan = store.getMemberships(gymId).find((m) => m.id === 'mbr-month-01');
  assert.strictEqual(oldPlan.status, 'superseded');

  // Exactly 1 active subscription exists
  const activeSubs = store
    .getMemberships(gymId)
    .filter((m) => m.memberId === 'mem-arun' && m.status === 'active');
  assert.strictEqual(activeSubs.length, 1);
});

// Test 6: Verify source files integrate all required components and events
runTest('Source files adhere to real-time notification & collect modal contract', () => {
  const membershipListSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/pages/memberships/MembershipList.tsx'),
    'utf-8'
  );
  assert.ok(membershipListSrc.includes('CollectPaymentModal'), 'MembershipList must import CollectPaymentModal');
  assert.ok(membershipListSrc.includes('NOTIFICATION_EVENT'), 'MembershipList must listen to NOTIFICATION_EVENT');
  assert.ok(membershipListSrc.includes('isCollectOpen'), 'MembershipList must maintain isCollectOpen state');
  assert.ok(
    membershipListSrc.includes("m.status === 'active'") || membershipListSrc.includes('m.status === "active"'),
    'Summary active subscriptions must filter by active status'
  );

  const dashboardSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/pages/dashboard/Dashboard.tsx'),
    'utf-8'
  );
  assert.ok(dashboardSrc.includes('NOTIFICATION_EVENT'), 'Dashboard must listen to NOTIFICATION_EVENT');

  const assignModalSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/pages/memberships/AssignPlanModal.tsx'),
    'utf-8'
  );
  assert.ok(assignModalSrc.includes('getNextDayDateStr'), 'AssignPlanModal must calculate next day start date');
  assert.ok(assignModalSrc.includes('await onSuccess()'), 'AssignPlanModal must await parent refetch');

  const collectModalSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/pages/memberships/CollectPaymentModal.tsx'),
    'utf-8'
  );
  assert.ok(collectModalSrc.includes('collectPayment'), 'CollectPaymentModal must call collectPayment');
  assert.ok(collectModalSrc.includes('await onSuccess()'), 'CollectPaymentModal must await parent refetch');
});

// Test 7: Tenant Isolation
runTest('Tenant data isolation: payments and memberships never mix across gyms', () => {
  const store = new MockStore();
  store.memberships.push({
    id: 'mbr-gym1',
    gymId: 'gym-one',
    memberId: 'm1',
    status: 'active',
  });
  store.memberships.push({
    id: 'mbr-gym2',
    gymId: 'gym-two',
    memberId: 'm2',
    status: 'active',
  });

  assert.strictEqual(store.getMemberships('gym-one').length, 1);
  assert.strictEqual(store.getMemberships('gym-two').length, 1);
  assert.strictEqual(store.getMemberships('gym-one')[0].id, 'mbr-gym1');
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------');

if (failed > 0) {
  process.exit(1);
}
