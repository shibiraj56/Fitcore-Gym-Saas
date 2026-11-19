export interface MembershipPlan {
  id: string;
  gymId: string;
  name: string; // e.g., 'Gold Annual Pass', 'Monthly Strength'
  durationDays: number; // 30, 90, 180, 365
  price: number;
  description: string;
  features: string[];
  isActive: boolean;
  memberCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export type MembershipStatus = 'active' | 'expiring' | 'expired' | 'cancelled' | 'renewed' | 'superseded';

export interface MemberMembership {
  id: string;
  gymId: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  planId: string;
  planName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  price: number;
  paidAmount: number;
  dueDate?: string; // YYYY-MM-DD
  status: MembershipStatus;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  createdAt: string;
}
