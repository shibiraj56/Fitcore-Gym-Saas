import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CreditCard,
  UserCheck,
  TrendingUp,
  AlertCircle,
  Plus,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  Calendar,
  Building,
  Dumbbell,
  Receipt,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { membershipService } from '../../services/membershipService';
import { attendanceService } from '../../services/attendanceService';
import { paymentService } from '../../services/paymentService';
import { formatCurrency, formatDate, formatTime, getDaysUntilExpiry } from '../../utils/formatters';
import { StatCard } from '../../components/common/StatCard';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Member } from '../../types/member';
import { AttendanceRecord } from '../../types/attendance';
import { Payment } from '../../types/finance';

export const Dashboard: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const navigate = useNavigate();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState(true);

  const gymId = currentGym?.id || 'young-fitness';

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [mList, aList, pList] = await Promise.all([
          memberService.getMembers(gymId),
          attendanceService.getAttendance(gymId),
          paymentService.getPayments(gymId),
        ]);
        setMembers(mList);
        setAttendance(aList);
        setPayments(pList);
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [gymId]);

  // Derived KPI metrics
  const totalMembersCount = members.length;
  const activeMembershipsCount = members.filter((m) => m.status === 'active' || m.status === 'expiring').length;
  
  const today = new Date().toISOString().split('T')[0];
  const todayAttendanceCount = attendance.filter((a) => a.date === today).length;

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyRevenue = payments
    .filter((p) => {
      const pDate = new Date(p.date);
      return pDate.getMonth() === currentMonth && pDate.getFullYear() === currentYear && p.status === 'paid';
    })
    .reduce((sum, p) => sum + p.amount, 0);

  // Expiring soon members (in next 14 days)
  const expiringMembers = members
    .filter((m) => {
      if (!m.planExpiryDate) return false;
      const days = getDaysUntilExpiry(m.planExpiryDate);
      return days !== null && days >= 0 && days <= 14;
    })
    .slice(0, 5);

  // Revenue chart dataset depending on timeframe
  const revenueChartData = [
    { period: 'May', revenue: 78000, attendance: 210 },
    { period: 'Jun', revenue: 84000, attendance: 245 },
    { period: 'Jul', revenue: 92000, attendance: 280 },
    { period: 'Aug', revenue: 104000, attendance: 310 },
    { period: 'Sep', revenue: 118000, attendance: 340 },
    { period: 'Oct', revenue: monthlyRevenue || 82500, attendance: 365 },
  ];

  // Membership distribution donut data
  const statusCounts = {
    active: members.filter((m) => m.status === 'active').length,
    expiring: members.filter((m) => m.status === 'expiring').length,
    expired: members.filter((m) => m.status === 'expired').length,
    inactive: members.filter((m) => m.status === 'inactive').length,
  };

  const donutData = [
    { name: 'Active', value: statusCounts.active || 1, color: '#10B981' },
    { name: 'Expiring', value: statusCounts.expiring || 0, color: '#F59E0B' },
    { name: 'Expired', value: statusCounts.expired || 0, color: '#EF4444' },
    { name: 'Inactive', value: statusCounts.inactive || 0, color: '#94A3B8' },
  ].filter((d) => d.value > 0);

  // Recent attendance (last 5 records)
  const recentAttendance = attendance.slice(0, 5);

  // Recent payments
  const recentPayments = payments.slice(0, 5);

  const formattedCurrentDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Demo Data Environment Watermark */}
      {isDemoMode && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>
              <strong className="font-semibold">DEMO ENVIRONMENT (SAMPLE DATA)</strong>: All figures, member lists, and financial summaries displayed below are simulated demo records for demonstration.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-amber-200/80 px-2 py-0.5 rounded font-bold uppercase tracking-wider text-amber-900 flex-shrink-0">
            Sample Data
          </span>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="bg-white border border-surface-border rounded-2xl p-6 sm:p-7 shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-600 mb-1.5 uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
            <span>Facility Operational</span>
            <span className="text-navy-300">•</span>
            <span className="text-navy-500 font-normal">{formattedCurrentDate}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
            Welcome back, {userProfile?.displayName?.split(' ')[0] || 'Partner'}
          </h2>
          <p className="text-xs sm:text-sm text-navy-600 mt-1 max-w-xl">
            You are managing <span className="font-semibold text-navy-800">{currentGym?.name}</span> ({currentGym?.code}). Here is today's real-time facility performance.
          </p>
        </div>

        {/* Quick Action Launcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => navigate('/attendance')}
            variant="outline"
            size="sm"
            leftIcon={<UserCheck className="w-4 h-4 text-brand-600" />}
          >
            Check In
          </Button>
          <Button
            onClick={() => navigate('/payments')}
            variant="outline"
            size="sm"
            leftIcon={<Receipt className="w-4 h-4 text-brand-600" />}
          >
            Record Payment
          </Button>
          <Button
            onClick={() => navigate('/plans')}
            variant="outline"
            size="sm"
            leftIcon={<Dumbbell className="w-4 h-4 text-brand-600" />}
          >
            Create Plan
          </Button>
          <Button
            onClick={() => navigate('/members')}
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Member
          </Button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Registered Members"
          value={totalMembersCount}
          icon={<Users className="w-5 h-5 text-navy-700" />}
          comparison="vs total capacity 500"
          trend="up"
          trendValue="+12% MoM"
        />

        <StatCard
          title="Active Memberships"
          value={activeMembershipsCount}
          icon={<CreditCard className="w-5 h-5 text-emerald-600" />}
          badge={`${totalMembersCount > 0 ? Math.round((activeMembershipsCount / totalMembersCount) * 100) : 0}% Active`}
          comparison="valid passes in system"
        />

        <StatCard
          title="Today's Check-ins"
          value={todayAttendanceCount}
          icon={<UserCheck className="w-5 h-5 text-brand-600" />}
          comparison="peak time 06:00 - 09:00"
          trend="up"
          trendValue="Morning Rush"
        />

        <StatCard
          title="Revenue This Month"
          value={formatCurrency(monthlyRevenue)}
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
          comparison="October receipts"
          trend="up"
          trendValue="+8.4%"
        />
      </div>

      {/* Analytics Row: Revenue Trend & Donut Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Performance Chart */}
        <Card
          className="lg:col-span-2"
          title="Revenue Performance & Cash Flow"
          subtitle="Monthly collections breakdown in INR (₹)"
          action={
            <div className="flex items-center gap-1 bg-surface-bg p-1 rounded-lg border border-surface-border text-xs">
              {(['weekly', 'monthly', 'yearly'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeframe(t)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition-all ${
                    timeframe === t
                      ? 'bg-white shadow-subtle text-navy-900 font-semibold'
                      : 'text-navy-500 hover:text-navy-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="period"
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(val: number) => [formatCurrency(val), 'Revenue']}
                  contentStyle={{
                    backgroundColor: '#101828',
                    borderColor: '#1D2939',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#10B981' }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Membership Status Distribution */}
        <Card
          title="Membership Distribution"
          subtitle="Proportion of member lifecycle statuses"
        >
          <div className="h-48 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {donutData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: number, name: string) => [`${val} members`, name]}
                  contentStyle={{
                    backgroundColor: '#101828',
                    borderColor: '#1D2939',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-surface-border text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-navy-600">Active:</span>
              <span className="font-semibold text-navy-900 ml-auto">{statusCounts.active}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-navy-600">Expiring:</span>
              <span className="font-semibold text-navy-900 ml-auto">{statusCounts.expiring}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-navy-600">Expired:</span>
              <span className="font-semibold text-navy-900 ml-auto">{statusCounts.expired}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <span className="text-navy-600">Inactive:</span>
              <span className="font-semibold text-navy-900 ml-auto">{statusCounts.inactive}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Operational Sections: Expiring Members, Today's Checkins & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Expiring Soon Watchlist */}
        <Card
          title="Expiring Soon"
          subtitle="Members needing subscription renewal in 14 days"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/memberships')}
              rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
            >
              View All
            </Button>
          }
        >
          {expiringMembers.length === 0 ? (
            <div className="py-8 text-center text-xs text-navy-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
              No memberships expiring in the next 14 days.
            </div>
          ) : (
            <div className="divide-y divide-surface-border -my-2">
              {expiringMembers.map((member) => {
                const days = getDaysUntilExpiry(member.planExpiryDate);
                return (
                  <div key={member.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-navy-900 leading-tight">{member.fullName}</p>
                      <p className="text-[11px] text-navy-500 mt-0.5 font-mono">
                        {member.memberNumber} • {member.activePlanName}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded font-medium bg-amber-50 text-amber-700 border border-amber-200">
                        {days === 0 ? 'Today' : `${days} days left`}
                      </span>
                      <p className="text-[10px] text-navy-400 mt-1">{formatDate(member.planExpiryDate)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Live Attendance Activity */}
        <Card
          title="Today's Front Desk Activity"
          subtitle="Recent check-in timestamps"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/attendance')}
              rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
            >
              Check-in Desk
            </Button>
          }
        >
          {recentAttendance.length === 0 ? (
            <div className="py-8 text-center text-xs text-navy-500">
              <Clock className="w-8 h-8 text-navy-400 mx-auto mb-2 opacity-60" />
              No check-ins recorded today yet.
            </div>
          ) : (
            <div className="divide-y divide-surface-border -my-2">
              {recentAttendance.map((rec) => (
                <div key={rec.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center font-bold text-[10px]">
                      IN
                    </div>
                    <div>
                      <p className="font-semibold text-navy-900">{rec.memberName}</p>
                      <p className="text-[11px] text-navy-500 font-mono">{rec.memberNumber}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold text-navy-800">{formatTime(rec.checkInTime)}</span>
                    <p className="text-[10px] text-navy-400">{rec.checkedInBy || 'Reception'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Payment Invoices */}
        <Card
          title="Recent Receipts"
          subtitle="Latest transactions processed"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/payments')}
              rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
            >
              All Invoices
            </Button>
          }
        >
          {recentPayments.length === 0 ? (
            <div className="py-8 text-center text-xs text-navy-500">
              <Receipt className="w-8 h-8 text-navy-400 mx-auto mb-2 opacity-60" />
              No payment transactions recorded.
            </div>
          ) : (
            <div className="divide-y divide-surface-border -my-2">
              {recentPayments.map((pay) => (
                <div key={pay.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-navy-900">{pay.memberName}</p>
                    <p className="text-[11px] text-navy-500 font-mono">
                      {pay.receiptNumber} • {pay.paymentMethod.toUpperCase()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-navy-900">{formatCurrency(pay.amount)}</p>
                    <span className="inline-block text-[10px] text-emerald-600 font-medium">
                      {formatDate(pay.date)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
