import { AttendanceRecord, AttendanceStatus } from '../types/attendance';

export const DEFAULT_GYM_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns a YYYY-MM-DD date string in the specified IANA timezone.
 * Falls back to local calendar date if the timezone is invalid or unsupported.
 */
export function getDateStringInTimezone(
  dateInput: Date | string = new Date(),
  timeZone?: string
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) {
    return new Date().toISOString().split('T')[0];
  }

  const tz = timeZone?.trim() || DEFAULT_GYM_TIMEZONE;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Invalid timezone fallback to local date
  }

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats an ISO timestamp into 'hh:mm a' in the gym's configured timezone.
 */
export function formatTimeInTimezone(timeString?: string, timeZone?: string): string {
  if (!timeString) return '—';
  const date = new Date(timeString);
  if (isNaN(date.getTime())) {
    return timeString;
  }

  const tz = timeZone?.trim() || DEFAULT_GYM_TIMEZONE;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  }
}

/**
 * Computes session duration in whole minutes between checkInTime and checkOutTime.
 */
export function calculateDurationMinutes(checkInTime: string, checkOutTime: string): number {
  const start = new Date(checkInTime).getTime();
  const end = new Date(checkOutTime).getTime();
  if (isNaN(start) || isNaN(end) || end < start) {
    return 0;
  }
  return Math.round((end - start) / 60000);
}

/**
 * Formats duration in minutes as human-readable text (e.g., '45m', '1h 20m').
 */
export function formatDuration(durationMinutes?: number | null): string {
  if (durationMinutes === undefined || durationMinutes === null || isNaN(durationMinutes)) {
    return '—';
  }
  const mins = Math.max(0, Math.round(durationMinutes));
  if (mins < 60) {
    return `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}

/**
 * Resolves the effective attendance status of a record, preserving backward compatibility
 * for legacy attendance records that lack explicit status/checkOutTime fields.
 */
export function getEffectiveAttendanceStatus(
  record: Pick<AttendanceRecord, 'status' | 'checkOutTime' | 'date'>,
  todayDateStr?: string
): AttendanceStatus {
  if (record.status === 'checked_out' || Boolean(record.checkOutTime)) {
    return 'checked_out';
  }
  if (record.status === 'checked_in') {
    return 'checked_in';
  }
  // Legacy records without status or checkOutTime: only consider active if from today
  const today = todayDateStr || getDateStringInTimezone();
  return record.date === today ? 'checked_in' : 'checked_out';
}

/**
 * Formats an attendance status enum into a user-facing label.
 */
export function formatAttendanceStatusLabel(status: AttendanceStatus): string {
  return status === 'checked_in' ? 'Checked In' : 'Checked Out';
}

export interface AttendanceDashboardMetrics {
  totalVisitsToday: number;
  currentlyInsideCount: number;
  completedSessionsToday: number;
  uniqueMembersToday: number;
}

/**
 * Computes real-time attendance KPIs for the Front Desk and Dashboard.
 * 'currentlyInsideCount' strictly counts active sessions ('checked_in').
 */
export function computeAttendanceDashboardMetrics(
  attendance: AttendanceRecord[] = [],
  todayDateStr?: string,
  timeZone?: string
): AttendanceDashboardMetrics {
  const today = todayDateStr || getDateStringInTimezone(new Date(), timeZone);
  const todayRecords = attendance.filter((a) => (a.date || '').split('T')[0] === today);

  let currentlyInsideCount = 0;
  let completedSessionsToday = 0;
  const uniqueMemberIds = new Set<string>();

  for (const record of attendance) {
    const status = getEffectiveAttendanceStatus(record, today);
    if (status === 'checked_in') {
      currentlyInsideCount++;
    }
  }

  for (const record of todayRecords) {
    if (record.memberId) {
      uniqueMemberIds.add(record.memberId);
    }
    const status = getEffectiveAttendanceStatus(record, today);
    if (status === 'checked_out') {
      completedSessionsToday++;
    }
  }

  return {
    totalVisitsToday: todayRecords.length,
    currentlyInsideCount,
    completedSessionsToday,
    uniqueMembersToday: uniqueMemberIds.size,
  };
}
