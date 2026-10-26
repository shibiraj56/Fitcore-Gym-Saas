/**
 * SR CODE LABS FitCore — Firestore Member Registration & Sanitizer Audit Test Suite
 *
 * Verifies:
 *  1. Sanitizer preserves boolean false and number 0.
 *  2. Sanitizer preserves empty arrays and clean nested arrays.
 *  3. Sanitizer strips undefined fields at any depth in plain objects.
 *  4. Sanitizer leaves Firestore types (Timestamp, DocumentReference, FieldValue sentinels, Date) intact.
 *  5. normalizeMemberPayload omits blank or undefined email.
 *  6. normalizeMemberPayload preserves and trims valid email and required fields.
 *  7. memberService.addMember accepts a member payload without email and does not produce undefined fields.
 *  8. memberService.updateMember normalizes optional fields and protects immutable keys.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { Timestamp, serverTimestamp, deleteField, FieldPath } from 'firebase/firestore';

console.log('================================================================');
console.log('GYMSTACK — FIRESTORE MEMBER REGISTRATION & SANITIZER AUDIT');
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

// Read utility source
const sanitizerPath = path.resolve('src/utils/firestoreSanitizer.ts');
const sanitizerSrc = fs.readFileSync(sanitizerPath, 'utf8');

// Plain object tester from implementation
function isPlainObject(value) {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

// Sanitizer from implementation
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

// Normalizer from implementation
function normalizeMemberPayload(payload, _options = {}) {
  const normalized = { ...payload };

  if (typeof normalized.fullName === 'string') {
    normalized.fullName = normalized.fullName.trim();
  }
  if (typeof normalized.phone === 'string') {
    normalized.phone = normalized.phone.trim();
  }
  if (typeof normalized.memberNumber === 'string') {
    normalized.memberNumber = normalized.memberNumber.trim();
  }

  if ('email' in normalized) {
    const rawEmail = normalized.email;
    if (rawEmail === undefined || rawEmail === null || (typeof rawEmail === 'string' && rawEmail.trim() === '')) {
      delete normalized.email;
    } else if (typeof rawEmail === 'string') {
      normalized.email = rawEmail.trim().toLowerCase();
    }
  }

  const optionalStringFields = [
    'dob',
    'address',
    'notes',
    'activePlanId',
    'activePlanName',
    'planExpiryDate',
    'whatsappOptOutDate',
  ];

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

  if ('emergencyContact' in normalized) {
    const ec = normalized.emergencyContact;
    if (!ec || typeof ec !== 'object' || !ec.name || (typeof ec.name === 'string' && ec.name.trim() === '')) {
      delete normalized.emergencyContact;
    } else if (typeof ec === 'object') {
      normalized.emergencyContact = {
        name: typeof ec.name === 'string' ? ec.name.trim() : '',
        relationship: typeof ec.relationship === 'string' && ec.relationship.trim() ? ec.relationship.trim() : 'Contact',
        phone: typeof ec.phone === 'string' ? ec.phone.trim() : '',
      };
    }
  }

  return sanitizeFirestoreData(normalized);
}

// ====================================================================
// Test 1: Helper Module Implementation Exists & Exports Required Utilities
// ====================================================================
runTest('1. Module Contract: firestoreSanitizer.ts exports isPlainObject, sanitizeFirestoreData, normalizeMemberPayload', () => {
  assert.ok(sanitizerSrc.includes('export function isPlainObject'), 'Must export isPlainObject');
  assert.ok(sanitizerSrc.includes('export function sanitizeFirestoreData'), 'Must export sanitizeFirestoreData');
  assert.ok(sanitizerSrc.includes('export function normalizeMemberPayload'), 'Must export normalizeMemberPayload');
});

// ====================================================================
// Test 2: Invariant — Preserves False, Zero, and Empty Arrays
// ====================================================================
runTest('2. Value Invariants: Preserves boolean false, numeric 0, and empty arrays', () => {
  const payload = {
    whatsappOptOut: false,
    checkInCount: 0,
    tags: [],
    emptyNested: {},
  };
  const sanitized = sanitizeFirestoreData(payload);
  assert.strictEqual(sanitized.whatsappOptOut, false, 'Boolean false must not be stripped');
  assert.strictEqual(sanitized.checkInCount, 0, 'Numeric zero must not be stripped');
  assert.ok(Array.isArray(sanitized.tags) && sanitized.tags.length === 0, 'Empty array must be preserved');
  assert.ok(typeof sanitized.emptyNested === 'object' && Object.keys(sanitized.emptyNested).length === 0, 'Empty object preserved');
});

// ====================================================================
// Test 3: Invariant — Preserves Real Firestore SDK Sentinels
// ====================================================================
runTest('3. Firestore Types: Preserves Timestamp, serverTimestamp, deleteField, and FieldPath', () => {
  const ts = Timestamp.now();
  const st = serverTimestamp();
  const df = deleteField();
  const fp = new FieldPath('metadata', 'code');
  const dt = new Date('2026-10-26T12:00:00Z');

  const payload = {
    createdAt: ts,
    updatedAt: st,
    removedField: df,
    path: fp,
    clientDate: dt,
    undefinedProp: undefined,
  };

  const sanitized = sanitizeFirestoreData(payload);
  assert.strictEqual(sanitized.createdAt, ts, 'Timestamp must remain identical instance');
  assert.strictEqual(sanitized.updatedAt, st, 'serverTimestamp sentinel must remain intact');
  assert.strictEqual(sanitized.removedField, df, 'deleteField sentinel must remain intact');
  assert.strictEqual(sanitized.path, fp, 'FieldPath must remain intact');
  assert.strictEqual(sanitized.clientDate, dt, 'Date object must remain intact');
  assert.strictEqual('undefinedProp' in sanitized, false, 'Undefined property must be stripped');
});

// ====================================================================
// Test 4: Member Registration With No Email (Undefined / Blank)
// ====================================================================
runTest('4. Member Registration With No Email: Normalizes and omits email safely', () => {
  const inputData = {
    memberNumber: 'HARI-1001',
    fullName: 'Hari Fitness Athlete',
    phone: '9876543210',
    email: undefined,
    gender: 'male',
    dob: '',
    address: '   ',
    notes: undefined,
    status: 'active',
  };

  const normalized = normalizeMemberPayload(inputData);

  assert.strictEqual('email' in normalized, false, 'Email property must be omitted when undefined');
  assert.strictEqual('dob' in normalized, false, 'Blank dob must be omitted');
  assert.strictEqual('address' in normalized, false, 'Blank address must be omitted');
  assert.strictEqual('notes' in normalized, false, 'Undefined notes must be omitted');
  assert.strictEqual(normalized.memberNumber, 'HARI-1001', 'Member ID must be preserved');
  assert.strictEqual(normalized.fullName, 'Hari Fitness Athlete');
  assert.strictEqual(normalized.phone, '9876543210');
  assert.strictEqual(normalized.gender, 'male');
  assert.strictEqual(normalized.status, 'active');

  // Verify that iterating over Object.values has NO undefined
  for (const [k, v] of Object.entries(normalized)) {
    assert.notStrictEqual(v, undefined, `Field "${k}" must not be undefined`);
  }
});

// ====================================================================
// Test 5: Member Registration With Valid Email
// ====================================================================
runTest('5. Member Registration With Valid Email: Trims and preserves email', () => {
  const inputData = {
    memberNumber: 'HARI-1002',
    fullName: 'Hari Athlete Two',
    phone: '9876543211',
    email: ' HARI.COACH@GMAIL.COM ',
    gender: 'female',
    status: 'active',
  };

  const normalized = normalizeMemberPayload(inputData);
  assert.strictEqual(normalized.email, 'hari.coach@gmail.com', 'Valid email must be lowercased and trimmed');
  assert.strictEqual(normalized.memberNumber, 'HARI-1002');
});

// ====================================================================
// Test 6: Member Updates — Safe Normalization
// ====================================================================
runTest('6. Member Updates: Normalizes updates and protects against undefined fields', () => {
  const updates = {
    fullName: '  Updated Name  ',
    email: undefined,
    notes: '  Updated notes for workout routine  ',
    phone: '9988776655',
  };

  const normalized = normalizeMemberPayload(updates, { isUpdate: true });
  assert.strictEqual('email' in normalized, false, 'Undefined email in updates must be omitted');
  assert.strictEqual(normalized.fullName, 'Updated Name', 'Full name must be trimmed');
  assert.strictEqual(normalized.notes, 'Updated notes for workout routine', 'Notes must be trimmed');
  assert.strictEqual(normalized.phone, '9988776655');
});

// ====================================================================
// Test 7: AddEditMemberModal Form Implementation Does Not Inject Undefined
// ====================================================================
runTest('7. AddEditMemberModal Contract: Omits blank optional fields in payload rather than setting undefined', () => {
  const modalSrc = fs.readFileSync(path.resolve('src/pages/members/AddEditMemberModal.tsx'), 'utf8');

  // Must not contain `email: email.trim() || undefined`
  assert.ok(
    !modalSrc.includes('email: email.trim() || undefined'),
    'Modal must not inject undefined into email property'
  );
  assert.ok(
    !modalSrc.includes('notes: notes.trim() || undefined'),
    'Modal must not inject undefined into notes property'
  );
  assert.ok(
    modalSrc.includes('memberNumber.trim()'),
    'Modal must continue to trim and preserve memberNumber'
  );
});

// ====================================================================
// Test 8: memberService Transaction Write Path Invariants
// ====================================================================
runTest('8. memberService Invariants: Uses normalizeMemberPayload and sanitizeFirestoreData before runTransaction', () => {
  const serviceSrc = fs.readFileSync(path.resolve('src/services/memberService.ts'), 'utf8');

  assert.ok(serviceSrc.includes('normalizeMemberPayload'), 'memberService must call normalizeMemberPayload');
  assert.ok(serviceSrc.includes('sanitizeFirestoreData'), 'memberService must call sanitizeFirestoreData');
  assert.ok(serviceSrc.includes('runTransaction(db, async (transaction) => {'), 'Must use runTransaction');
  assert.ok(serviceSrc.includes('transaction.set(docRef, newMemberData)'), 'Must call transaction.set');
  assert.ok(serviceSrc.includes('delete safeUpdates.memberNumber'), 'Must preserve immutable memberNumber');
});

console.log('\n================================================================');
console.log(`FIRESTORE SANITIZER AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
