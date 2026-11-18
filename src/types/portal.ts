/**
 * GymStack Member ID-Only Portal Types
 * 
 * Strict data contracts for public read-only member portal access.
 * Enforces zero exposure of sensitive PII (phone, email, address, DOB, emergency contacts, notes).
 */

export interface SafeMemberProfile {
  id: string;
  memberNumber: string;
  fullName: string;
  joinDate: string;
  status: 'active' | 'expiring' | 'expired' | 'inactive';
}

export interface SafeGymProfile {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  city?: string;
  logoUrl?: string;
  currencySymbol?: string;
}

export interface SafeMembershipSummary {
  planName: string;
  planExpiryDate: string | null;
  startDate?: string;
  status: 'active' | 'expiring' | 'expired' | 'inactive';
  daysRemaining: number;
}

export interface SafeAttendanceLog {
  id: string;
  date: string;
  checkInTime: string;
}

export interface SafeAttendanceSummary {
  totalVisits: number;
  lastCheckIn: string | null;
  recentLogs: SafeAttendanceLog[];
}

export interface SafePaymentReceipt {
  id: string;
  receiptNumber: string;
  date: string;
  amount: number;
  paymentMethod: string;
  planName?: string;
}

export interface SafePaymentSummary {
  lastPaymentDate: string | null;
  lastPaymentAmount: number | null;
  recentReceipts: SafePaymentReceipt[];
}

export interface MemberPortalSession {
  token: string;
  memberId: string;
  memberNumber: string;
  gymId: string;
  expiresAt: number; // Unix timestamp ms
}

export interface MemberPortalLookupResponse {
  success: boolean;
  session: MemberPortalSession;
  member: SafeMemberProfile;
  gym: SafeGymProfile;
  membership: SafeMembershipSummary;
  attendance: SafeAttendanceSummary;
  payments: SafePaymentSummary;
}
