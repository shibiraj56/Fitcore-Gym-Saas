/**
 * GymStack WhatsApp Draft & Click-to-Chat Utility
 *
 * Implements direct, free WhatsApp messaging via official https://wa.me/ URLs.
 * Requires zero Meta API credentials, zero developer registration, and zero third-party fees.
 * Safe for client-side execution on desktop browsers, WhatsApp Web, and mobile devices.
 */

/**
 * Normalizes an Indian or international phone number to pure digits with country code for WhatsApp wa.me links.
 * Handles:
 *  - 10-digit Indian mobile numbers: '9876543210' -> '919876543210'
 *  - Formatted with spaces or hyphens: '+91 98765-43210', '+91 98765 43210' -> '919876543210'
 *  - Leading trunk zero: '09876543210' -> '919876543210'
 *  - Leading zero with country code: '0919876543210' -> '919876543210'
 *  - Already 12-digit Indian number: '919876543210' -> '919876543210'
 *  - International E.164 formats without '+': '14155552671' -> '14155552671'
 */
export function normalizeWhatsAppPhone(phone?: string | null): string {
  if (!phone || typeof phone !== 'string') return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';

  // Strip leading zeros (trunk prefix e.g. 09876543210 or 0919876543210)
  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }

  // 10-digit Indian mobile number: prefix default country code 91
  if (digits.length === 10) {
    return `91${digits}`;
  }

  // 12-digit Indian number with country code 91
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }

  // Valid international number (11 to 15 digits)
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }

  return '';
}

/**
 * Validates whether a phone number is a valid recipient for WhatsApp messaging.
 * For Indian numbers (prefixed with 91), the 10-digit mobile number must start with 6, 7, 8, or 9.
 */
export function isValidWhatsAppPhone(phone?: string | null): boolean {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return false;

  // Indian standard check: 91 followed by 10 digits starting with 6, 7, 8, or 9
  if (normalized.startsWith('91') && normalized.length === 12) {
    return /^91[6-9]\d{9}$/.test(normalized);
  }

  // General international E.164 check (10 to 15 digits, non-zero start)
  return /^[1-9]\d{9,14}$/.test(normalized);
}

/**
 * Builds a validated, URL-encoded WhatsApp Click-to-Chat URL using https://wa.me/{internationalNumber}?text={encodedMessage}.
 * Rejects invalid or incomplete phone numbers to prevent opening broken WhatsApp links.
 * Does not log phone numbers or message content.
 */
export function buildWhatsAppDraftUrl(
  phone: string | null | undefined,
  message: string
): {
  url: string;
  normalizedPhone: string;
  canOpen: boolean;
  error?: string;
} {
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

/**
 * Opens WhatsApp Web or WhatsApp Desktop/App in a new tab with the pre-filled draft message.
 * Safe for client-side browser execution.
 */
export function openWhatsAppDraft(
  phone: string | null | undefined,
  message: string
): {
  success: boolean;
  status: 'draft_opened' | 'error';
  url?: string;
  error?: string;
} {
  const result = buildWhatsAppDraftUrl(phone, message);
  if (!result.canOpen) {
    return {
      success: false,
      status: 'error',
      error: result.error,
    };
  }

  if (typeof window !== 'undefined') {
    window.open(result.url, '_blank', 'noopener,noreferrer');
  }

  return {
    success: true,
    status: 'draft_opened',
    url: result.url,
  };
}

// --------------------------------------------------------------------
// Standard Message Formatters for Gym Members
// --------------------------------------------------------------------

/**
 * 1. General Member Message
 */
export function formatGeneralMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  gymPhone?: string;
  customText?: string;
}): string {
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

/**
 * 2. Membership Expiry Reminder
 */
export function formatRenewalMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  expiryDate?: string;
  planName?: string;
  gymPhone?: string;
}): string {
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

/**
 * 3. Payment Due Reminder
 */
export function formatPaymentMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  totalAmount?: number;
  paidAmount?: number;
  pendingAmount: number;
  dueDate?: string;
  gymPhone?: string;
  currencySymbol?: string;
}): string {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanDueDate = (params.dueDate || 'as soon as possible').trim();
  const cleanPhone = (params.gymPhone || 'the front desk').trim();
  const sym = params.currencySymbol || '₹';
  const fmt = (num?: number) => `${sym}${Number(num || 0).toLocaleString('en-IN')}`;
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

/**
 * 4. Payment Confirmation & Invoice Receipt
 */
export function formatPaymentConfirmationMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  gymPhone?: string;
  receiptNumber?: string;
  planName?: string;
  paidAmount: number;
  pendingAmount?: number;
  totalAmount?: number;
  date?: string;
  paymentMethod?: string;
  receiptUrl?: string;
  currencySymbol?: string;
}): string {
  const cleanMemberName = (params.memberName || 'Member').trim();
  const cleanMemberNumber = (params.memberNumber || '').trim();
  const cleanGymName = (params.gymName || 'GymStack Facility').trim();
  const cleanPhone = (params.gymPhone || 'the front desk').trim();
  const cleanReceipt = (params.receiptNumber || `REC-${Date.now().toString().slice(-6)}`).trim();
  const cleanPlan = (params.planName || 'Gym Membership').trim();
  const cleanDate = (params.date || new Date().toISOString().split('T')[0]).trim();
  const cleanMethod = (params.paymentMethod || 'UPI').toUpperCase();
  const sym = params.currencySymbol || '₹';
  const fmt = (num?: number) => `${sym}${Number(num || 0).toLocaleString('en-IN')}`;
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
