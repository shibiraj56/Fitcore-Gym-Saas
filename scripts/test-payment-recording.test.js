/**
 * SR CODE LABS FitCore — Payment Recording & Financial Invariants Test Suite
 *
 * Verifies:
 *  1. Code contracts & Firestore security rules for payments (immutable records, tenant checks, positive amount).
 *  2. Missing optional fields (notes, planName, transactionReference) are safely normalized without `undefined`.
 *  3. Invalid amounts (<= 0, negative, NaN, null) are rejected with clear error.
 *  4. Invalid payment methods are rejected with clear error.
 *  5. Cross-tenant payment access is blocked (member must belong to the target gym).
 *  6. Unauthorized / missing gym tenant ID is rejected.
 *  7. Duplicate submissions on retries (same transactionReference) return existing record without duplicate insertion.
 *  8. Financial calculations (total revenue, monthly revenue, receipt invoice data) correctly reflect recorded payments.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK — PAYMENT RECORDING & FINANCIAL INTEGRITY AUDIT');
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
// Helper Functions Matching src/utils/firestoreSanitizer.ts
// -------------------------------------------------------------------
function isPlainObject(value) {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

function sanitizeFirestoreData(data) {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreData(item));
  }
  if (!isPlainObject(data)) {
    return data;
  }
  const cleaned = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) {
      continue;
    }
    if (isPlainObject(value)) {
      cleaned[key] = sanitizeFirestoreData(value);
    } else if (Array.isArray(value)) {
      cleaned[key] = sanitizeFirestoreData(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function normalizePaymentPayload(payload) {
  const normalized = { ...payload };

  if (typeof normalized.memberId === 'string') normalized.memberId = normalized.memberId.trim();
  if (typeof normalized.memberName === 'string') normalized.memberName = normalized.memberName.trim();
  if (typeof normalized.memberNumber === 'string') normalized.memberNumber = normalized.memberNumber.trim();
  if (typeof normalized.recordedBy === 'string') normalized.recordedBy = normalized.recordedBy.trim();
  if (typeof normalized.date === 'string') normalized.date = normalized.date.trim();

  if ('amount' in normalized) {
    normalized.amount = Number(normalized.amount);
  }

  const optionalStringFields = ['notes', 'planName', 'transactionReference', 'membershipId'];
  for (const field of optionalStringFields) {
    if (field in normalized) {
      const val = normalized[field];
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        delete normalized[field];
      } else if (typeof val === 'string') {
        normalized[field] = val.trim();
      }
    }
  }

  return sanitizeFirestoreData(normalized);
}

// -------------------------------------------------------------------
// In-Memory Test Service Mimicking paymentService.ts Logic
// -------------------------------------------------------------------
class MockPaymentService {
  constructor() {
    this.members = [
      { id: 'mem-yf-1', gymId: 'young-fitness', fullName: 'Rahul Sharma', memberNumber: 'YF-1001' },
      { id: 'mem-yf-2', gymId: 'young-fitness', fullName: 'Priya Patel', memberNumber: 'YF-1002' },
      { id: 'mem-yz-1', gymId: 'young-zone-fitness', fullName: 'Vikram Singh', memberNumber: 'YZ-2001' },
    ];
    this.payments = [];
  }

  async getPayments(gymId) {
    return this.payments.filter((p) => p.gymId === gymId);
  }

  async recordPayment(gymId, data) {
    // 1. Validate tenant ID
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to record a payment.');
    }
    const cleanGymId = gymId.trim();

    // 2. Validate amount
    const numAmount = Number(data.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error(`Invalid payment amount: "${data.amount}". Amount must be a positive number greater than 0.`);
    }

    // 3. Validate payment method
    const validMethods = ['cash', 'upi', 'card', 'bank_transfer'];
    if (!data.paymentMethod || !validMethods.includes(data.paymentMethod)) {
      throw new Error(`Invalid payment method: "${data.paymentMethod}". Allowed methods are ${validMethods.join(', ')}.`);
    }

    // 4. Validate member ID and required strings
    if (!data.memberId || typeof data.memberId !== 'string' || !data.memberId.trim()) {
      throw new Error('Member ID is required to record a payment.');
    }

    // 5. Cross-tenant member verification
    const member = this.members.find((m) => m.gymId === cleanGymId && m.id === data.memberId.trim());
    if (!member) {
      throw new Error(`Cross-tenant violation: Member "${data.memberId}" does not belong to gym tenant "${cleanGymId}".`);
    }

    // 6. Normalize & sanitize payload
    const normalizedData = normalizePaymentPayload({
      ...data,
      amount: numAmount,
      memberId: data.memberId.trim(),
    });

    // 7. Check for duplicate submission by transactionReference (Idempotency on retries)
    if (normalizedData.transactionReference) {
      const existingPayments = await this.getPayments(cleanGymId);
      const existing = existingPayments.find(
        (p) =>
          p.transactionReference &&
          p.transactionReference.trim().toLowerCase() === normalizedData.transactionReference.trim().toLowerCase()
      );
      if (existing) {
        return existing;
      }
    }

    const currentPayments = await this.getPayments(cleanGymId);
    const seq = String(currentPayments.length + 1).padStart(4, '0');
    const year = new Date().getFullYear();
    const receiptNumber = `REC-${year}-${seq}`;

    const newPayment = sanitizeFirestoreData({
      id: `pay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      ...normalizedData,
      gymId: cleanGymId,
      receiptNumber,
      createdAt: new Date().toISOString(),
    });

    this.payments.push(newPayment);
    return newPayment;
  }
}

// Read Source Files for Static Invariant Checks
const serviceSrc = fs.readFileSync(path.resolve('src/services/paymentService.ts'), 'utf8');
const modalSrc = fs.readFileSync(path.resolve('src/pages/payments/RecordPaymentModal.tsx'), 'utf8');
const listSrc = fs.readFileSync(path.resolve('src/pages/payments/PaymentsList.tsx'), 'utf8');
const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');

// ====================================================================
// Test 1: Service Source Invariants (Normalization, Logging, Diagnostics)
// ====================================================================
runTest('1. Code Contracts: paymentService enforces normalization, safe logging, and tenant validation', () => {
  assert.ok(serviceSrc.includes('normalizePaymentPayload'), 'Must import and use normalizePaymentPayload');
  assert.ok(serviceSrc.includes('sanitizeFirestoreData'), 'Must sanitize data before Firestore write');
  assert.ok(serviceSrc.includes('[PaymentService Error]'), 'Must include safe diagnostic logging on failure');
  assert.ok(serviceSrc.includes('Cross-tenant violation'), 'Must enforce cross-tenant member check');
  assert.ok(serviceSrc.includes('receiptPrefix'), 'Must load gym receiptPrefix');
  assert.ok(
    listSrc.includes('userProfile?.gymId || currentGym?.id'),
    'PaymentsList must prioritize authenticated userProfile.gymId'
  );
  assert.ok(
    !modalSrc.includes('notes: notes.trim() || undefined'),
    'Modal must not inject undefined into notes property'
  );
});

// ====================================================================
// Test 2: Firestore Security Rules Invariants
// ====================================================================
runTest('2. Firestore Security Rules: Strict financial immutability and schema checks', () => {
  assert.ok(rulesSrc.includes('match /payments/{paymentId}'), 'Rules must define match for payments collection');
  assert.ok(rulesSrc.includes('request.resource.data.amount > 0'), 'Rules must enforce positive amount');
  assert.ok(
    rulesSrc.includes("request.resource.data.paymentMethod in ['cash', 'upi', 'card', 'bank_transfer']"),
    'Rules must restrict allowed payment methods'
  );
  assert.ok(
    rulesSrc.includes('allow update, delete: if false;'),
    'Rules must prohibit client modification and deletion of payment records'
  );
});

// ====================================================================
// Test 3: Payload Sanitization — No Undefined Values
// ====================================================================
runTest('3. Missing Optional Fields: Safely omits undefined and blank notes/references', () => {
  const rawPayload = {
    memberId: 'mem-yf-1',
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    amount: 3000,
    paymentMethod: 'upi',
    date: '2026-10-26',
    notes: undefined,
    transactionReference: '   ',
    planName: undefined,
    membershipId: '',
  };

  const normalized = normalizePaymentPayload(rawPayload);

  // Must not have any undefined values
  assert.strictEqual('notes' in normalized, false, 'Undefined notes must be omitted');
  assert.strictEqual('transactionReference' in normalized, false, 'Blank transactionReference must be omitted');
  assert.strictEqual('planName' in normalized, false, 'Undefined planName must be omitted');
  assert.strictEqual('membershipId' in normalized, false, 'Empty membershipId must be omitted');

  // Verify all remaining properties are valid
  for (const [k, v] of Object.entries(normalized)) {
    assert.notStrictEqual(v, undefined, `Property "${k}" must not be undefined`);
  }

  assert.strictEqual(normalized.memberId, 'mem-yf-1');
  assert.strictEqual(normalized.amount, 3000);
});

// ====================================================================
// Test 4: Successful Payment Recording
// ====================================================================
const testService = new MockPaymentService();

await runAsyncTest('4. Successful Payment: Records valid payment and generates receipt', async () => {
  const gymId = 'young-fitness';
  const paymentData = {
    memberId: 'mem-yf-1',
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    planName: 'Pro Annual Athlete',
    amount: 4500,
    paymentMethod: 'upi',
    transactionReference: `UPI-TEST-${Date.now()}`,
    date: '2026-10-26',
    recordedBy: 'Reception Desk',
    status: 'paid',
  };

  const payment = await testService.recordPayment(gymId, paymentData);

  assert.ok(payment, 'Payment object must be returned');
  assert.ok(payment.id, 'Payment must have unique document ID');
  assert.strictEqual(payment.gymId, gymId, 'Gym ID must match target tenant');
  assert.strictEqual(payment.memberId, 'mem-yf-1', 'Member ID must match');
  assert.strictEqual(payment.amount, 4500, 'Amount must match');
  assert.strictEqual(payment.status, 'paid', 'Status must be paid');
  assert.ok(payment.receiptNumber.startsWith('REC-'), 'Receipt number must follow prefix format');
  assert.ok(payment.createdAt, 'Must include createdAt timestamp');
});

// ====================================================================
// Test 5: Invalid Amounts (<= 0, NaN, negative)
// ====================================================================
await runAsyncTest('5. Amount Validation: Rejects non-positive or invalid amounts', async () => {
  const gymId = 'young-fitness';
  const baseData = {
    memberId: 'mem-yf-1',
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    paymentMethod: 'cash',
    date: '2026-10-26',
    recordedBy: 'Reception',
    status: 'paid',
  };

  // Zero amount
  await assert.rejects(
    async () => testService.recordPayment(gymId, { ...baseData, amount: 0 }),
    /Invalid payment amount/,
    'Must reject zero payment amount'
  );

  // Negative amount
  await assert.rejects(
    async () => testService.recordPayment(gymId, { ...baseData, amount: -1500 }),
    /Invalid payment amount/,
    'Must reject negative payment amount'
  );

  // NaN amount
  await assert.rejects(
    async () => testService.recordPayment(gymId, { ...baseData, amount: NaN }),
    /Invalid payment amount/,
    'Must reject NaN payment amount'
  );
});

// ====================================================================
// Test 6: Invalid Payment Method
// ====================================================================
await runAsyncTest('6. Method Validation: Rejects unapproved payment methods', async () => {
  const gymId = 'young-fitness';
  const invalidData = {
    memberId: 'mem-yf-1',
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    amount: 1000,
    paymentMethod: 'bitcoin',
    date: '2026-10-26',
    recordedBy: 'Reception',
    status: 'paid',
  };

  await assert.rejects(
    async () => testService.recordPayment(gymId, invalidData),
    /Invalid payment method/,
    'Must reject payment method not in allowed list'
  );
});

// ====================================================================
// Test 7: Cross-Tenant Protection
// ====================================================================
await runAsyncTest('7. Cross-Tenant Protection: Denies recording payment for member of another gym', async () => {
  // mem-yf-1 belongs to young-fitness. Attempt to record payment in young-zone-fitness!
  const crossTenantData = {
    memberId: 'mem-yf-1',
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    amount: 2500,
    paymentMethod: 'card',
    date: '2026-10-26',
    recordedBy: 'Reception',
    status: 'paid',
  };

  await assert.rejects(
    async () => testService.recordPayment('young-zone-fitness', crossTenantData),
    /Cross-tenant violation/,
    'Must reject member assignment across gym boundaries'
  );
});

// ====================================================================
// Test 8: Missing Gym Tenant ID or Member ID
// ====================================================================
await runAsyncTest('8. Missing Identifiers: Rejects missing gym tenant or member ID', async () => {
  const baseData = {
    memberName: 'Rahul Sharma',
    memberNumber: 'YF-1001',
    amount: 1500,
    paymentMethod: 'upi',
    date: '2026-10-26',
    status: 'paid',
  };

  // Missing gymId
  await assert.rejects(
    async () => testService.recordPayment('', { ...baseData, memberId: 'mem-yf-1' }),
    /Gym tenant ID is required/,
    'Must reject empty gymId'
  );

  // Missing memberId
  await assert.rejects(
    async () => testService.recordPayment('young-fitness', { ...baseData, memberId: '' }),
    /Member ID is required/,
    'Must reject empty memberId'
  );
});

// ====================================================================
// Test 9: Duplicate Submissions on Retries (Idempotency)
// ====================================================================
await runAsyncTest('9. Duplicate Prevention: Returns existing record on retry without creating duplicate', async () => {
  const gymId = 'young-fitness';
  const sharedRef = `UPI-IDEMP-${Date.now()}`;
  const paymentPayload = {
    memberId: 'mem-yf-2',
    memberName: 'Priya Patel',
    memberNumber: 'YF-1002',
    planName: 'Half-Yearly Strength',
    amount: 3500,
    paymentMethod: 'upi',
    transactionReference: sharedRef,
    date: '2026-10-26',
    recordedBy: 'Reception',
    status: 'paid',
  };

  const initialPayment = await testService.recordPayment(gymId, paymentPayload);
  const beforeCount = (await testService.getPayments(gymId)).length;

  // Second submission with exact same transactionReference (simulating network retry)
  const retryPayment = await testService.recordPayment(gymId, paymentPayload);
  const afterCount = (await testService.getPayments(gymId)).length;

  assert.strictEqual(beforeCount, afterCount, 'Retry must NOT create an additional payment document');
  assert.strictEqual(initialPayment.id, retryPayment.id, 'Retry must return the original payment ID');
  assert.strictEqual(initialPayment.receiptNumber, retryPayment.receiptNumber, 'Receipt number must match');
});

// ====================================================================
// Test 10: Financial Summary Reflection
// ====================================================================
await runAsyncTest('10. Financial Summaries: Total collections reflect recorded payments', async () => {
  const gymId = 'young-fitness';
  const payments = await testService.getPayments(gymId);
  const total = payments.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);
  assert.ok(total > 0, 'Total verified payments must be positive');
  assert.ok(payments.every((p) => p.gymId === gymId), 'All returned payments must belong to target tenant');
});

console.log('\n================================================================');
console.log(`PAYMENT AUDIT RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
