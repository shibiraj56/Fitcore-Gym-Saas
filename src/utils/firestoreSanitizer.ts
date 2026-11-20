/**
 * Reusable utility for sanitizing and normalizing Firestore payloads.
 * Prevents "Unsupported field value: undefined" errors during document writes.
 */

/**
 * Checks whether a given value is a plain JavaScript object (created via {} or Object.create(null)).
 * Returns false for instances of classes, custom prototypes, and Firestore sentinels/types
 * such as Timestamp, DocumentReference, FieldValue, Date, RegExp, etc.
 */
export function isPlainObject(value: unknown): value is Record<string, any> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

/**
 * Recursively cleans and sanitizes data objects before persisting to Firestore.
 * - Strips all `undefined` fields (which cause Firestore write failures).
 * - Preserves valid boolean `false`.
 * - Preserves numeric `0`.
 * - Preserves empty arrays `[]` and non-empty arrays with cleaned elements.
 * - Preserves nested plain objects while removing any undefined properties inside them.
 * - Preserves Firestore special sentinel objects (Timestamp, DocumentReference, FieldValue, etc.)
 *   without converting them into plain objects or destroying their internal prototypes.
 */
export function sanitizeFirestoreData<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }

  // Handle Arrays: preserve empty arrays, clean elements, filter out undefined
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreData(item)) as unknown as T;
  }

  // Preserve non-plain objects (Firestore FieldValue, Timestamp, DocumentReference, Date, etc.)
  if (!isPlainObject(data)) {
    return data;
  }

  // For plain objects, recursively omit keys with undefined values
  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(data)) {
    // Skip undefined fields
    if (value === undefined) {
      continue;
    }

    // If it's a plain object, recursively clean it
    if (isPlainObject(value)) {
      cleaned[key] = sanitizeFirestoreData(value);
    } else if (Array.isArray(value)) {
      cleaned[key] = sanitizeFirestoreData(value);
    } else {
      cleaned[key] = value;
    }
  }

  return cleaned as T;
}

/**
 * Normalizes member data before Firestore writes.
 * - Trims user-entered strings.
 * - Normalizes optional fields: if email, notes, dob, address, activePlanId, etc. are blank or undefined,
 *   omits the property safely so Firestore does not receive `undefined`.
 * - Preserves valid user-entered values (including false, 0, non-empty strings).
 */
export function normalizeMemberPayload<T extends Record<string, any>>(
  payload: T,
  _options: { isUpdate?: boolean } = {}
): T {
  const normalized: Record<string, any> = { ...payload };

  // 1. Required string fields: trim them and keep them
  if (typeof normalized.fullName === 'string') {
    normalized.fullName = normalized.fullName.trim();
  }
  if (typeof normalized.phone === 'string') {
    normalized.phone = normalized.phone.trim();
  }
  if (typeof normalized.memberNumber === 'string') {
    normalized.memberNumber = normalized.memberNumber.trim();
  }
  if (typeof normalized.joinDate === 'string') {
    normalized.joinDate = normalized.joinDate.trim().split('T')[0];
  }

  // 2. Email field normalization: if blank or undefined, omit the property
  if ('email' in normalized) {
    const rawEmail = normalized.email;
    if (rawEmail === undefined || rawEmail === null || (typeof rawEmail === 'string' && rawEmail.trim() === '')) {
      delete normalized.email;
    } else if (typeof rawEmail === 'string') {
      normalized.email = rawEmail.trim().toLowerCase();
    }
  }

  // 3. Optional string fields: if empty string or undefined, omit them
  const optionalStringFields = [
    'dob',
    'address',
    'notes',
    'activePlanId',
    'activePlanName',
    'planExpiryDate',
    'assignedTrainerId',
    'assignedTrainerName',
    'admittedBy',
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

  // 4. Emergency contact normalization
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

  // 5. Run generic sanitizer to strip any remaining undefined properties and preserve Firestore types
  return sanitizeFirestoreData(normalized) as T;
}

/**
 * Normalizes payment data before Firestore writes.
 * - Trims user-entered strings.
 * - Validates and normalizes amount.
 * - Normalizes optional fields (notes, planName, transactionReference, membershipId):
 *   omits empty or undefined strings so Firestore does not receive `undefined`.
 * - Preserves valid user-entered values.
 */
export function normalizePaymentPayload<T extends Record<string, any>>(payload: T): T {
  const normalized: Record<string, any> = { ...payload };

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

  return sanitizeFirestoreData(normalized) as T;
}

/**
 * Normalizes membership data before Firestore writes.
 * - Trims user-entered strings.
 * - Normalizes price and paidAmount numbers.
 * - Determines paymentStatus ('paid' | 'partial' | 'unpaid') and status.
 * - Safely omits undefined or blank optional fields (dueDate, etc.).
 * - Preserves valid user-entered values.
 */
export function normalizeMembershipPayload<T extends Record<string, any>>(payload: T): T {
  const normalized: Record<string, any> = { ...payload };

  if (typeof normalized.memberId === 'string') normalized.memberId = normalized.memberId.trim();
  if (typeof normalized.memberName === 'string') normalized.memberName = normalized.memberName.trim();
  if (typeof normalized.memberNumber === 'string') normalized.memberNumber = normalized.memberNumber.trim();
  if (typeof normalized.planId === 'string') normalized.planId = normalized.planId.trim();
  if (typeof normalized.planName === 'string') normalized.planName = normalized.planName.trim();
  if (typeof normalized.startDate === 'string') normalized.startDate = normalized.startDate.trim();
  if (typeof normalized.endDate === 'string') normalized.endDate = normalized.endDate.trim();

  if ('price' in normalized) {
    normalized.price = Number(normalized.price);
  }
  if ('paidAmount' in normalized) {
    normalized.paidAmount = Number(normalized.paidAmount);
  } else {
    normalized.paidAmount = 0;
  }

  // Determine or normalize paymentStatus
  if (!normalized.paymentStatus) {
    if (normalized.paidAmount >= normalized.price && normalized.price > 0) {
      normalized.paymentStatus = 'paid';
    } else if (normalized.paidAmount > 0) {
      normalized.paymentStatus = 'partial';
    } else {
      normalized.paymentStatus = 'unpaid';
    }
  }

  if (!normalized.status) {
    normalized.status = 'active';
  }

  const optionalStringFields = ['dueDate'];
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

  return sanitizeFirestoreData(normalized) as T;
}

