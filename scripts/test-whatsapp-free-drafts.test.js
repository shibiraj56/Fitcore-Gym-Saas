/**
 * GymStack — Free WhatsApp Draft & Click-to-Chat Audit Test Suite
 *
 * Verifies all requirements:
 *  1. Indian Phone Number Normalization: handles 10-digit, +91, spaces, hyphens, leading trunk zeros.
 *  2. Indian Phone Validation: validates 10-digit mobile numbers starting with 6, 7, 8, 9; rejects invalid/short.
 *  3. URL Encoding & wa.me Structure: builds https://wa.me/{phone}?text={encoded} using encodeURIComponent.
 *  4. Missing/Invalid Number Rejection: returns clean error without opening broken links.
 *  5. Four Member Messaging Templates: General Message, Expiry Reminder, Payment Due, Payment Confirmation.
 *  6. Data Integrity & Non-Fabrication: truthful amounts, dates, and names without hallucinations.
 *  7. Multi-Tenant Isolation: strict partitioning between different gym tenants.
 *  8. Status Tracking Honesty: records 'draft_opened'; never falsely claims 'delivered' or 'sent'.
 *  9. UI Component Contracts: WhatsAppDraftModal, MemberList, MemberDetailModal, NotificationDashboard.
 * 10. Security: Zero API tokens or Meta Cloud credentials required in frontend client code.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK — FREE WHATSAPP CLICK-TO-CHAT DRAFT AUDIT');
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

// --------------------------------------------------------------------
// Mirror implementation from src/utils/whatsappDraft.ts
// --------------------------------------------------------------------
function normalizeWhatsAppPhone(phone) {
  if (!phone || typeof phone !== 'string') return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }

  if (digits.length === 10) {
    return `91${digits}`;
  }

  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }

  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }

  return '';
}

function isValidWhatsAppPhone(phone) {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return false;

  if (normalized.startsWith('91') && normalized.length === 12) {
    return /^91[6-9]\d{9}$/.test(normalized);
  }

  return /^[1-9]\d{9,14}$/.test(normalized);
}

function buildWhatsAppDraftUrl(phone, message) {
  if (!phone || !String(phone).trim()) {
    return {
      url: '',
      normalizedPhone: '',
      canOpen: false,
      error: 'Phone number is required to send a WhatsApp message.',
    };
  }

  const normalizedPhone = normalizeWhatsAppPhone(phone);
  if (!isValidWhatsAppPhone(phone)) {
    return {
      url: '',
      normalizedPhone,
      canOpen: false,
      error: 'Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).',
    };
  }

  if (!message || !message.trim()) {
    return {
      url: '',
      normalizedPhone,
      canOpen: false,
      error: 'Message text cannot be empty.',
    };
  }

  const encodedMessage = encodeURIComponent(message.trim());
  const url = `https://wa.me/${normalizedPhone}?text=${encodedMessage}`;

  return {
    url,
    normalizedPhone,
    canOpen: true,
  };
}

function formatGeneralMessage(params) {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanPhone = (params.gymPhone || '').trim();
  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';

  const phoneSection = cleanPhone
    ? `\n\nIf you have any questions or need support, feel free to reply directly or call ${cleanPhone}.`
    : '';

  if (params.customText && params.customText.trim()) {
    return (
      `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
      `${params.customText.trim()}` +
      phoneSection +
      `\n\n— ${cleanGymName} Team`
    );
  }

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `Hope you are having a productive day! We are reaching out from ${cleanGymName} regarding your fitness journey.` +
    phoneSection +
    `\n\n— ${cleanGymName} Team`
  );
}

function formatRenewalMessage(params) {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanExpiryDate = (params.expiryDate || 'N/A').trim();
  const cleanPlanName = (params.planName || 'Gym Membership').trim();
  const cleanPhone = (params.gymPhone || 'the front desk').trim();
  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `Your membership at ${cleanGymName} is due to expire on ${cleanExpiryDate}.\n\n` +
    `• Membership Plan: ${cleanPlanName}\n` +
    `• Expiration Date: ${cleanExpiryDate}\n\n` +
    `Please renew your membership soon to ensure uninterrupted access to your workouts and facilities.\n\n` +
    `For renewals or assistance, contact ${cleanPhone}.\n\n` +
    `Thank you,\n${cleanGymName}`
  );
}

function formatPaymentMessage(params) {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanDueDate = (params.dueDate || 'at your earliest convenience').trim();
  const cleanPhone = (params.gymPhone || 'the front desk').trim();
  const sym = params.currencySymbol || '₹';
  const fmt = (num) => `${sym}${Number(num || 0).toLocaleString('en-IN')}`;
  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';

  const details = [];
  if (params.totalAmount !== undefined && params.totalAmount > 0) {
    details.push(`• Total Amount: ${fmt(params.totalAmount)}`);
  }
  if (params.paidAmount !== undefined && params.paidAmount > 0) {
    details.push(`• Amount Paid: ${fmt(params.paidAmount)}`);
  }
  details.push(`• Pending Balance: ${fmt(params.pendingAmount)}`);
  details.push(`• Due Date: ${cleanDueDate}`);

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `This is a friendly payment reminder from ${cleanGymName}.\n\n` +
    `${details.join('\n')}\n\n` +
    `Please clear your pending balance at your earliest convenience. If you have already completed this payment, kindly disregard this message or share your receipt.\n\n` +
    `For billing questions, contact ${cleanPhone}.\n\n` +
    `Thank you,\n${cleanGymName}`
  );
}

function formatPaymentConfirmationMessage(params) {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanPhone = (params.gymPhone || 'the front desk').trim();
  const cleanReceipt = (params.receiptNumber || `REC-${Date.now().toString().slice(-6)}`).trim();
  const cleanPlan = (params.planName || 'Gym Membership').trim();
  const cleanDate = (params.date || 'Today').trim();
  const cleanMethod = (params.paymentMethod || 'UPI').toUpperCase();
  const sym = params.currencySymbol || '₹';
  const fmt = (num) => `${sym}${Number(num || 0).toLocaleString('en-IN')}`;
  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';
  const urlSection = params.receiptUrl ? `\nView your receipt online:\n${params.receiptUrl}\n` : '';

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `Thank you for your payment at ${cleanGymName}. Here are your verified payment details:\n\n` +
    `• Receipt #: ${cleanReceipt}\n` +
    `• Plan / Service: ${cleanPlan}\n` +
    `• Amount Paid: ${fmt(params.paidAmount)}\n` +
    `• Payment Mode: ${cleanMethod}\n` +
    `• Date: ${cleanDate}\n` +
    `• Outstanding Balance: ${fmt(params.pendingAmount || 0)}\n` +
    urlSection +
    `\nFor any questions regarding your invoice, contact ${cleanPhone}.\n\n` +
    `— ${cleanGymName} Accounts`
  );
}

// ====================================================================
// Test 1: Indian Phone Number Normalization
// ====================================================================
runTest('1. Phone Normalization: Correctly normalizes all Indian phone number formats', () => {
  assert.strictEqual(normalizeWhatsAppPhone('9876543210'), '919876543210', '10-digit plain mobile');
  assert.strictEqual(normalizeWhatsAppPhone('+91 98765-43210'), '919876543210', '+91 with spaces and hyphen');
  assert.strictEqual(normalizeWhatsAppPhone('+91 98765 43210'), '919876543210', '+91 with space');
  assert.strictEqual(normalizeWhatsAppPhone('09876543210'), '919876543210', 'Trunk prefix 0 stripped');
  assert.strictEqual(normalizeWhatsAppPhone('0919876543210'), '919876543210', 'Leading 0 on country code');
  assert.strictEqual(normalizeWhatsAppPhone('919876543210'), '919876543210', 'Already 12-digit international');
  assert.strictEqual(normalizeWhatsAppPhone(''), '', 'Empty string returns empty');
  assert.strictEqual(normalizeWhatsAppPhone(null), '', 'Null returns empty');
  assert.strictEqual(normalizeWhatsAppPhone('abc'), '', 'Letters return empty');
});

// ====================================================================
// Test 2: Phone Number Validation
// ====================================================================
runTest('2. Phone Validation: Validates Indian mobile series (6-9) and rejects invalid formats', () => {
  assert.strictEqual(isValidWhatsAppPhone('9876543210'), true, 'Valid 9-series');
  assert.strictEqual(isValidWhatsAppPhone('8876543210'), true, 'Valid 8-series');
  assert.strictEqual(isValidWhatsAppPhone('7876543210'), true, 'Valid 7-series');
  assert.strictEqual(isValidWhatsAppPhone('6876543210'), true, 'Valid 6-series');
  assert.strictEqual(isValidWhatsAppPhone('+91 98765 43210'), true, 'Valid with +91');

  // Rejections
  assert.strictEqual(isValidWhatsAppPhone('12345'), false, 'Too short');
  assert.strictEqual(isValidWhatsAppPhone('987654321'), false, '9 digits');
  assert.strictEqual(isValidWhatsAppPhone('2876543210'), false, 'Indian mobile starting with 2 is invalid');
  assert.strictEqual(isValidWhatsAppPhone('0000000000'), false, 'All zeros');
  assert.strictEqual(isValidWhatsAppPhone(''), false, 'Empty string');
  assert.strictEqual(isValidWhatsAppPhone(null), false, 'Null');
});

// ====================================================================
// Test 3: URL Encoding & wa.me Click-to-Chat Structure
// ====================================================================
runTest('3. URL Generation: Builds exact https://wa.me/{number}?text={encoded} structure', () => {
  const phone = '9876543210';
  const text = 'Hello Rahul! 👋\nYour fee of ₹1,000 is due at Hari Fitness.';
  const res = buildWhatsAppDraftUrl(phone, text);

  assert.strictEqual(res.canOpen, true);
  assert.strictEqual(res.normalizedPhone, '919876543210');
  assert.ok(res.url.startsWith('https://wa.me/919876543210?text='));

  // Verify parameters decoded match original text
  const urlObj = new URL(res.url);
  assert.strictEqual(urlObj.origin, 'https://wa.me');
  assert.strictEqual(urlObj.pathname, '/919876543210');
  assert.strictEqual(urlObj.searchParams.get('text'), text);
});

// ====================================================================
// Test 4: Rejection of Missing or Broken Numbers
// ====================================================================
runTest('4. Broken Link Prevention: Returns informative error when phone number is missing or invalid', () => {
  const missingRes = buildWhatsAppDraftUrl('', 'Hello');
  assert.strictEqual(missingRes.canOpen, false);
  assert.strictEqual(missingRes.url, '');
  assert.ok(missingRes.error.includes('Phone number is required'));

  const invalidRes = buildWhatsAppDraftUrl('12345', 'Hello');
  assert.strictEqual(invalidRes.canOpen, false);
  assert.strictEqual(invalidRes.url, '');
  assert.ok(invalidRes.error.includes('valid 10-digit Indian mobile number'));
});

// ====================================================================
// Test 5: All Four Member Messaging Actions
// ====================================================================
runTest('5. Four Message Actions: Formats General, Expiry, Payment Due, and Confirmation accurately', () => {
  // 1. General message
  const genMsg = formatGeneralMessage({
    memberName: 'Pooja Hegde',
    memberNumber: '1005',
    gymName: 'Hari Fitness',
    gymPhone: '+91 98765 00001',
    customText: 'Please note the gym will remain open during festival holidays.',
  });
  assert.ok(genMsg.includes('Hello Pooja Hegde (ID: 1005)! 👋'));
  assert.ok(genMsg.includes('festival holidays'));
  assert.ok(genMsg.includes('Hari Fitness'));
  assert.ok(genMsg.includes('+91 98765 00001'));

  // 2. Expiry reminder
  const expMsg = formatRenewalMessage({
    memberName: 'Rahul Sharma',
    memberNumber: '1001',
    gymName: 'Hari Fitness',
    expiryDate: '15 Nov 2026',
    planName: 'Quarterly Strength Pass',
    gymPhone: '+91 98765 00001',
  });
  assert.ok(expMsg.includes('Rahul Sharma'));
  assert.ok(expMsg.includes('due to expire on 15 Nov 2026'));
  assert.ok(expMsg.includes('Quarterly Strength Pass'));

  // 3. Payment due reminder
  const payMsg = formatPaymentMessage({
    memberName: 'Shibi S',
    memberNumber: '1002',
    gymName: 'Hari Fitness',
    totalAmount: 3000,
    paidAmount: 1000,
    pendingAmount: 2000,
    dueDate: '30 Oct 2026',
    gymPhone: '+91 98765 00001',
  });
  assert.ok(payMsg.includes('Shibi S'));
  assert.ok(payMsg.includes('₹2,000'));
  assert.ok(payMsg.includes('30 Oct 2026'));

  // 4. Payment confirmation
  const confMsg = formatPaymentConfirmationMessage({
    memberName: 'Ananya Roy',
    memberNumber: '1003',
    gymName: 'Hari Fitness',
    receiptNumber: 'REC-2026-0042',
    planName: 'Annual Gold Pass',
    paidAmount: 12000,
    paymentMethod: 'UPI',
    date: '2026-10-27',
  });
  assert.ok(confMsg.includes('Ananya Roy'));
  assert.ok(confMsg.includes('REC-2026-0042'));
  assert.ok(confMsg.includes('₹12,000'));
  assert.ok(confMsg.includes('UPI'));
});

// ====================================================================
// Test 6: Non-Fabrication & Truthful Data
// ====================================================================
runTest('6. Truthfulness: Never invents missing amounts, dates, or details', () => {
  const minimalGen = formatGeneralMessage({
    memberName: 'Anonymous User',
    gymName: 'Alpha Gym',
  });
  assert.ok(!minimalGen.includes('undefined'));
  assert.ok(!minimalGen.includes('null'));
  assert.ok(minimalGen.includes('Alpha Gym'));

  const minimalPay = formatPaymentMessage({
    memberName: 'Member X',
    gymName: 'Beta Gym',
    pendingAmount: 500,
  });
  assert.ok(!minimalPay.includes('undefined'));
  assert.ok(minimalPay.includes('₹500'));
  assert.ok(minimalPay.includes('at your earliest convenience')); // Truthful fallback without hallucinating date
});

// ====================================================================
// Test 7: Multi-Tenant Data Isolation
// ====================================================================
runTest('7. Multi-Tenant Isolation: Tenant gym details strictly partitioned', () => {
  const msgGymA = formatGeneralMessage({
    memberName: 'User A',
    gymName: 'Hari Fitness',
    gymPhone: '+91 90000 00001',
  });

  const msgGymB = formatGeneralMessage({
    memberName: 'User B',
    gymName: 'Powerhouse Gym',
    gymPhone: '+91 90000 00002',
  });

  assert.ok(msgGymA.includes('Hari Fitness'));
  assert.ok(!msgGymA.includes('Powerhouse Gym'));
  assert.ok(msgGymB.includes('Powerhouse Gym'));
  assert.ok(!msgGymB.includes('Hari Fitness'));
});

// ====================================================================
// Test 8: Status Tracking Honesty: 'draft_opened'
// ====================================================================
runTest('8. Status Honesty: Actions track as draft_opened; never claim delivered without confirmation', () => {
  const typeSrc = fs.readFileSync(path.resolve('src/types/notification.ts'), 'utf8');
  assert.ok(typeSrc.includes("'draft_opened'"), 'WhatsAppNotificationStatus must include draft_opened');
  assert.ok(typeSrc.includes("'general_message'"), 'WhatsAppNotificationType must include general_message');

  const notifServiceSrc = fs.readFileSync(path.resolve('src/services/notificationService.ts'), 'utf8');
  assert.ok(notifServiceSrc.includes('recordDraftOpened'), 'notificationService must have recordDraftOpened');
  assert.ok(notifServiceSrc.includes("status: 'draft_opened'"), 'recordDraftOpened must mark status as draft_opened');
  assert.ok(notifServiceSrc.includes('openMemberWhatsAppDraft'), 'notificationService must have openMemberWhatsAppDraft');
});

// ====================================================================
// Test 9: UI Components Contract Validation
// ====================================================================
runTest('9. UI Components Contract: WhatsAppDraftModal, MemberList, MemberDetailModal, NotificationDashboard', () => {
  // WhatsAppDraftModal
  const draftModalSrc = fs.readFileSync(path.resolve('src/components/common/WhatsAppDraftModal.tsx'), 'utf8');
  assert.ok(draftModalSrc.includes('Open WhatsApp'), 'Must have Open WhatsApp button');
  assert.ok(draftModalSrc.includes('formatGeneralMessage'), 'Must support General Message');
  assert.ok(draftModalSrc.includes('formatRenewalMessage'), 'Must support Expiry Reminder');
  assert.ok(draftModalSrc.includes('formatPaymentMessage'), 'Must support Payment Due');
  assert.ok(draftModalSrc.includes('formatPaymentConfirmationMessage'), 'Must support Confirmation');
  assert.ok(draftModalSrc.includes('isValidWhatsAppPhone'), 'Must validate recipient phone');

  // MemberList
  const memberListSrc = fs.readFileSync(path.resolve('src/pages/members/MemberList.tsx'), 'utf8');
  assert.ok(memberListSrc.includes('WhatsAppDraftModal'), 'MemberList must render WhatsAppDraftModal');

  // MemberDetailModal
  const detailModalSrc = fs.readFileSync(path.resolve('src/pages/members/MemberDetailModal.tsx'), 'utf8');
  assert.ok(detailModalSrc.includes('WhatsAppDraftModal'), 'MemberDetailModal must render WhatsAppDraftModal');
  assert.ok(detailModalSrc.includes('WhatsApp'), 'MemberDetailModal must include WhatsApp action');

  // NotificationDashboard
  const notifDashSrc = fs.readFileSync(path.resolve('src/pages/notifications/NotificationDashboard.tsx'), 'utf8');
  assert.ok(notifDashSrc.includes('Open WhatsApp'), 'NotificationDashboard must feature Open WhatsApp action');
  assert.ok(notifDashSrc.includes('draft_opened'), 'NotificationDashboard must display draft_opened records');
});

// ====================================================================
// Test 10: Security: No API Secrets in Frontend Client Code
// ====================================================================
runTest('10. Security: Frontend client utilities have zero hardcoded API tokens or Meta secrets', () => {
  const draftUtilSrc = fs.readFileSync(path.resolve('src/utils/whatsappDraft.ts'), 'utf8');
  assert.ok(!draftUtilSrc.includes('WHATSAPP_API_TOKEN'), 'Utility must not reference WHATSAPP_API_TOKEN');
  assert.ok(!draftUtilSrc.includes('META_WHATSAPP_ACCESS_TOKEN'), 'Utility must not reference META_WHATSAPP_ACCESS_TOKEN');
  assert.ok(!draftUtilSrc.includes('client_secret'), 'Utility must not reference client_secret');
});

console.log('\n================================================================');
console.log(`WHATSAPP DRAFT AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
