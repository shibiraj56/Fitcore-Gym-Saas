export interface RevenueTrendPoint {
  period: string; // 'Jan', 'Feb', etc. or 'Mon', 'Tue'
  revenue: number;
  expenses: number;
}

export interface AttendanceTrendPoint {
  date: string;
  count: number;
}

export interface MembershipDistributionPoint {
  name: string;
  value: number;
  color: string;
}

export interface DashboardMetrics {
  totalMembers: number;
  activeMemberships: number;
  todayAttendance: number;
  monthlyRevenue: number;
  expiringCount: number;
  pendingDues: number;
}
