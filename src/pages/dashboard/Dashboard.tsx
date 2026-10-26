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
  Activity,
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
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { attendanceService } from '../../services/attendanceService';
import { paymentService } from '../../services/paymentService';
import { expenseService } from '../../services/expenseService';
import { formatCurrency, formatDate, formatTime, getDaysUntilExpiry } from '../../utils/formatters';
import { StatCard } from '../../components/common/StatCard';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { GymStackIcon } from '../../components/common/GymStackLogo';
import { Member } from '../../types/member';
import { AttendanceRecord } from '../../types/attendance';
import { Payment, Expense } from '../../types/finance';
import {
  getResolvedTenantId,
  computeMemberLifecycleCounts,
  computeDonutDistribution,
  computeFinancialSummaries,
  computeDashboardTimeframeSeries,
  getExpiringMembersList,
  getRecentAttendanceList,
  getRecentPaymentsList,
  MONTH_NAMES,
} from '../../utils/dashboardMetrics';

interface MembershipTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: {
      name?: string;
      value?: number;
      color?: string;
    };
    color?: string;
  }>;
}

const MembershipTooltip: React.FC<MembershipTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;

  const item = payload[0];
  const name = item.name || item.payload?.name || 'Status';
  const count = typeof item.value === 'number' ? item.value : Number(item.payload?.value || 0);
  const color = item.payload?.color || item.color || '#10B981';

  return (
    <div
      className="fitcore-chart-tooltip rounded-lg px-3 py-1.5 pointer-events-none select-none transition-shadow"
      style={{
        backgroundColor: '#FFFFFF',
        color: '#111827',
        border: '1px solid #E5E7EB',
        borderRadius: '8px',
        boxShadow: '0 4px 6px -1px rgba(16, 24, 40, 0.08), 0 2px 4px -1px rgba(16, 24, 40, 0.04)',
        minWidth: '100px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '9999px',
            backgroundColor: color,
            flexShrink: 0,
            display: 'inline-block',
          }}
        />
        <span
          style={{
            fontWeight: 700,
            fontSize: '12px',
            lineHeight: 1.2,
            color: 'inherit',
          }}
        >
          {name}
        </span>
      </div>
      <div
        className="fitcore-tooltip-count"
        style={{
          fontSize: '11px',
          fontWeight: 500,
          color: '#4B5563',
          paddingLeft: '14px',
          lineHeight: 1.2,
        }}
      >
        {count} {count === 1 ? 'member' : 'members'}
      </div>
    </div>
  );
};

export const Dashboard: React.FC = () => {
  const { currentGym, userProfile, isDemoMode, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState(true);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = getResolvedTenantId(userProfile, currentGym, isDemoMode);
  const isTrainer = userProfile?.role === 'trainer';

  useEffect(() => {
    // If auth is still resolving or tenant ID is empty, wait
    if (authLoading || (!gymId && !isDemoMode)) {
      setLoading(false);
      return;
    }

    let isSubscribed = true;

    async function loadData() {
      setLoading(true);
      try {
        if (isTrainer) {
          // Role-based restrictions: trainers cannot query financial collections
          const [mList, aList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
          ]);
          if (isSubscribed) {
            setMembers(mList);
            setAttendance(aList);
            setPayments([]);
            setExpenses([]);
          }
        } else {
          // Owners and managers load members, attendance, recorded payments, and expenses
          const [mList, aList, pList, eList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
            paymentService.getPayments(gymId),
            expenseService.getExpenses(gymId, userProfile?.role).catch(() => []),
          ]);
          if (isSubscribed) {
            setMembers(mList);
            setAttendance(aList);
            setPayments(pList);
            setExpenses(eList);
          }
        }
      } catch (err) {
        console.error(`[Dashboard Error] Failed to load records for tenant "${gymId}":`, err);
      } finally {
        if (isSubscribed) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isSubscribed = false;
    };
  }, [gymId, isTrainer, authLoading, isDemoMode, userProfile?.role]);

  // Derived KPI metrics using deterministic utilities
  const memberCounts = computeMemberLifecycleCounts(members);
  const financials = computeFinancialSummaries(payments, expenses);

  const today = new Date().toISOString().split('T')[0];
  const todayAttendanceCount = attendance.filter((a) => (a.date || '').split('T')[0] === today).length;

  // Expiring soon members (in next 14 days)
  const expiringMembers = getExpiringMembersList(members, 14, 5);

  // Timeframe chart dataset grouped strictly from actual payments, attendance & expenses
  const chartData = computeDashboardTimeframeSeries({
    payments,
    attendance,
    expenses,
    timeframe,
    isTrainer,
  });

  const hasChartData = chartData.some((d) =>
    isTrainer ? d.attendance > 0 : d.revenue > 0 || d.expenses > 0 || d.attendance > 0
  );

  // Timeframe financial totals for the card header
  const timeframeRevenue = chartData.reduce((sum, d) => sum + d.revenue, 0);
  const timeframeExpenses = chartData.reduce((sum, d) => sum + d.expenses, 0);
  const timeframeNet = timeframeRevenue - timeframeExpenses;

  // Membership distribution donut data
  // Color configuration:
  // name: 'Active', color: '#10B981'
  // name: 'Expiring', color: '#F59E0B'
  // name: 'Expired', color: '#EF4444'
  // name: 'Inactive', color: '#94A3B8'
  const donutData = computeDonutDistribution(members);

  // Recent attendance & payments
  const recentAttendance = getRecentAttendanceList(attendance, 5);
  const recentPayments = getRecentPaymentsList(payments, 5);

  const formattedCurrentDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  if (authLoading || (loading && members.length === 0 && payments.length === 0)) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-8">
        <div className="w-8 h-8 border-2 border-brand-500/30 border-t-brand-400 rounded-full animate-spin mb-3 shadow-violet-subtle" />
        <p className="text-xs font-semibold text-navy-300">Loading tenant analytics...</p>
      </div>
    );
  }

  if (!gymId && !isDemoMode) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-8 bg-[#17151F] border border-[#302B3C] rounded-2xl">
        <AlertCircle className="w-10 h-10 text-amber-400 mb-3" />
        <h3 className="text-lg font-bold text-white">No Gym Tenant Assigned</h3>
        <p className="text-xs text-navy-400 max-w-md mt-1 leading-relaxed">
          Your authenticated account is not associated with an authorized gym tenant. Please contact your gym administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Demo Data Environment Watermark */}
      {isDemoMode && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              <strong className="font-semibold">DEMO ENVIRONMENT (SAMPLE DATA)</strong>: All figures, member lists, and financial summaries displayed below are simulated demo records for demonstration.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-bold uppercase tracking-wider flex-shrink-0">
            Sample Data
          </span>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="bg-surface-card border border-surface-border rounded-2xl p-6 sm:p-7 shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          {currentGym?.logoUrl ? (
            <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[#201D2B] border border-surface-border p-1.5 items-center justify-center flex-shrink-0 overflow-hidden shadow-violet-subtle">
              <img
                src={currentGym.logoUrl}
                alt={currentGym.name}
                className="max-w-full max-h-full object-contain"
              />
            </div>
          ) : (
            <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[#201D2B] border border-surface-border p-2 items-center justify-center flex-shrink-0 overflow-hidden shadow-violet-subtle">
              <GymStackIcon size="md" alt="GymStack" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-400 mb-1.5 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-brand-400 animate-pulse shadow-violet-subtle" />
              <span>Facility Operational</span>
              <span className="text-navy-500">•</span>
              <span className="text-navy-400 font-normal">{formattedCurrentDate}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Welcome back, {userProfile?.displayName?.split(' ')[0] || 'Partner'}
            </h2>
            <p className="text-xs sm:text-sm text-navy-400 mt-1 max-w-xl">
              You are managing <span className="font-semibold text-brand-300">{currentGym?.name || 'Assigned Gym'}</span> ({currentGym?.code || 'GYM'}). Here is today's real-time facility performance.
            </p>
          </div>
        </div>

        {/* Quick Action Launcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => navigate('/attendance')}
            variant="outline"
            size="sm"
            leftIcon={<UserCheck className="w-4 h-4 text-brand-400" />}
          >
            Check In
          </Button>
          {!isTrainer && (
            <Button
              onClick={() => navigate('/payments')}
              variant="outline"
              size="sm"
              leftIcon={<Receipt className="w-4 h-4 text-brand-400" />}
            >
              Record Payment
            </Button>
          )}
          <Button
            onClick={() => navigate('/plans')}
            variant="outline"
            size="sm"
            leftIcon={<Dumbbell className="w-4 h-4 text-brand-400" />}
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
          value={memberCounts.total}
          icon={<Users className="w-5 h-5 text-brand-400" />}
          comparison="registered member profiles"
        />

        <StatCard
          title="Active Memberships"
          value={memberCounts.activeTotal}
          icon={<CreditCard className="w-5 h-5 text-emerald-400" />}
          badge={`${memberCounts.activePercentage}% Active`}
          comparison="valid passes in system"
        />

        <StatCard
          title="Today's Check-ins"
          value={todayAttendanceCount}
          icon={<UserCheck className="w-5 h-5 text-brand-400" />}
          comparison="front desk check-ins"
        />

        {isTrainer ? (
          <StatCard
            title="Floor Check-in Rate"
            value={`${memberCounts.activeTotal > 0 ? Math.round((todayAttendanceCount / memberCounts.activeTotal) * 100) : 0}%`}
            icon={<UserCheck className="w-5 h-5 text-emerald-400" />}
            comparison="active member attendance"
            trend="up"
            trendValue="Floor Activity"
          />
        ) : (
          <StatCard
            title="Revenue This Month"
            value={formatCurrency(financials.currentMonthRevenue)}
            icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
            comparison={`${MONTH_NAMES[new Date().getMonth()]} receipts`}
          />
        )}
      </div>

      {/* Analytics Row: Revenue Trend & Donut Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Performance or Floor Attendance Chart */}
        <Card
          className="lg:col-span-2"
          title={isTrainer ? "Floor Check-ins & Attendance Trend" : "Revenue Performance & Cash Flow"}
          subtitle={
            isTrainer ? (
              `${timeframe.charAt(0).toUpperCase() + timeframe.slice(1)} gym floor check-in volume`
            ) : (
              <span className="text-[11px] text-navy-400">
                Collections: <strong className="text-white font-medium">{formatCurrency(timeframeRevenue)}</strong>
                {' • '}Expenses: <strong className="text-rose-400 font-medium">{formatCurrency(timeframeExpenses)}</strong>
                {' • '}Net Flow: <strong className={timeframeNet >= 0 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>{formatCurrency(timeframeNet)}</strong>
              </span>
            )
          }
          action={
            <div className="flex items-center gap-1 bg-[#201D2B] p-1 rounded-lg border border-surface-border text-xs">
              {(['weekly', 'monthly', 'yearly'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeframe(t)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition-all ${
                    timeframe === t
                      ? 'bg-brand-500 shadow-violet-subtle text-white font-semibold'
                      : 'text-navy-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-64 w-full">
            {hasChartData ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="period"
                    stroke="#777184"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#302B3C' }}
                  />
                  <YAxis
                    stroke="#777184"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#302B3C' }}
                    tickFormatter={isTrainer ? (val) => `${val}` : (val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`)}
                  />
                  <Tooltip
                    formatter={(val: number) => [
                      isTrainer ? `${val} check-ins` : formatCurrency(val),
                      isTrainer ? 'Floor Attendance' : 'Collections',
                    ]}
                    contentStyle={{
                      backgroundColor: '#201D2B',
                      borderColor: '#302B3C',
                      borderRadius: '8px',
                      color: '#F5F3FF',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.4)',
                    }}
                    itemStyle={{ color: '#A78BFA', fontWeight: 600 }}
                    labelStyle={{ color: '#F5F3FF', fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey={isTrainer ? "attendance" : "revenue"}
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-6 bg-[#100F17]/30 rounded-xl border border-dashed border-[#302B3C]">
                <Receipt className="w-8 h-8 text-navy-500 mb-2 opacity-60" />
                <p className="text-xs font-semibold text-navy-300">
                  No {isTrainer ? 'check-in' : 'revenue'} activity recorded for this {timeframe} period
                </p>
                <p className="text-[11px] text-navy-500 mt-1 max-w-sm">
                  {isTrainer
                    ? 'Member front-desk check-ins will generate floor analytics automatically.'
                    : 'Collections and disbursements recorded during this period will appear here in real time.'}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Membership Status Distribution */}
        <Card
          title="Membership Distribution"
          subtitle="Proportion of member lifecycle statuses"
        >
          <div className="h-48 w-full flex items-center justify-center">
            {donutData.length > 0 ? (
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
                    content={<MembershipTooltip />}
                    allowEscapeViewBox={{ x: true, y: true }}
                    offset={10}
                    wrapperStyle={{ outline: 'none', zIndex: 50, pointerEvents: 'none' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '8px',
                      color: '#111827',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgba(16, 24, 40, 0.08), 0 2px 4px -1px rgba(16, 24, 40, 0.04)',
                    }}
                    itemStyle={{ color: '#111827' }}
                    labelStyle={{ color: '#111827', fontWeight: 700 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-4 text-navy-400">
                <Users className="w-8 h-8 text-navy-500 mb-2 opacity-60" />
                <p className="text-xs font-semibold text-navy-300">No member lifecycle records</p>
                <p className="text-[11px] text-navy-500 mt-0.5">Register members to view distribution.</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-surface-border text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-navy-400">Active:</span>
              <span className="font-semibold text-white ml-auto">{memberCounts.active}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-navy-400">Expiring:</span>
              <span className="font-semibold text-white ml-auto">{memberCounts.expiring}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-navy-400">Expired:</span>
              <span className="font-semibold text-white ml-auto">{memberCounts.expired}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <span className="text-navy-400">Inactive:</span>
              <span className="font-semibold text-white ml-auto">{memberCounts.inactive}</span>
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
            <div className="py-8 text-center text-xs text-navy-400">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
              No memberships expiring in the next 14 days.
            </div>
          ) : (
            <div className="divide-y divide-surface-border -my-2">
              {expiringMembers.map((member) => {
                const days = getDaysUntilExpiry(member.planExpiryDate);
                return (
                  <div key={member.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white leading-tight">{member.fullName}</p>
                      <p className="text-[11px] text-navy-400 mt-0.5 font-mono">
                        {member.memberNumber} • {member.activePlanName || 'Membership'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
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
            <div className="py-8 text-center text-xs text-navy-400">
              <Clock className="w-8 h-8 text-navy-400 mx-auto mb-2 opacity-60" />
              No check-ins recorded today yet.
            </div>
          ) : (
            <div className="divide-y divide-surface-border -my-2">
              {recentAttendance.map((rec) => (
                <div key={rec.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold text-[10px]">
                      IN
                    </div>
                    <div>
                      <p className="font-semibold text-white">{rec.memberName}</p>
                      <p className="text-[11px] text-navy-400 font-mono">{rec.memberNumber}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold text-navy-200">{formatTime(rec.checkInTime)}</span>
                    <p className="text-[10px] text-navy-400">{rec.checkedInBy || 'Reception'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Payment Invoices (Owner) or Floor Roster (Trainer) */}
        {isTrainer ? (
          <Card
            title="Active Member Roster"
            subtitle="Members on active training plans"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/members')}
                rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
              >
                All Members
              </Button>
            }
          >
            {members.length === 0 ? (
              <div className="py-8 text-center text-xs text-navy-400">
                <Users className="w-8 h-8 text-navy-400 mx-auto mb-2 opacity-60" />
                No active members found.
              </div>
            ) : (
              <div className="divide-y divide-surface-border -my-2">
                {members.slice(0, 5).map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{m.fullName}</p>
                      <p className="text-[11px] text-navy-400 font-mono">
                        {m.memberNumber} • {m.activePlanName || 'Fitness'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded font-medium text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {m.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : (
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
              <div className="py-8 text-center text-xs text-navy-400">
                <Receipt className="w-8 h-8 text-navy-400 mx-auto mb-2 opacity-60" />
                No payment transactions recorded.
              </div>
            ) : (
              <div className="divide-y divide-surface-border -my-2">
                {recentPayments.map((pay) => (
                  <div key={pay.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{pay.memberName}</p>
                      <p className="text-[11px] text-navy-400 font-mono">
                        {pay.receiptNumber} • {pay.paymentMethod.toUpperCase()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-white">{formatCurrency(pay.amount)}</p>
                      <span className="inline-block text-[10px] text-emerald-400 font-medium">
                        {formatDate(pay.date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};
