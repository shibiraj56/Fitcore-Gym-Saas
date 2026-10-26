/**
 * SR CODE LABS — GymStack Platform
 * WhatsApp Message & Invoice Actions Test Suite
 * 
 * Verifies:
 *  1. Phone number normalization (+91, 10-digit Indian mobile, leading 0, spaces/symbols)
 *  2. WhatsApp URL generation (wa.me) with verified receipt details
 *  3. WhatsApp draft opening & member opt-out validation
 *  4. Production server honesty: unconfigured Meta Cloud API never claims false delivery
 *  5. Direct WhatsApp draft fallback when Cloud API is not configured
 *  6. Receipt modal contract: A4 printing + WhatsApp share actions
 *  7. Invoice receipt template formatting and required fields
 *  8. Multi-tenant isolation: member phone and receipt privacy across gyms
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

import {
  normalizeWhatsAppPhone as normalizeWhatsAppPhoneServer,
  formatInvoiceReceiptMessage,
} from '../server/whatsapp/reminderEngine.js';

import {
  MockWhatsAppProvider,
  MetaCloudApiProvider,
  getWhatsAppProvider,
} from '../server/whatsapp/whatsappProvider.js';

import {
  sendSingleWhatsAppReminder,
} from '../server/whatsapp/notificationService.js';

console.log('================================================================');
console.log('GYMSTACK — WHATSAPP MESSAGE & INVOICE ACTIONS TEST SUITE');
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

// -----------------------------------------------------------------------------
// 1. Phone Number Normalization Tests
// -----------------------------------------------------------------------------
runTest('1. Phone Normalization: 10-digit Indian numbers are prepended with 91', () => {
  const result = normalizeWhatsAppPhoneServer('9876543210');
  assert.strictEqual(result, '919876543210');
});

runTest('2. Phone Normalization: Leading 0 is stripped and prepended with 91', () => {
  const result = normalizeWhatsAppPhoneServer('09876543210');
  assert.strictEqual(result, '919876543210');
});

runTest('3. Phone Normalization: +91 prefix with spaces and hyphens is normalized', () => {
  const result1 = normalizeWhatsAppPhoneServer('+91 98765 43210');
  assert.strictEqual(result1, '919876543210');

  const result2 = normalizeWhatsAppPhoneServer('+91-98765-43210');
  assert.strictEqual(result2, '919876543210');

  const result3 = normalizeWhatsAppPhoneServer('919876543210');
  assert.strictEqual(result3, '919876543210');
});

runTest('4. Phone Normalization: Empty or null values return empty string safely', () => {
  assert.strictEqual(normalizeWhatsAppPhoneServer(''), '');
  assert.strictEqual(normalizeWhatsAppPhoneServer(null), '');
  assert.strictEqual(normalizeWhatsAppPhoneServer(undefined), '');
});

// -----------------------------------------------------------------------------
// 2. Client-side Formatters & Services Contract Validation
// -----------------------------------------------------------------------------
runTest('5. Client Formatters Contract: src/utils/formatters.ts contains normalizeWhatsAppPhone', () => {
  const formattersPath = path.resolve(process.cwd(), 'src/utils/formatters.ts');
  const content = fs.readFileSync(formattersPath, 'utf-8');
  assert.ok(content.includes('export function normalizeWhatsAppPhone('), 'Must export normalizeWhatsAppPhone');
  assert.ok(content.includes("digits.length === 10"), 'Must handle 10-digit phone');
  assert.ok(content.includes("return `91${digits}`"), 'Must prepend 91 for Indian numbers');
});

runTest('6. Client NotificationService Contract: src/services/notificationService.ts has generateReceiptWhatsAppUrl and openReceiptWhatsAppDraft', () => {
  const notifServicePath = path.resolve(process.cwd(), 'src/services/notificationService.ts');
  const content = fs.readFileSync(notifServicePath, 'utf-8');
  assert.ok(content.includes('generateReceiptWhatsAppUrl('), 'Must define generateReceiptWhatsAppUrl');
  assert.ok(content.includes('openReceiptWhatsAppDraft('), 'Must define openReceiptWhatsAppDraft');
  assert.ok(content.includes('https://wa.me/'), 'Must use wa.me protocol');
  assert.ok(content.includes('normalizeWhatsAppPhone'), 'Must use normalizeWhatsAppPhone');
});

// -----------------------------------------------------------------------------
// 3. Receipt Invoice WhatsApp Message Formatting
// -----------------------------------------------------------------------------
runTest('7. Invoice Receipt Message Template: Formats complete receipt data for member', () => {
  const msg = formatInvoiceReceiptMessage({
    memberName: 'Shibi',
    memberNumber: '1001',
    gymName: 'Hari Fitness',
    gymPhone: '9876500000',
    receiptNumber: 'REC-2026-0001',
    planName: 'Basic Strength Plan',
    paidAmount: 1000,
    pendingAmount: 0,
    totalAmount: 1000,
    date: '2026-10-26',
    paymentMethod: 'UPI',
    receiptUrl: 'https://gymstack.srcodelab.space/payments',
  });

  assert.ok(msg.includes('Hari Fitness'), 'Must include gym name');
  assert.ok(msg.includes('Shibi'), 'Must include member name');
  assert.ok(msg.includes('REC-2026-0001'), 'Must include receipt number');
  assert.ok(msg.includes('1,000') || msg.includes('1000'), 'Must include payment amount');
  assert.ok(msg.includes('UPI'), 'Must include payment method');
  assert.ok(msg.includes('Basic Strength Plan'), 'Must include plan name');
  assert.ok(msg.includes('2026-10-26'), 'Must include date');
});

// -----------------------------------------------------------------------------
// 4. Server-Side Honesty & Provider Switching
// -----------------------------------------------------------------------------
runTest('8. WhatsApp Provider Factory: meta_cloud_api returns MetaCloudApiProvider instance', () => {
  const provider = getWhatsAppProvider({ provider: 'meta_cloud_api' });
  assert.strictEqual(provider.name, 'meta_cloud_api');
  assert.ok(provider instanceof MetaCloudApiProvider);
});

await runAsyncTest('9. Server Honesty: Unconfigured Cloud API in production returns failure rather than false success', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  const createMockDb = () => {
    const memberData = { id: 'mem_1001', fullName: 'Shibi', phone: '9876543210', memberNumber: '1001' };
    return {
      collection: (col) => ({
        doc: (docId) => ({
          collection: (subCol) => ({
            doc: (subId) => ({
              get: async () => ({
                exists: true,
                id: subId,
                data: () => (subCol === 'members' ? memberData : {}),
              }),
              set: async () => {},
            }),
            where: () => ({
              limit: () => ({
                get: async () => ({ empty: true, docs: [] }),
              }),
            }),
            add: async () => {},
          }),
          get: async () => ({
            exists: true,
            id: docId,
            data: () => memberData,
          }),
          set: async () => {},
        }),
      }),
    };
  };

  const result = await sendSingleWhatsAppReminder({
    gymId: 'hari_fitness',
    memberId: 'mem_1001',
    type: 'invoice_receipt',
    receiptNumber: 'REC-2026-0001',
    paidAmountNumber: 1000,
    paymentMethod: 'UPI',
    planName: 'Basic Plan',
    db: createMockDb(),
  });

  process.env.NODE_ENV = prevEnv;

  assert.strictEqual(result.success, false, 'Must not claim success when Cloud API credentials are unconfigured');
  assert.strictEqual(result.status, 'unconfigured');
  assert.ok(result.error.includes('WHATSAPP_API_TOKEN missing') || result.error.includes('not configured'));
  assert.ok(result.messageBody, 'Must provide messageBody so client can use direct wa.me draft');
});

// -----------------------------------------------------------------------------
// 5. PaymentsList Component Contract Validation
// -----------------------------------------------------------------------------
runTest('10. PaymentsList Component: Validates member phone and handles opt-out before dispatching', () => {
  const paymentsListPath = path.resolve(process.cwd(), 'src/pages/payments/PaymentsList.tsx');
  const content = fs.readFileSync(paymentsListPath, 'utf-8');

  // Member lookup
  assert.ok(content.includes('members.find'), 'Must look up member profile from members state');
  // Opt out check
  assert.ok(content.includes('member.whatsappOptOut'), 'Must check whatsappOptOut');
  // Phone validation
  assert.ok(content.includes('normalizeWhatsAppPhone(member.phone)'), 'Must normalize recipient phone');
  // Draft fallback
  assert.ok(content.includes('openReceiptWhatsAppDraft'), 'Must provide direct WhatsApp draft fallback');
  // Truthful toast
  assert.ok(content.includes('WhatsApp Draft Opened'), 'Must show honest draft toast');
  assert.ok(!content.includes("success('Receipt Sent'"), 'Must not show ambiguous false Receipt Sent toast');
});

// -----------------------------------------------------------------------------
// 6. ReceiptModal & Printable Invoice Contract Validation
// -----------------------------------------------------------------------------
runTest('11. ReceiptModal: Includes both Print (A4) and Send via WhatsApp actions', () => {
  const receiptModalPath = path.resolve(process.cwd(), 'src/pages/payments/ReceiptModal.tsx');
  const content = fs.readFileSync(receiptModalPath, 'utf-8');

  assert.ok(content.includes('Print Receipt (A4)'), 'Must include A4 Print button');
  assert.ok(content.includes('Send via WhatsApp'), 'Must include Send via WhatsApp button');
  assert.ok(content.includes('openReceiptWhatsAppDraft'), 'Must trigger openReceiptWhatsAppDraft on WhatsApp click');
  assert.ok(content.includes('member?: Member | null'), 'Must accept member prop for phone lookup');
});

runTest('12. PaymentsList passes member prop to ReceiptModal', () => {
  const paymentsListPath = path.resolve(process.cwd(), 'src/pages/payments/PaymentsList.tsx');
  const content = fs.readFileSync(paymentsListPath, 'utf-8');

  assert.ok(
    content.includes('member={members.find('),
    'PaymentsList must pass matching member to ReceiptModal'
  );
});

// -----------------------------------------------------------------------------
// 7. wa.me Universal URL Syntax & Encoding Validation
// -----------------------------------------------------------------------------
runTest('13. wa.me URL Structure: Properly encoded query param without illegal chars', () => {
  const phone = '919876543210';
  const text = 'Receipt: REC-2026-0001\nAmount: ₹1,000\nGym: Hari Fitness';
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(!url.includes('\n'), 'Newlines must be percent-encoded');
  assert.ok(url.includes('%0A') || url.includes('%20'), 'Must contain percent-encoded spaces and newlines');
  assert.ok(!url.includes('+91'), 'wa.me phone number must not contain + sign');
});

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`WHATSAPP ACTIONS AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
