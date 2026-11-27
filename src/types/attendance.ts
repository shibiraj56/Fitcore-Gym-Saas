export type AttendanceStatus = 'checked_in' | 'checked_out';

export interface AttendanceRecord {
  id: string;
  gymId: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  checkInTime: string; // ISO String or HH:mm
  checkOutTime?: string; // ISO String when checked out
  durationMinutes?: number; // Total session duration in minutes
  status?: AttendanceStatus; // 'checked_in' | 'checked_out'
  date: string; // YYYY-MM-DD in gym timezone
  membershipStatus: string;
  notes?: string;
  checkedInBy?: string;
  checkedOutBy?: string;
  updatedAt?: string;
}
