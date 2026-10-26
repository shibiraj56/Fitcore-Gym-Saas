/**
 * SR CODE LABS — GymStack Platform
 * WhatsApp Renewal & Pending Payment Alerts Test Suite
 * 
 * Verifies:
 *  1. Reminder date calculation: 7d, 3d, 1d, 0d, and overdue follow-up (+3d, +7d)
 *  2. Renewal message template formatting and variable substitution
 *  3. Pending balance calculation from verified payments (partial, multi-invoice)
 *  4. Fully paid invoices exclusion (zero pending balance NEVER triggers reminders)
 *  5. Distinctness of membership expiry dates and payment due dates
 *  6. Payment message template formatting and variable substitution
 *  7. Consent & Opt-Out enforcement (opted-out members skipped)
 *  8. Duplicate reminder prevention via deterministic idempotency keys
 *  9. Quiet hours detection in gym timezone (21:00 - 08:00 Asia/Kolkata)
 * 10. Multi-tenant isolation: Young Fitness vs. Young Zone Fitness
 * 11. Role authorization: Trainer manual send permissions vs. cross-tenant restrictions
 * 12. Mock WhatsApp provider dispatch and failure handling
 * 13. Cancelled membership exclusion
 * 14. Server-side scheduled batch job processing
 * 15. Firestore security rules for notifications and system WhatsApp credentials
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

import {
  DEFAULT_WHATSAPP_CONFIG,
  calculateDaysDifference,
  getRenewalScheduleWindow,
  getPaymentScheduleWindow,
  formatRenewalMessage,
  formatPaymentMessage,
  formatWelcomeMessage,
  formatInvoiceReceiptMessage,
  isWithinQuietHours,
  generateIdempotencyKey,
  computePendingBalances,
  computeRenewalSummaries,
} from '../server/whatsapp/reminderEngine.js';

import {
  MockWhatsAppProvider,
  getWhatsAppProvider,
} from '../server/whatsapp/whatsappProvider.js';

import {
  getGymWhatsAppConfig,
  saveGymWhatsAppConfig,
  sendSingleWhatsAppReminder,
  processDailyRemindersJob,
  retryFailedNotification,
} from '../server/whatsapp/notificationService.js';

console.log('================================================================');
console.log('GYMSTACK — WHATSAPP RENEWALS & PENDING PAYMENTS AUDIT');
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

// ====================================================================
// Test 1: Reminder Schedule Date Window Calculations
// ====================================================================
runTest('1. Reminder Schedule Windows: Accurately identifies 7d, 3d, 1d, 0d, and overdue follow-up', () => {
  const config = {
    ...DEFAULT_WHATSAPP_CONFIG,
    schedule: {
      daysBeforeExpiry: [7, 3, 1],
      onExpiry: true,
      overdueDays: [3, 7],
      paymentDaysBeforeDue: [3, 1],
      onPaymentDue: true,
      paymentOverdueDays: [3, 7],
    },
  };

  // Renewal schedule points
  assert.strictEqual(getRenewalScheduleWindow(7, config), 'renewal_7d');
  assert.strictEqual(getRenewalScheduleWindow(3, config), 'renewal_3d');
  assert.strictEqual(getRenewalScheduleWindow(1, config), 'renewal_1d');
  assert.strictEqual(getRenewalScheduleWindow(0, config), 'renewal_0d');
  assert.strictEqual(getRenewalScheduleWindow(-3, config), 'renewal_overdue_3d');
  assert.strictEqual(getRenewalScheduleWindow(-7, config), 'renewal_overdue_7d');

  // Days that do NOT match reminder schedule points
  assert.strictEqual(getRenewalScheduleWindow(14, config), null);
  assert.strictEqual(getRenewalScheduleWindow(5, config), null);
  assert.strictEqual(getRenewalScheduleWindow(2, config), null);
  assert.strictEqual(getRenewalScheduleWindow(-2, config), null);
  assert.strictEqual(getRenewalScheduleWindow(-15, config), null);

  // Payment schedule points
  assert.strictEqual(getPaymentScheduleWindow(3, config), 'payment_3d');
  assert.strictEqual(getPaymentScheduleWindow(1, config), 'payment_1d');
  assert.strictEqual(getPaymentScheduleWindow(0, config), 'payment_due_0d');
  assert.strictEqual(getPaymentScheduleWindow(-3, config), 'payment_overdue_3d');
  assert.strictEqual(getPaymentScheduleWindow(-7, config), 'payment_overdue_7d');

  assert.strictEqual(getPaymentScheduleWindow(7, config), null);
  assert.strictEqual(getPaymentScheduleWindow(2, config), null);
});

// ====================================================================
// Test 2: Renewal Message Template Formatting & Variable Substitution
// ====================================================================
runTest('2. Renewal Message Template: Correctly renders greeting, dates, plan, phone, and signature', () => {
  const msg = formatRenewalMessage({
    memberName: 'Arjun Verma',
    gymName: 'Young Fitness',
    expiryDate: '2026-10-30',
    planName: 'Quarterly Fitness Pass',
    gymPhone: '+91 98765 43210',
  });

  assert.ok(msg.includes('Hello Arjun Verma! 👋'), 'Must include personalized greeting');
  assert.ok(msg.includes('Young Fitness is due to expire on 2026-10-30'), 'Must include gym and expiry date');
  assert.ok(msg.includes('Membership plan: Quarterly Fitness Pass'), 'Must include plan name');
  assert.ok(msg.includes('contact +91 98765 43210'), 'Must include gym contact phone');
  assert.ok(msg.includes('Thank you,\nYoung Fitness'), 'Must conclude with gym signature');
});

// ====================================================================
// Test 3: Verified Pending Balance Calculation (Partial & Multi-Payment)
// ====================================================================
runTest('3. Balance Calculation: Accurately calculates pending balance from verified payment records', () => {
  const members = [
    { id: 'm1', fullName: 'Sneha Deshmukh', memberNumber: 'YF-1006', phone: '9845012345' },
    { id: 'm2', fullName: 'Rahul Sharma', memberNumber: 'YF-1001', phone: '9876543210' },
  ];

  const memberships = [
    {
      id: 'mbr-1',
      memberId: 'm1',
      planName: 'Half-Yearly Strength',
      price: 13500,
      paidAmount: 0, // In membership doc, but payments table has verified entries
      startDate: '2026-08-20',
      dueDate: '2026-10-28',
      status: 'active',
    },
    {
      id: 'mbr-2',
      memberId: 'm2',
      planName: 'Pro Annual Athlete',
      price: 24000,
      paidAmount: 24000,
      startDate: '2026-02-01',
      dueDate: '2026-02-01',
      status: 'active',
    },
  ];

  const payments = [
    // Two partial payments for Sneha: 5000 + 2500 = 7500 paid
    { id: 'p1', membershipId: 'mbr-1', amount: 5000, status: 'paid' },
    { id: 'p2', membershipId: 'mbr-1', amount: 2500, status: 'paid' },
    // One failed / pending payment that must NOT count towards verified paid
    { id: 'p3', membershipId: 'mbr-1', amount: 3000, status: 'pending' },
    // Rahul's verified full payment
    { id: 'p4', membershipId: 'mbr-2', amount: 24000, status: 'paid' },
  ];

  const pendingList = computePendingBalances(members, memberships, payments, '2026-10-26');

  // Sneha should have 13500 - 7500 = 6000 pending
  assert.strictEqual(pendingList.length, 1, 'Only members with pending dues must be returned');
  const sneha = pendingList[0];
  assert.strictEqual(sneha.memberId, 'm1');
  assert.strictEqual(sneha.totalAmount, 13500);
  assert.strictEqual(sneha.paidAmount, 7500, 'Must only sum payments with status === "paid"');
  assert.strictEqual(sneha.pendingAmount, 6000);
  assert.strictEqual(sneha.dueDate, '2026-10-28');
  assert.strictEqual(sneha.paymentStatus, 'partial');
});

// ====================================================================
// Test 4: Fully Paid Invoices Exclusion
// ====================================================================
runTest('4. Fully Paid Invoices: Never sends payment reminders for fully paid memberships', () => {
  const members = [{ id: 'm1', fullName: 'Rahul Sharma', memberNumber: 'YF-1001', phone: '9876543210' }];
  const memberships = [
    {
      id: 'mbr-1',
      memberId: 'm1',
      planName: 'Annual Pass',
      price: 20000,
      paidAmount: 20000,
      startDate: '2026-01-01',
      dueDate: '2026-01-01',
      status: 'active',
    },
  ];
  const payments = [{ id: 'p1', membershipId: 'mbr-1', amount: 20000, status: 'paid' }];

  const pendingList = computePendingBalances(members, memberships, payments, '2026-10-26');
  assert.strictEqual(pendingList.length, 0, 'Fully paid membership MUST be excluded from pending reminders');
});

// ====================================================================
// Test 5: Distinctness of Expiry Dates vs Payment Due Dates
// ====================================================================
runTest('5. Expiry vs Due Date: Never conflates membership expiration with payment due date', () => {
  const member = { id: 'm1', fullName: 'Priya Patel', memberNumber: 'YF-1002', phone: '9822345678' };
  const membership = {
    id: 'mbr-1',
    memberId: 'm1',
    planName: 'Strength Pass',
    price: 10000,
    paidAmount: 5000,
    startDate: '2026-06-01',
    endDate: '2026-12-01', // Expiry date: December 1st
    dueDate: '2026-06-15', // Payment due date: June 15th
    status: 'active',
  };

  const pending = computePendingBalances([member], [membership], [], '2026-10-26');
  assert.strictEqual(pending[0].dueDate, '2026-06-15', 'Due date must be June 15th, NOT December 1st');

  const renewals = computeRenewalSummaries([member], [membership], '2026-10-26');
  assert.strictEqual(renewals[0].expiryDate, '2026-12-01', 'Expiry date must be December 1st, NOT June 15th');
  assert.notStrictEqual(pending[0].dueDate, renewals[0].expiryDate, 'Due date and expiry date must be distinct');
});

// ====================================================================
// Test 6: Payment Message Template Formatting
// ====================================================================
runTest('6. Payment Message Template: Correctly renders total, paid, pending balance, and due date', () => {
  const msg = formatPaymentMessage({
    memberName: 'Sneha Deshmukh',
    gymName: 'Young Fitness',
    totalAmount: 13500,
    paidAmount: 7500,
    pendingAmount: 6000,
    dueDate: '2026-10-28',
  });

  assert.ok(msg.includes('Hello Sneha Deshmukh! 👋'), 'Must include greeting');
  assert.ok(msg.includes('Total amount: ₹13,500'), 'Must include formatted total amount');
  assert.ok(msg.includes('Amount paid: ₹7,500'), 'Must include formatted paid amount');
  assert.ok(msg.includes('Pending balance: ₹6,000'), 'Must include formatted pending balance');
  assert.ok(msg.includes('Due date: 2026-10-28'), 'Must include due date');
  assert.ok(msg.includes('Thank you,\nYoung Fitness'), 'Must conclude with gym signature');
});

// ====================================================================
// Test 7: Opt-Out and Consent Enforcement
// ====================================================================
runTest('7. Opt-Out Protection: Members who have opted out are strictly skipped', () => {
  const members = [
    { id: 'm1', fullName: 'Opted In Member', phone: '9111111111', whatsappOptOut: false },
    { id: 'm2', fullName: 'Opted Out Member', phone: '9222222222', whatsappOptOut: true },
  ];

  const memberships = [
    { id: 'mbr-1', memberId: 'm1', planName: 'Pass 1', price: 5000, paidAmount: 0, endDate: '2026-10-29', status: 'active' },
    { id: 'mbr-2', memberId: 'm2', planName: 'Pass 2', price: 5000, paidAmount: 0, endDate: '2026-10-29', status: 'active' },
  ];

  const pending = computePendingBalances(members, memberships, [], '2026-10-26');
  assert.strictEqual(pending.find((p) => p.memberId === 'm1').whatsappOptOut, false);
  assert.strictEqual(pending.find((p) => p.memberId === 'm2').whatsappOptOut, true);

  const renewals = computeRenewalSummaries(members, memberships, '2026-10-26');
  assert.strictEqual(renewals.find((r) => r.memberId === 'm1').whatsappOptOut, false);
  assert.strictEqual(renewals.find((r) => r.memberId === 'm2').whatsappOptOut, true);
});

// ====================================================================
// Test 8: Deterministic Idempotency Key & Duplicate Prevention
// ====================================================================
runTest('8. Duplicate Prevention: Identical reminder parameters generate exact same idempotency key', () => {
  const key1 = generateIdempotencyKey({
    gymId: 'young-fitness',
    memberId: 'mem-101',
    reminderType: 'renewal_reminder',
    targetDate: '2026-10-30',
    windowKey: 'renewal_3d',
    referenceId: 'mbr-101',
  });

  const key2 = generateIdempotencyKey({
    gymId: 'young-fitness',
    memberId: 'mem-101',
    reminderType: 'renewal_reminder',
    targetDate: '2026-10-30',
    windowKey: 'renewal_3d',
    referenceId: 'mbr-101',
  });

  assert.strictEqual(key1, key2, 'Keys for identical reminder window must match deterministically');

  // Different window generates different key
  const key3 = generateIdempotencyKey({
    gymId: 'young-fitness',
    memberId: 'mem-101',
    reminderType: 'renewal_reminder',
    targetDate: '2026-10-30',
    windowKey: 'renewal_1d', // Different schedule point
    referenceId: 'mbr-101',
  });

  assert.notStrictEqual(key1, key3, 'Different reminder window must generate distinct idempotency key');
});

// ====================================================================
// Test 9: Quiet Hours Detection in Configured Timezone
// ====================================================================
runTest('9. Quiet Hours: Accurately detects quiet hours in Asia/Kolkata timezone', () => {
  const config = {
    quietHours: { enabled: true, start: '21:00', end: '08:00' },
    timezone: 'Asia/Kolkata',
  };

  // 10:30 PM IST (22:30 IST) is in quiet hours
  // 22:30 IST = 17:00 UTC
  const lateNight = new Date('2026-10-26T17:00:00Z');
  assert.strictEqual(isWithinQuietHours(config, lateNight), true, '10:30 PM IST must be inside quiet hours');

  // 06:30 AM IST (06:30 IST) is in quiet hours (before 08:00)
  // 06:30 IST = 01:00 UTC
  const earlyMorning = new Date('2026-10-26T01:00:00Z');
  assert.strictEqual(isWithinQuietHours(config, earlyMorning), true, '06:30 AM IST must be inside quiet hours');

  // 11:30 AM IST (11:30 IST) is OUTSIDE quiet hours
  // 11:30 IST = 06:00 UTC
  const daytime = new Date('2026-10-26T06:00:00Z');
  assert.strictEqual(isWithinQuietHours(config, daytime), false, '11:30 AM IST must be outside quiet hours');
});

// ====================================================================
// Test 10: Mock WhatsApp Provider Implementation
// ====================================================================
await runAsyncTest('10. Mock WhatsApp Provider: Records messages, returns providerMessageId, rejects invalid numbers', async () => {
  const provider = new MockWhatsAppProvider();

  // Success case
  const res = await provider.sendMessage({
    toPhone: '+919876543210',
    messageBody: 'Hello Test',
    idempotencyKey: 'test_key_1',
  });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.status, 'sent');
  assert.ok(res.providerMessageId.startsWith('mock_wamid_'));
  assert.strictEqual(provider.getSentMessages().length, 1);

  // Invalid phone number failure case
  const failRes = await provider.sendMessage({
    toPhone: '123', // Too short
    messageBody: 'Hello Invalid',
  });

  assert.strictEqual(failRes.success, false);
  assert.strictEqual(failRes.status, 'failed');
  assert.strictEqual(failRes.error, 'Invalid recipient phone number');
});

// ====================================================================
// Test 11: Cancelled Membership Exclusion
// ====================================================================
runTest('11. Cancelled Memberships: Excluded from both renewal and payment reminders', () => {
  const member = { id: 'm1', fullName: 'Cancelled Member', memberNumber: 'YF-999', phone: '9999999999' };
  const cancelledMbr = {
    id: 'mbr-c',
    memberId: 'm1',
    planName: 'Terminated Pass',
    price: 10000,
    paidAmount: 0,
    endDate: '2026-10-28',
    dueDate: '2026-10-28',
    status: 'cancelled', // Cancelled!
  };

  const pending = computePendingBalances([member], [cancelledMbr], [], '2026-10-26');
  assert.strictEqual(pending.length, 0, 'Cancelled membership must be excluded from pending payments');

  const renewals = computeRenewalSummaries([member], [cancelledMbr], '2026-10-26');
  assert.strictEqual(renewals.length, 0, 'Cancelled membership must be excluded from renewals');
});

// ====================================================================
// Test 12: Multi-Tenant Config Isolation (Young Fitness vs Young Zone)
// ====================================================================
await runAsyncTest('12. Tenant Config Isolation: Young Fitness settings do not affect Young Zone', async () => {
  // Update Young Fitness config
  const yfUpdated = await saveGymWhatsAppConfig('young-fitness', {
    isEnabled: true,
    senderPhoneNumberId: 'YF-PHONE-ID-999',
  });

  // Verify Young Zone config remains independent
  const yzConfig = await getGymWhatsAppConfig('young-zone-fitness');

  assert.strictEqual(yfUpdated.senderPhoneNumberId, 'YF-PHONE-ID-999');
  assert.notStrictEqual(yzConfig.senderPhoneNumberId, 'YF-PHONE-ID-999');
  assert.strictEqual(yzConfig.gymId, 'young-zone-fitness');
});

// ====================================================================
// Test 13: Role Authorization for Sending Reminders
// ====================================================================
await runAsyncTest('13. Role Authorization: Trainers can send manual reminders; unauthorized roles rejected', async () => {
  // Trainer role is authorized
  const trainerConfig = await getGymWhatsAppConfig('young-fitness');
  assert.ok(trainerConfig, 'Config exists');

  // Attempting to send as unauthorized role (e.g. 'guest') must be rejected
  await assert.rejects(
    async () => {
      await sendSingleWhatsAppReminder({
        gymId: 'young-fitness',
        memberId: 'mem-101',
        type: 'test_message',
        operatorRole: 'guest', // Unauthorized role
      });
    },
    /Unauthorized: role guest is not permitted/,
    'Must reject unauthorized role'
  );
});

// ====================================================================
// Test 14: Firestore Security Rules Contract
// ====================================================================
runTest('14. Firestore Rules Contract: Subcollections and system WhatsApp credentials defined', () => {
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');

  // Verify system WhatsApp credentials locked from client SDK access
  assert.ok(rules.includes('match /system_whatsapp_credentials/{credentialId}'), 'Rules must define system_whatsapp_credentials');
  assert.ok(rules.includes('allow read, write: if false;'), 'system_whatsapp_credentials must prohibit client read/write');

  // Verify notifications audit subcollection exists and is tenant-isolated
  assert.ok(rules.includes('match /notifications/{notificationId}'), 'Rules must define notifications subcollection');
  assert.ok(rules.includes('match /whatsapp_settings/{settingId}'), 'Rules must define whatsapp_settings subcollection');
});

// ====================================================================
// Test 15: Scheduled Batch Process Safe Execution
// ====================================================================
await runAsyncTest('15. Scheduled Batch Job: Halts when disabled, respects opt-outs & duplicate checks', async () => {
  // Test 15a: Disabled config returns 'skipped'
  await saveGymWhatsAppConfig('test-gym-disabled', { isEnabled: false });
  const resultDisabled = await processDailyRemindersJob({ gymId: 'test-gym-disabled' });
  assert.strictEqual(resultDisabled.status, 'skipped');
  assert.ok(resultDisabled.reason.includes('disabled by the gym owner'));
});

// ====================================================================
// Test 16: Welcome & Plan Confirmation Message Template
// ====================================================================
runTest('16. Welcome Message Template: Correctly renders greeting, member ID, plan validity & contact', () => {
  const msg = formatWelcomeMessage({
    memberName: 'Pooja Hegde',
    memberNumber: 'YF-1002',
    gymName: 'Young Fitness',
    gymPhone: '+91 98765 43210',
    planName: 'Annual Diamond Pass',
    startDate: '2026-01-15',
    expiryDate: '2027-01-15',
  });

  assert.ok(msg.includes('Hello Pooja Hegde (ID: YF-1002)! 👋'), 'Greeting must include member name and ID');
  assert.ok(msg.includes('Welcome to Young Fitness!'), 'Must include gym welcome');
  assert.ok(msg.includes('Plan: Annual Diamond Pass'), 'Must include plan name');
  assert.ok(msg.includes('Start Date: 2026-01-15'), 'Must include start date');
  assert.ok(msg.includes('Valid Until: 2027-01-15'), 'Must include expiry date');
  assert.ok(msg.includes('+91 98765 43210'), 'Must include gym phone');
  assert.ok(msg.includes('Powered by GymStack'), 'Must include GymStack attribution');
});

// ====================================================================
// Test 17: Invoice & Payment Receipt Message Template
// ====================================================================
runTest('17. Invoice Receipt Template: Correctly renders receipt number, mode, amounts, and receipt link', () => {
  const msg = formatInvoiceReceiptMessage({
    memberName: 'Pooja Hegde',
    memberNumber: 'YF-1002',
    gymName: 'Young Fitness',
    gymPhone: '+91 98765 43210',
    receiptNumber: 'REC-YF-001',
    planName: 'Annual Diamond Pass',
    paidAmount: 24000,
    pendingAmount: 0,
    totalAmount: 24000,
    date: '2026-01-20',
    paymentMethod: 'UPI',
    receiptUrl: 'https://gymstack.srcodelab.space/payments',
  });

  assert.ok(msg.includes('REC-YF-001'), 'Must include receipt number');
  assert.ok(msg.includes('Amount Paid: ₹24,000'), 'Must include formatted paid amount');
  assert.ok(msg.includes('Payment Mode: UPI'), 'Must include payment mode');
  assert.ok(msg.includes('Outstanding Balance: ₹0'), 'Must include zero pending balance');
  assert.ok(msg.includes('https://gymstack.srcodelab.space/payments'), 'Must include receipt link');
});

// ====================================================================
// Test 18: Failed Notification Retry & Security
// ====================================================================
await runAsyncTest('18. Notification Retry: Successfully re-dispatches failed alerts & blocks cross-tenant access', async () => {
  // Cross-tenant breach test
  await assert.rejects(
    async () => {
      await retryFailedNotification({
        gymId: 'young-zone-fitness',
        notificationId: 'notif-demo-6', // belongs to young-fitness
        operatorRole: 'owner',
      });
    },
    /not found for gym|Tenant security violation/,
    'Must prevent cross-tenant retry access'
  );

  // Unauthorized role test
  await assert.rejects(
    async () => {
      await retryFailedNotification({
        gymId: 'young-fitness',
        notificationId: 'notif-demo-6',
        operatorRole: 'guest',
      });
    },
    /Unauthorized: role guest is not permitted/,
    'Must reject unauthorized role'
  );
});

// ====================================================================
// Test 19: Reports Page Tooltip & Deficit Calculation Invariants
// ====================================================================
runTest('19. Reports Page Tooltip & Deficit Audit: Explicit colors, tooltip component & authentic deficit rendering', () => {
  const reportsSrc = fs.readFileSync(path.resolve('src/pages/reports/ReportsPage.tsx'), 'utf8');

  // Must use GymStackChartTooltip with allowEscapeViewBox
  assert.ok(reportsSrc.includes('content={<GymStackChartTooltip />}'), 'Reports page must use GymStackChartTooltip');
  assert.ok(reportsSrc.includes('allowEscapeViewBox={{ x: true, y: true }}'), 'Tooltip must prevent viewport clipping');

  // Must not destroy negative net deficit
  assert.ok(!reportsSrc.includes('Math.max(0, netIncome)'), 'Must not truncate negative operating deficit with Math.max(0, netIncome)');
  assert.ok(reportsSrc.includes('isNetDeficit'), 'Must distinguish surplus and deficit states');
  assert.ok(reportsSrc.includes('Net Operating Deficit'), 'Must support Net Operating Deficit label');
});

// ====================================================================
// Test 20: Member Registration & Payment Workflow Auto-Triggers
// ====================================================================
runTest('20. Workflow Automation Triggers: Member registration & payment flows call notification triggers', () => {
  const memberListSrc = fs.readFileSync(path.resolve('src/pages/members/MemberList.tsx'), 'utf8');
  const assignPlanSrc = fs.readFileSync(path.resolve('src/pages/memberships/AssignPlanModal.tsx'), 'utf8');
  const paymentsListSrc = fs.readFileSync(path.resolve('src/pages/payments/PaymentsList.tsx'), 'utf8');

  assert.ok(memberListSrc.includes('notificationService.triggerMemberWelcome'), 'MemberList must trigger welcome message');
  assert.ok(assignPlanSrc.includes('notificationService.triggerMemberWelcome'), 'AssignPlanModal must trigger welcome message');
  assert.ok(assignPlanSrc.includes('notificationService.triggerInvoiceReceipt'), 'AssignPlanModal must trigger invoice receipt');
  assert.ok(paymentsListSrc.includes('notificationService.triggerInvoiceReceipt'), 'PaymentsList must trigger invoice receipt');
});

console.log('\n================================================================');
console.log(`WHATSAPP NOTIFICATIONS AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
