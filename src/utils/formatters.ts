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
 * Normalizes a phone number for WhatsApp universal links (wa.me) and E.164 formats without '+'.
 * Automatically handles Indian 10-digit mobile numbers by prepending country code 91.
 */
export function normalizeWhatsAppPhone(phone?: string | null): string {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  return digits;
}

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

