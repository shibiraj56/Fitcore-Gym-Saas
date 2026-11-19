/**
 * SR CODE LABS — GymStack Platform
 * WhatsApp Reminder Scheduling & Balance Calculation Engine
 */

/**
 * Default WhatsApp Notification Configuration for Gym Tenants
 */
export const DEFAULT_WHATSAPP_CONFIG = {
  isEnabled: false, // Safely starts disabled until owner configures & verifies
  welcomeMessageEnabled: true,
  invoiceReceiptEnabled: true,
  renewalRemindersEnabled: true,
  paymentRemindersEnabled: true,
  provider: 'mock_test_mode',
  senderPhoneNumberId: '',
  businessAccountId: '',
  senderDisplayPhone: '',
  testPhoneNumber: '',
  welcomeTemplateName: 'welcome_member',
  invoiceTemplateName: 'invoice_receipt',
  renewalTemplateName: 'membership_expiry_reminder',
  paymentTemplateName: 'payment_due_reminder',
  schedule: {
    daysBeforeExpiry: [7, 3, 1],
    onExpiry: true,
    overdueDays: [3, 7],
    paymentDaysBeforeDue: [3, 1],
    onPaymentDue: true,
    paymentOverdueDays: [3, 7],
  },
  quietHours: {
    enabled: true,
    start: '21:00', // 9:00 PM
    end: '08:00', // 8:00 AM
  },
  timezone: 'Asia/Kolkata',
  isVerified: false,
};

/**
 * Formats a Membership Welcome & Plan Confirmation message.
 */
export function formatWelcomeMessage({
  memberName,
  memberNumber,
  gymName,
  gymPhone,
  planName,
  startDate,
  expiryDate,
}) {
  const cleanMemberName = (memberName || 'Member').trim();
  const cleanMemberNumber = (memberNumber || '').trim();
  const cleanGymName = (gymName || 'GymStack').trim();
  const cleanPhone = (gymPhone || 'the front desk').trim();
  const cleanPlan = (planName || 'General Fitness Pass').trim();
  const cleanStart = (startDate || 'Today').trim();
  const cleanExpiry = (expiryDate || 'N/A').trim();

  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `Welcome to ${cleanGymName}! We are thrilled to have you join our fitness community.\n\n` +
    `Your membership details:\n` +
    `• Plan: ${cleanPlan}\n` +
    `• Start Date: ${cleanStart}\n` +
    `• Valid Until: ${cleanExpiry}\n\n` +
    `For inquiries, workouts, or trainer support, contact ${cleanPhone}.\n\n` +
    `Let's crush your fitness goals together! 🏋️‍♂️\n\n` +
    `— ${cleanGymName} Team\nPowered by GymStack`
  );
}

/**
 * Formats a verified Payment Invoice / Receipt notification.
 */
export function formatInvoiceReceiptMessage({
  memberName,
  memberNumber,
  gymName,
  gymPhone,
  receiptNumber,
  planName,
  paidAmount,
  pendingAmount,
  totalAmount,
  date,
  paymentMethod,
  receiptUrl,
  currencySymbol = '₹',
}) {
  const cleanMemberName = (memberName || 'Member').trim();
  const cleanMemberNumber = (memberNumber || '').trim();
  const cleanGymName = (gymName || 'GymStack').trim();
  const cleanPhone = (gymPhone || 'the front desk').trim();
  const cleanReceipt = (receiptNumber || `REC-${Date.now().toString().slice(-6)}`).trim();
  const cleanPlan = (planName || 'Gym Membership').trim();
  const cleanDate = (date || new Date().toISOString().split('T')[0]).trim();
  const cleanMethod = (paymentMethod || 'UPI').toUpperCase();
  const fmt = (num) => `${currencySymbol}${Number(num || 0).toLocaleString('en-IN')}`;

  const memberTag = cleanMemberNumber ? ` (ID: ${cleanMemberNumber})` : '';
  const urlSection = receiptUrl ? `\nView your verified receipt online:\n${receiptUrl}\n` : '';

  return (
    `Hello ${cleanMemberName}${memberTag}! 👋\n\n` +
    `Thank you for your payment at ${cleanGymName}. Here is your verified receipt:\n\n` +
    `• Receipt #: ${cleanReceipt}\n` +
    `• Plan / Service: ${cleanPlan}\n` +
    `• Amount Paid: ${fmt(paidAmount)}\n` +
    `• Payment Mode: ${cleanMethod}\n` +
    `• Date: ${cleanDate}\n` +
    `• Outstanding Balance: ${fmt(pendingAmount || 0)}\n` +
    urlSection +
    `\nFor billing questions, contact ${cleanPhone}.\n\n` +
    `— ${cleanGymName} Accounts`
  );
}

/**
 * Formats a Membership Renewal Alert according to official GymStack template.
 */
export function formatRenewalMessage({ memberName, gymName, expiryDate, planName, gymPhone }) {
  const cleanMemberName = (memberName || 'Member').trim();
  const cleanGymName = (gymName || 'GymStack').trim();
  const cleanExpiryDate = (expiryDate || 'N/A').trim();
  const cleanPlanName = (planName || 'General Fitness Pass').trim();
  const cleanPhone = (gymPhone || 'the front desk').trim();

  return (
    `Hello ${cleanMemberName}! 👋\n\n` +
    `Your membership at ${cleanGymName} is due to expire on ${cleanExpiryDate}.\n\n` +
    `Membership plan: ${cleanPlanName}\n\n` +
    `Please renew your membership to continue enjoying your workouts.\n\n` +
    `For assistance, contact ${cleanPhone}.\n\n` +
    `Thank you,\n${cleanGymName}`
  );
}

/**
 * Formats a Pending Payment Reminder according to official GymStack template.
 */
export function formatPaymentMessage({
  memberName,
  gymName,
  totalAmount,
  paidAmount,
  pendingAmount,
  dueDate,
  currencySymbol = '₹',
}) {
  const cleanMemberName = (memberName || 'Member').trim();
  const cleanGymName = (gymName || 'GymStack').trim();
  const cleanDueDate = (dueDate || 'N/A').trim();
  const fmt = (num) => `${currencySymbol}${Number(num || 0).toLocaleString('en-IN')}`;

  return (
    `Hello ${cleanMemberName}! 👋\n\n` +
    `This is a friendly payment reminder from ${cleanGymName}.\n\n` +
    `Total amount: ${fmt(totalAmount)}\n` +
    `Amount paid: ${fmt(paidAmount)}\n` +
    `Pending balance: ${fmt(pendingAmount)}\n` +
    `Due date: ${cleanDueDate}\n\n` +
    `Please contact the gym if you have already completed the payment or need assistance.\n\n` +
    `Thank you,\n${cleanGymName}`
  );
}

/**
 * Calculates calendar day difference between a target date and base date (YYYY-MM-DD).
 * Returns (targetDate - baseDate) in whole integer days.
 * E.g., if target is 2026-10-30 and base is 2026-10-26, returns +4.
 * E.g., if target is 2026-10-15 and base is 2026-10-26, returns -11.
 */
export function calculateDaysDifference(targetDateStr, baseDateStr = null) {
  if (!targetDateStr) return NaN;

  // Extract pure YYYY-MM-DD
  const parseDateOnly = (str) => {
    const parts = str.split('T')[0].split('-');
    return new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  };

  const target = parseDateOnly(targetDateStr);
  let base;
  if (baseDateStr) {
    base = parseDateOnly(baseDateStr);
  } else {
    const now = new Date();
    base = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - base.getTime()) / msPerDay);
}

/**
 * Normalizes a recipient phone number for WhatsApp wa.me links and Meta Graph API.
 * Automatically handles Indian 10-digit mobile numbers by prepending country code 91.
 */
export function normalizeWhatsAppPhone(phone) {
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
 * Checks whether current time in gym's timezone falls within configured quiet hours.
 */
export function isWithinQuietHours(config = {}, date = new Date()) {
  const quietHours = config.quietHours || DEFAULT_WHATSAPP_CONFIG.quietHours;
  if (!quietHours || !quietHours.enabled) return false;

  const timezone = config.timezone || DEFAULT_WHATSAPP_CONFIG.timezone || 'Asia/Kolkata';

  try {
    // Format current time in gym timezone as HH:MM
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const timeStr = formatter.format(date); // e.g. "22:15"
    const [curHour, curMin] = timeStr.split(':').map(Number);
    const curMinutes = curHour * 60 + curMin;

    const [startHour, startMin] = quietHours.start.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;

    const [endHour, endMin] = quietHours.end.split(':').map(Number);
    const endMinutes = endHour * 60 + endMin;

    // Quiet hours spanning across midnight (e.g. 21:00 to 08:00)
    if (startMinutes > endMinutes) {
      return curMinutes >= startMinutes || curMinutes < endMinutes;
    }

    // Normal intraday quiet window (e.g. 13:00 to 15:00)
    return curMinutes >= startMinutes && curMinutes < endMinutes;
  } catch (err) {
    console.warn('Quiet hours evaluation failed, defaulting to false:', err);
    return false;
  }
}

/**
 * Evaluates whether a membership's expiry matches an active reminder schedule window.
 * Returns schedule window key string (e.g., 'renewal_7d', 'renewal_0d', 'renewal_overdue_3d') or null.
 */
export function getRenewalScheduleWindow(daysUntilExpiry, config = DEFAULT_WHATSAPP_CONFIG) {
  if (typeof daysUntilExpiry !== 'number' || isNaN(daysUntilExpiry)) return null;

  const schedule = config.schedule || DEFAULT_WHATSAPP_CONFIG.schedule;

  // Days before expiry
  if (daysUntilExpiry > 0 && Array.isArray(schedule.daysBeforeExpiry)) {
    if (schedule.daysBeforeExpiry.includes(daysUntilExpiry)) {
      return `renewal_${daysUntilExpiry}d`;
    }
  }

  // Exact day of expiry
  if (daysUntilExpiry === 0 && schedule.onExpiry) {
    return 'renewal_0d';
  }

  // Overdue follow-up after expiry
  if (daysUntilExpiry < 0 && Array.isArray(schedule.overdueDays)) {
    const overdueDays = Math.abs(daysUntilExpiry);
    if (schedule.overdueDays.includes(overdueDays)) {
      return `renewal_overdue_${overdueDays}d`;
    }
  }

  return null;
}

/**
 * Evaluates whether a pending payment's due date matches an active payment reminder schedule window.
 * Returns schedule window key string (e.g., 'payment_3d', 'payment_due_0d', 'payment_overdue_3d') or null.
 */
export function getPaymentScheduleWindow(daysUntilDue, config = DEFAULT_WHATSAPP_CONFIG) {
  if (typeof daysUntilDue !== 'number' || isNaN(daysUntilDue)) return null;

  const schedule = config.schedule || DEFAULT_WHATSAPP_CONFIG.schedule;

  // Days before due date
  if (daysUntilDue > 0 && Array.isArray(schedule.paymentDaysBeforeDue)) {
    if (schedule.paymentDaysBeforeDue.includes(daysUntilDue)) {
      return `payment_${daysUntilDue}d`;
    }
  }

  // Exact payment due date
  if (daysUntilDue === 0 && schedule.onPaymentDue) {
    return 'payment_due_0d';
  }

  // Overdue follow-up after due date
  if (daysUntilDue < 0 && Array.isArray(schedule.paymentOverdueDays)) {
    const overdueDays = Math.abs(daysUntilDue);
    if (schedule.paymentOverdueDays.includes(overdueDays)) {
      return `payment_overdue_${overdueDays}d`;
    }
  }

  return null;
}

/**
 * Computes deterministic idempotency key for preventing duplicate notifications.
 * Pure and universal (works in Node.js, Vercel Serverless, browser, and test suites).
 */
export function generateIdempotencyKey({ gymId, memberId, reminderType, targetDate, windowKey, referenceId = 'default' }) {
  const rawKey = `${gymId}:${memberId}:${reminderType}:${referenceId}:${windowKey}:${targetDate}`;
  let hash1 = 5381;
  let hash2 = 52711;
  for (let i = 0; i < rawKey.length; i++) {
    const char = rawKey.charCodeAt(i);
    hash1 = (hash1 * 33) ^ char;
    hash2 = (hash2 * 33) ^ char;
  }
  const h1 = (hash1 >>> 0).toString(16).padStart(8, '0');
  const h2 = (hash2 >>> 0).toString(16).padStart(8, '0');
  const slug = rawKey.replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 40);
  return `idemp_${h1}${h2}_${slug}`;
}

/**
 * Computes pending payment balance details for all members from verified payment records.
 * Filters out fully paid memberships, cancelled passes, and zero balances.
 */
export function computePendingBalances(members = [], memberships = [], payments = [], currentDateStr = null) {
  // 1. Group verified payments by membershipId (or memberId fallback)
  const paymentsByMembership = new Map();
  for (const pay of payments) {
    if (pay.status !== 'paid') continue; // Strictly verify 'paid' status
    if (pay.membershipId) {
      const existing = paymentsByMembership.get(pay.membershipId) || 0;
      paymentsByMembership.set(pay.membershipId, existing + Number(pay.amount || 0));
    }
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const results = [];

  for (const mbr of memberships) {
    // Skip cancelled memberships
    if (mbr.status === 'cancelled') continue;

    const totalAmount = Number(mbr.price || 0);
    if (totalAmount <= 0) continue;

    // Verified paid amount takes precedence; falls back to mbr.paidAmount if no payments recorded
    const verifiedPaid = paymentsByMembership.has(mbr.id)
      ? paymentsByMembership.get(mbr.id)
      : Number(mbr.paidAmount || 0);

    const pendingAmount = Math.max(0, totalAmount - verifiedPaid);

    // CRITICAL: Never send reminders for fully paid memberships
    if (pendingAmount <= 0) continue;

    const member = memberMap.get(mbr.memberId);
    if (!member) continue;

    // Do NOT conflate expiry date with payment due date!
    // Priority: explicit mbr.dueDate -> mbr.startDate -> member.joinDate
    const dueDate = mbr.dueDate || mbr.startDate || member.joinDate || '';
    const daysUntilDue = dueDate ? calculateDaysDifference(dueDate, currentDateStr) : NaN;
    const isOverdue = !isNaN(daysUntilDue) && daysUntilDue < 0;

    results.push({
      memberId: member.id,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      phone: member.phone,
      membershipId: mbr.id,
      planName: mbr.planName || 'Gym Pass',
      totalAmount,
      paidAmount: verifiedPaid,
      pendingAmount,
      dueDate,
      isOverdue,
      daysOverdue: isOverdue ? Math.abs(daysUntilDue) : 0,
      daysUntilDue: !isNaN(daysUntilDue) ? daysUntilDue : 0,
      paymentStatus: verifiedPaid > 0 ? 'partial' : 'unpaid',
      whatsappOptOut: Boolean(member.whatsappOptOut),
    });
  }

  return results;
}

/**
 * Computes upcoming and expired renewal records for members.
 */
export function computeRenewalSummaries(members = [], memberships = [], currentDateStr = null) {
  const memberMap = new Map();
  for (const m of members) {
    if (m.id) {
      memberMap.set(m.id, m);
      memberMap.set(String(m.id).toLowerCase(), m);
    }
    if (m.memberNumber) {
      memberMap.set(m.memberNumber, m);
      memberMap.set(String(m.memberNumber).toLowerCase(), m);
    }
  }

  const results = [];
  const processedMemberIds = new Set();

  for (const mbr of memberships) {
    if (mbr.status === 'cancelled') continue;
    if (!mbr.endDate) continue;

    const member = memberMap.get(mbr.memberId) ||
                   (mbr.memberNumber ? memberMap.get(mbr.memberNumber) : null) ||
                   (mbr.memberId ? memberMap.get(String(mbr.memberId).toLowerCase()) : null);

    const daysUntilExpiry = calculateDaysDifference(mbr.endDate, currentDateStr);
    const isExpired = daysUntilExpiry < 0;

    const memId = member ? member.id : (mbr.memberId || mbr.id);
    processedMemberIds.add(memId);
    if (member?.memberNumber) processedMemberIds.add(member.memberNumber);
    if (mbr.memberNumber) processedMemberIds.add(mbr.memberNumber);

    results.push({
      memberId: memId,
      memberName: member ? member.fullName : (mbr.memberName || 'Member'),
      memberNumber: member ? member.memberNumber : (mbr.memberNumber || ''),
      phone: member ? member.phone : '',
      membershipId: mbr.id,
      planName: mbr.planName || 'Membership Plan',
      expiryDate: mbr.endDate,
      daysUntilExpiry,
      isExpired,
      status: isExpired ? 'expired' : daysUntilExpiry <= 7 ? 'expiring' : 'active',
      whatsappOptOut: Boolean(member ? member.whatsappOptOut : false),
    });
  }

  // Also include active members with planExpiryDate who don't have a separate membership row
  for (const m of members) {
    if (m.status === 'inactive' || !m.planExpiryDate) continue;
    if (processedMemberIds.has(m.id) || (m.memberNumber && processedMemberIds.has(m.memberNumber))) continue;

    const daysUntilExpiry = calculateDaysDifference(m.planExpiryDate, currentDateStr);
    const isExpired = daysUntilExpiry < 0;

    results.push({
      memberId: m.id,
      memberName: m.fullName,
      memberNumber: m.memberNumber || '',
      phone: m.phone || '',
      membershipId: `mem-plan-${m.id}`,
      planName: m.activePlanName || 'Membership Plan',
      expiryDate: m.planExpiryDate,
      daysUntilExpiry,
      isExpired,
      status: isExpired ? 'expired' : daysUntilExpiry <= 7 ? 'expiring' : 'active',
      whatsappOptOut: Boolean(m.whatsappOptOut),
    });
  }

  // Sort renewals: soonest expiring (and expired) first
  results.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

  return results;
}
