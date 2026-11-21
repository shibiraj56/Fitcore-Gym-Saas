/**
 * Formats a numeric value into INR currency representation (₹)
 */
export function formatCurrency(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats an ISO or YYYY-MM-DD date string into human readable 'DD MMM YYYY'
 */
export function formatDate(dateString?: string): string {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Formats a time string or timestamp into 'hh:mm a'
 */
export function formatTime(timeString?: string): string {
  if (!timeString) return '—';
  try {
    const date = new Date(timeString);
    if (isNaN(date.getTime())) {
      // Check if it's already hh:mm
      return timeString;
    }
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return timeString;
  }
}

/**
 * Formats a phone number for Indian gym customer profiles
 */
export function formatPhone(phone?: string): string {
  if (!phone) return '—';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}

/**
 * Calculates remaining days until expiry
 */
export function getDaysUntilExpiry(expiryDateString?: string): number | null {
  if (!expiryDateString) return null;
  const expiry = new Date(expiryDateString);
  const now = new Date();
  // Clear time part for accurate date difference
  expiry.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  const diffTime = expiry.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Maps an internal membership or subscription status to its user-facing UI label.
 * Specifically presents 'superseded' as 'Replaced' while maintaining 'Active', 'Renewed', 'Expired', 'Pending', etc.
 */
export function formatSubscriptionStatus(status?: string): string {
  if (!status) return '—';
  const clean = status.trim().toLowerCase();
  switch (clean) {
    case 'superseded':
      return 'Replaced';
    case 'active':
      return 'Active';
    case 'renewed':
      return 'Renewed';
    case 'expired':
      return 'Expired';
    case 'expiring':
      return 'Expiring';
    case 'pending':
      return 'Pending';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

/**
 * Normalizes a phone number for WhatsApp universal links (wa.me) and E.164 formats without '+'.
 * Automatically handles Indian 10-digit mobile numbers by prepending country code 91.
 */
export function normalizeWhatsAppPhone(phone?: string | null): string {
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

export {
  isValidWhatsAppPhone,
  buildWhatsAppDraftUrl,
  openWhatsAppDraft,
} from './whatsappDraft';

/**
 * Calculates end date in YYYY-MM-DD from start date and duration days using UTC to prevent DST/timezone drift.
 */
export function calculateEndDate(startDateString: string, durationDays: number): string {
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

/**
 * Returns today's date formatted as YYYY-MM-DD in local time to prevent UTC day offsets.
 */
export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the calendar date string (YYYY-MM-DD) for the day immediately after the given date string.
 * Uses UTC components to prevent any DST or local timezone drift.
 */
export function getNextDayDateStr(dateString?: string): string {
  if (!dateString) return getTodayDateStr();
  try {
    const parts = dateString.split('T')[0].split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
      d.setUTCDate(d.getUTCDate() + 1);
      return d.toISOString().split('T')[0];
    }
  } catch {}
  return getTodayDateStr();
}

/**
 * Validates that a date string is a valid non-future YYYY-MM-DD date.
 */
export function isValidPastOrTodayDate(dateString?: string): boolean {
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

