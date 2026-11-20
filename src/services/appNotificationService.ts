/**
 * GymStack In-App Real-Time Notification Service
 * Aggregates real tenant data (new members, expiring passes, payments, expenses)
 * into live notifications with persistent read tracking and real-time updates.
 */

import { memberService } from './memberService';
import { membershipService } from './membershipService';
import { paymentService } from './paymentService';
import { expenseService } from './expenseService';

export interface AppNotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  link: string;
  category: 'member' | 'renewal' | 'payment' | 'expense' | 'system';
  timestamp: number;
}

export const NOTIFICATION_EVENT = 'gymstack:notification-update';

export function notifyDataChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT));
  }
}

/**
 * Calculates calendar day difference between target date and base date.
 */
function calculateDaysDifference(targetDateStr: string, baseDateStr?: string | null): number {
  if (!targetDateStr) return NaN;
  const parseDateOnly = (str: string) => {
    const parts = str.split('T')[0].split('-');
    return new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  };
  try {
    const target = parseDateOnly(targetDateStr);
    let base: Date;
    if (baseDateStr) {
      base = parseDateOnly(baseDateStr);
    } else {
      const now = new Date();
      base = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    }
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.round((target.getTime() - base.getTime()) / msPerDay);
  } catch {
    return NaN;
  }
}

/**
 * Formats a date or ISO string into friendly relative time (e.g. "Just now", "15 min ago", "2 hours ago", "Yesterday").
 */
export function formatRelativeTime(dateInput: string | Date | number | undefined): string {
  if (!dateInput) return 'Recently';
  const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return 'Recently';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);

  if (diffSec < 45) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHour < 24) return `${diffHour} hour${diffHour !== 1 ? 's' : ''} ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getReadIds(gymId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(`gymstack_read_notifs_${gymId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch {}
  return new Set();
}

function saveReadIds(gymId: string, ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    // Keep max 200 IDs to avoid storage bloat
    const list = Array.from(ids).slice(-200);
    localStorage.setItem(`gymstack_read_notifs_${gymId}`, JSON.stringify(list));
  } catch {}
}

function getClearedIds(gymId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(`gymstack_cleared_notifs_${gymId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch {}
  return new Set();
}

function saveClearedIds(gymId: string, ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    // Keep max 500 IDs to avoid storage bloat
    const list = Array.from(ids).slice(-500);
    localStorage.setItem(`gymstack_cleared_notifs_${gymId}`, JSON.stringify(list));
  } catch {}
}

export const appNotificationService = {
  /**
   * Fetches real in-app notifications aggregated from real gym data records.
   */
  async getNotifications(gymId: string, gymName: string = 'GymStack'): Promise<AppNotificationItem[]> {
    if (!gymId) return [];

    const readIds = getReadIds(gymId);
    const clearedIds = getClearedIds(gymId);
    const notifications: AppNotificationItem[] = [];

    // Parallel fetch of real data records
    const [membersResult, membershipsResult, paymentsResult, expensesResult] = await Promise.allSettled([
      memberService.getMembers(gymId),
      membershipService.getMemberships(gymId),
      paymentService.getPayments(gymId),
      expenseService.getExpenses(gymId),
    ]);

    const members = membersResult.status === 'fulfilled' ? membersResult.value : [];
    const memberships = membershipsResult.status === 'fulfilled' ? membershipsResult.value : [];
    const payments = paymentsResult.status === 'fulfilled' ? paymentsResult.value : [];
    const expenses = expensesResult.status === 'fulfilled' ? expensesResult.value : [];

    // 1. Memberships Expiring Soon or Expired (Actionable Renewals)
    for (const mbr of memberships) {
      if (mbr.status === 'cancelled' || !mbr.endDate) continue;

      const days = calculateDaysDifference(mbr.endDate);
      if (isNaN(days)) continue;

      // Notice window: expiring within next 7 days, or expired within last 30 days
      if (days <= 7 && days >= -30) {
        const id = `notif_renewal_${mbr.id}_${mbr.endDate}`;
        let title = 'Membership expiring soon';
        let description = `${mbr.memberName} (${mbr.planName || 'Pass'}) expires in ${days === 1 ? '1 day' : `${days} days`}`;
        let timeStr = `${days}d left`;
        let urgencyScore = 1000 - days; // higher score for sooner expiry

        if (days === 0) {
          title = 'Membership expiring today';
          description = `${mbr.memberName} (${mbr.planName || 'Pass'}) expires today`;
          timeStr = 'Expires today';
          urgencyScore = 1500;
        } else if (days < 0) {
          title = 'Membership expired';
          description = `${mbr.memberName}'s ${mbr.planName || 'Pass'} expired on ${mbr.endDate}`;
          timeStr = `Expired ${Math.abs(days)}d ago`;
          urgencyScore = 800 - Math.abs(days);
        }

        notifications.push({
          id,
          title,
          description,
          time: timeStr,
          unread: !readIds.has(id),
          link: '/memberships',
          category: 'renewal',
          timestamp: Date.now() + urgencyScore * 1000,
        });
      }
    }

    // 1b. Also check members with planExpiryDate on member record
    const processedMemberNumbers = new Set(memberships.map((m) => (m.memberNumber || '').toLowerCase()));
    const processedMemberIds = new Set(memberships.map((m) => (m.memberId || '').toLowerCase()));

    for (const m of members) {
      if (m.status === 'inactive' || !m.planExpiryDate) continue;
      const mNum = (m.memberNumber || '').toLowerCase();
      const mId = (m.id || '').toLowerCase();
      if (processedMemberNumbers.has(mNum) || processedMemberIds.has(mId)) continue;

      const days = calculateDaysDifference(m.planExpiryDate);
      if (isNaN(days)) continue;

      if (days <= 7 && days >= -30) {
        const id = `notif_mem_renewal_${m.id}_${m.planExpiryDate}`;
        let title = 'Membership expiring soon';
        let description = `${m.fullName} (${m.activePlanName || 'Pass'}) expires in ${days === 1 ? '1 day' : `${days} days`}`;
        let timeStr = `${days}d left`;
        let urgencyScore = 1000 - days;

        if (days === 0) {
          title = 'Membership expiring today';
          description = `${m.fullName} (${m.activePlanName || 'Pass'}) expires today`;
          timeStr = 'Expires today';
          urgencyScore = 1500;
        } else if (days < 0) {
          title = 'Membership expired';
          description = `${m.fullName}'s ${m.activePlanName || 'Pass'} expired on ${m.planExpiryDate}`;
          timeStr = `Expired ${Math.abs(days)}d ago`;
          urgencyScore = 800 - Math.abs(days);
        }

        notifications.push({
          id,
          title,
          description,
          time: timeStr,
          unread: !readIds.has(id),
          link: '/memberships',
          category: 'renewal',
          timestamp: Date.now() + urgencyScore * 1000,
        });
      }
    }

    // 2. Newly Registered Members
    const sortedMembers = [...members].sort((a, b) => {
      const timeA = new Date(a.createdAt || a.joinDate || 0).getTime();
      const timeB = new Date(b.createdAt || b.joinDate || 0).getTime();
      return timeB - timeA;
    });

    for (const m of sortedMembers.slice(0, 6)) {
      const id = `notif_member_${m.id}`;
      const joinedDate = m.createdAt || m.joinDate;
      const timeStr = formatRelativeTime(joinedDate);
      const tag = m.memberNumber ? ` (${m.memberNumber})` : '';

      notifications.push({
        id,
        title: 'New member registered',
        description: `${m.fullName}${tag} joined ${gymName}`,
        time: timeStr,
        unread: !readIds.has(id),
        link: '/members',
        category: 'member',
        timestamp: new Date(joinedDate || Date.now()).getTime(),
      });
    }

    // 3. Recent Payments Received
    const sortedPayments = [...payments]
      .filter((p) => p.status === 'paid' || !p.status)
      .sort((a, b) => {
        const timeA = new Date(a.createdAt || a.date || 0).getTime();
        const timeB = new Date(b.createdAt || b.date || 0).getTime();
        return timeB - timeA;
      });

    for (const p of sortedPayments.slice(0, 6)) {
      const id = `notif_pay_${p.id || p.receiptNumber}`;
      const payDate = p.createdAt || p.date;
      const method = (p.paymentMethod || 'UPI').toUpperCase();
      const amountStr = Number(p.amount || 0).toLocaleString('en-IN');

      notifications.push({
        id,
        title: 'Payment received',
        description: `₹${amountStr} from ${p.memberName || 'Member'} (${method})`,
        time: formatRelativeTime(payDate),
        unread: !readIds.has(id),
        link: '/payments',
        category: 'payment',
        timestamp: new Date(payDate || Date.now()).getTime(),
      });
    }

    // 4. Recent Expenses Recorded
    const sortedExpenses = [...expenses].sort((a, b) => {
      const timeA = new Date(a.createdAt || a.date || 0).getTime();
      const timeB = new Date(b.createdAt || b.date || 0).getTime();
      return timeB - timeA;
    });

    for (const e of sortedExpenses.slice(0, 4)) {
      const id = `notif_exp_${e.id}`;
      const expDate = e.createdAt || e.date;
      const amountStr = Number(e.amount || 0).toLocaleString('en-IN');

      notifications.push({
        id,
        title: 'Expense recorded',
        description: `${e.title || 'Disbursement'} - ₹${amountStr} (${e.category || 'operating'})`,
        time: formatRelativeTime(expDate),
        unread: !readIds.has(id),
        link: '/expenses',
        category: 'expense',
        timestamp: new Date(expDate || Date.now()).getTime(),
      });
    }

    // Filter out cleared/dismissed notifications
    const activeNotifications = notifications.filter((n) => !clearedIds.has(n.id));

    // Sort: highest timestamp first (expirations with high urgency score on top, followed by newest events)
    activeNotifications.sort((a, b) => b.timestamp - a.timestamp);

    // Return the top 20 most relevant real notifications
    return activeNotifications.slice(0, 20);
  },

  /**
   * Marks all provided notification IDs as read.
   */
  markAllRead(gymId: string, notificationIds: string[]) {
    if (!gymId) return;
    const readIds = getReadIds(gymId);
    for (const id of notificationIds) {
      readIds.add(id);
    }
    saveReadIds(gymId, readIds);
  },

  /**
   * Marks an individual notification ID as read.
   */
  markAsRead(gymId: string, notificationId: string) {
    if (!gymId || !notificationId) return;
    const readIds = getReadIds(gymId);
    readIds.add(notificationId);
    saveReadIds(gymId, readIds);
  },

  /**
   * Clears/dismisses an individual notification so it no longer appears in the list.
   */
  clearNotification(gymId: string, notificationId: string) {
    if (!gymId || !notificationId) return;
    const clearedIds = getClearedIds(gymId);
    clearedIds.add(notificationId);
    saveClearedIds(gymId, clearedIds);
    notifyDataChanged();
  },

  /**
   * Clears/dismisses all provided notifications so they no longer appear in the list.
   */
  clearAllNotifications(gymId: string, notificationIds?: string[]) {
    if (!gymId) return;
    const clearedIds = getClearedIds(gymId);
    if (notificationIds && notificationIds.length > 0) {
      for (const id of notificationIds) {
        clearedIds.add(id);
      }
    }
    saveClearedIds(gymId, clearedIds);
    notifyDataChanged();
  },

  /**
   * Clears all notifications that have already been marked as read.
   */
  clearReadNotifications(gymId: string) {
    if (!gymId) return;
    const readIds = getReadIds(gymId);
    const clearedIds = getClearedIds(gymId);
    for (const id of readIds) {
      clearedIds.add(id);
    }
    saveClearedIds(gymId, clearedIds);
    notifyDataChanged();
  },

  /**
   * Clears localStorage tracking for testing or restore.
   */
  resetCleared(gymId: string) {
    if (typeof window === 'undefined' || !gymId) return;
    try {
      localStorage.removeItem(`gymstack_cleared_notifs_${gymId}`);
      notifyDataChanged();
    } catch {}
  },
};
