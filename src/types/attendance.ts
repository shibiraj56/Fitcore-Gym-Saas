export interface AttendanceRecord {
  id: string;
  gymId: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  checkInTime: string; // ISO String or HH:mm
  date: string; // YYYY-MM-DD
  membershipStatus: string;
  notes?: string;
  checkedInBy?: string;
}
