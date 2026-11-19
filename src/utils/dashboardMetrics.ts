/**
 * SR CODE LABS — GymStack Platform
 * Tenant-Isolated Dashboard Metrics & Analytics Engine
 *
 * Implements authentic, deterministic aggregations directly from tenant records:
 *  - Resolves authenticated tenant ID strictly without cross-tenant leakage or fallback to demo IDs
 *  - Calculates revenue strictly from verified, paid payment records (never from uncollected plan prices)
 *  - Groups revenue, expenses, net cash flow, and attendance into weekly, monthly, and yearly timeframes
 *  - Computes member lifecycle counts (active, expiring, expired, inactive) without duplication
 *  - Formats truthful empty states when no activity has been recorded
 */

import { Member } from '../types/member';
import { Payment, Expense } from '../types/finance';
import { AttendanceRecord } from '../types/attendance';
import { Gym, UserProfile } from '../types/gym';
import { getDaysUntilExpiry } from './formatters';

export interface MemberLifecycleSummary {
  total: number;
  active: number;
  expiring: number;
  expired: number;
  inactive: number;
  activeTotal: number;
  activePercentage: number;
}

export interface DonutSegment {
  name: string;
  value: number;
  color: string;
}

export interface FinancialMetricSummary {
  currentMonthRevenue: number;
  currentMonthExpenses: number;
  currentMonthNet: number;
  totalRevenue: number;
  totalExpenses: number;
  totalNet: number;
  monthlyTarget?: number;
}

export interface TimeframePoint {
  period: string;
  revenue: number;
  attendance: number;
  expenses: number;
  net: number;
  dateKey: string;
}

/**
 * Resolves the authenticated user's target tenant ID.
 * In production, strictly derives from user profile or gym document.
 * Never silently falls back to a hardcoded tenant ID.
 */
export function getResolvedTenantId(
  userProfile: UserProfile | null | undefined,
  currentGym: Gym | null | undefined,
  isDemoMode: boolean
): string {
  if (isDemoMode) {
    return currentGym?.id || userProfile?.gymId || '';
  }
  return userProfile?.gymId || currentGym?.id || '';
}

/**
 * Safely parses a YYYY-MM-DD string into UTC year, month (0-indexed), and day
 * to prevent timezone drift across international browsers.
 */
export function parseDateParts(dateStr?: string | null): { year: number; month: number; day: number } | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const parts = dateStr.trim().split('T')[0].split('-');
  if (parts.length < 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  return { year, month, day };
}

/**
 * Computes member lifecycle status breakdown without duplicate counting.
 */
export function computeMemberLifecycleCounts(members: Member[] = []): MemberLifecycleSummary {
  const total = members.length;
  let active = 0;
  let expiring = 0;
  let expired = 0;
  let inactive = 0;

  for (const m of members) {
    if (m.status === 'inactive') {
      inactive++;
      continue;
    }
    const days = m.planExpiryDate ? getDaysUntilExpiry(m.planExpiryDate) : null;
    if (days !== null && days < 0) {
      expired++;
    } else if (days !== null && days >= 0 && days <= 7) {
      expiring++;
    } else {
      active++;
    }
  }

  const activeTotal = active + expiring;
  const activePercentage = total > 0 ? Math.round((activeTotal / total) * 100) : 0;

  return {
    total,
    active,
    expiring,
    expired,
    inactive,
    activeTotal,
    activePercentage,
  };
}

/**
 * Computes the donut distribution chart slices.
 * Returns an empty array if there are no member records (truthful empty state).
 */
export function computeDonutDistribution(members: Member[] = []): DonutSegment[] {
  if (!members || members.length === 0) {
    return [];
  }

  const counts = computeMemberLifecycleCounts(members);

  const segments: DonutSegment[] = [
    { name: 'Active', value: counts.active, color: '#10B981' },
    { name: 'Expiring', value: counts.expiring, color: '#F59E0B' },
    { name: 'Expired', value: counts.expired, color: '#EF4444' },
    { name: 'Inactive', value: counts.inactive, color: '#94A3B8' },
  ];

  return segments.filter((s) => s.value > 0);
}

/**
 * Computes monthly and all-time revenue and expenses strictly from recorded documents.
 * Excludes uncollected membership plans, unpaid dues, or refunded payments.
 */
export function computeFinancialSummaries(
  payments: Payment[] = [],
  expenses: Expense[] = [],
  referenceDate: Date = new Date()
): FinancialMetricSummary {
  const targetYear = referenceDate.getFullYear();
  const targetMonth = referenceDate.getMonth();

  let currentMonthRevenue = 0;
  let currentMonthExpenses = 0;
  let totalRevenue = 0;
  let totalExpenses = 0;

  for (const p of payments) {
    // Treat paid or legacy receipts without status as valid paid collections; omit pending/refunded
    if (p.status !== 'pending' && p.status !== 'refunded') {
      const amt = Number(p.amount) || 0;
      totalRevenue += amt;

      const d = parseDateParts(p.date || p.createdAt);
      if (d && d.year === targetYear && d.month === targetMonth) {
        currentMonthRevenue += amt;
      }
    }
  }

  for (const e of expenses) {
    const amt = Number(e.amount) || 0;
    totalExpenses += amt;

    const d = parseDateParts(e.date || e.createdAt);
    if (d && d.year === targetYear && d.month === targetMonth) {
      currentMonthExpenses += amt;
    }
  }

  return {
    currentMonthRevenue,
    currentMonthExpenses,
    currentMonthNet: currentMonthRevenue - currentMonthExpenses,
    totalRevenue,
    totalExpenses,
    totalNet: totalRevenue - totalExpenses,
  };
}

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Computes time-series chart data for the selected timeframe from actual payments, attendance, and expenses.
 * Never injects hardcoded sample numbers.
 */
export function computeDashboardTimeframeSeries({
  payments = [],
  attendance = [],
  expenses = [],
  timeframe = 'monthly',
  referenceDate = new Date(),
}: {
  payments: Payment[];
  attendance: AttendanceRecord[];
  expenses: Expense[];
  timeframe: 'weekly' | 'monthly' | 'yearly';
  isTrainer?: boolean;
  referenceDate?: Date;
}): TimeframePoint[] {
  const points: TimeframePoint[] = [];

  if (timeframe === 'weekly') {
    // Trailing 7 days up to reference date
    for (let i = 6; i >= 0; i--) {
      const d = new Date(referenceDate);
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;
      const dayName = DAY_NAMES[d.getDay()];
      const period = `${dayName} ${d.getDate()}`;

      let revenue = 0;
      let dayAttendance = 0;
      let dayExpenses = 0;

      for (const p of payments) {
        if (p.status !== 'pending' && p.status !== 'refunded') {
          const pKey = (p.date || '').split('T')[0];
          if (pKey === dateKey) {
            revenue += Number(p.amount) || 0;
          }
        }
      }

      for (const a of attendance) {
        const aKey = (a.date || '').split('T')[0];
        if (aKey === dateKey) {
          dayAttendance++;
        }
      }

      for (const e of expenses) {
        const eKey = (e.date || '').split('T')[0];
        if (eKey === dateKey) {
          dayExpenses += Number(e.amount) || 0;
        }
      }

      points.push({
        period,
        revenue,
        attendance: dayAttendance,
        expenses: dayExpenses,
        net: revenue - dayExpenses,
        dateKey,
      });
    }
  } else if (timeframe === 'monthly') {
    // Trailing 6 calendar months
    for (let i = 5; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const period = MONTH_NAMES[month];
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}`;

      let revenue = 0;
      let monthAttendance = 0;
      let monthExpenses = 0;

      for (const p of payments) {
        if (p.status !== 'pending' && p.status !== 'refunded') {
          const dp = parseDateParts(p.date || p.createdAt);
          if (dp && dp.year === year && dp.month === month) {
            revenue += Number(p.amount) || 0;
          }
        }
      }

      for (const a of attendance) {
        const da = parseDateParts(a.date || a.checkInTime);
        if (da && da.year === year && da.month === month) {
          monthAttendance++;
        }
      }

      for (const e of expenses) {
        const de = parseDateParts(e.date || e.createdAt);
        if (de && de.year === year && de.month === month) {
          monthExpenses += Number(e.amount) || 0;
        }
      }

      points.push({
        period,
        revenue,
        attendance: monthAttendance,
        expenses: monthExpenses,
        net: revenue - monthExpenses,
        dateKey,
      });
    }
  } else if (timeframe === 'yearly') {
    // 12 months of the reference year
    const year = referenceDate.getFullYear();
    for (let month = 0; month < 12; month++) {
      const period = MONTH_NAMES[month];
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}`;

      let revenue = 0;
      let monthAttendance = 0;
      let monthExpenses = 0;

      for (const p of payments) {
        if (p.status !== 'pending' && p.status !== 'refunded') {
          const dp = parseDateParts(p.date || p.createdAt);
          if (dp && dp.year === year && dp.month === month) {
            revenue += Number(p.amount) || 0;
          }
        }
      }

      for (const a of attendance) {
        const da = parseDateParts(a.date || a.checkInTime);
        if (da && da.year === year && da.month === month) {
          monthAttendance++;
        }
      }

      for (const e of expenses) {
        const de = parseDateParts(e.date || e.createdAt);
        if (de && de.year === year && de.month === month) {
          monthExpenses += Number(e.amount) || 0;
        }
      }

      points.push({
        period,
        revenue,
        attendance: monthAttendance,
        expenses: monthExpenses,
        net: revenue - monthExpenses,
        dateKey,
      });
    }
  }

  return points;
}

/**
 * Returns expiring members with upcoming expiry within the threshold (default: 14 days),
 * ordered by closest expiration first.
 */
export function getExpiringMembersList(members: Member[] = [], daysThreshold: number = 14, limit: number = 5): Member[] {
  return members
    .filter((m) => {
      if (!m.planExpiryDate) return false;
      const days = getDaysUntilExpiry(m.planExpiryDate);
      return days !== null && days >= 0 && days <= daysThreshold;
    })
    .sort((a, b) => {
      const daysA = getDaysUntilExpiry(a.planExpiryDate) ?? 999;
      const daysB = getDaysUntilExpiry(b.planExpiryDate) ?? 999;
      return daysA - daysB;
    })
    .slice(0, limit);
}

/**
 * Returns recent attendance records sorted chronologically descending.
 */
export function getRecentAttendanceList(attendance: AttendanceRecord[] = [], limit: number = 5): AttendanceRecord[] {
  return [...attendance]
    .sort((a, b) => {
      const timeA = a.checkInTime || a.date || '';
      const timeB = b.checkInTime || b.date || '';
      return timeB.localeCompare(timeA);
    })
    .slice(0, limit);
}

/**
 * Returns recent payment receipts sorted chronologically descending.
 */
export function getRecentPaymentsList(payments: Payment[] = [], limit: number = 5): Payment[] {
  return [...payments]
    .sort((a, b) => {
      const dateA = a.date || a.createdAt || '';
      const dateB = b.date || b.createdAt || '';
      const dateDiff = dateB.localeCompare(dateA);
      if (dateDiff !== 0) return dateDiff;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })
    .slice(0, limit);
}
