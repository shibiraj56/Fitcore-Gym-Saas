import React, { useState, useEffect, useRef } from 'react';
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
  Target,
  BarChart2,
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
import { attendanceService } from '../../services/attendanceService';
import { paymentService } from '../../services/paymentService';
import { expenseService } from '../../services/expenseService';
import { membershipService } from '../../services/membershipService';
import { NOTIFICATION_EVENT } from '../../services/appNotificationService';
import { formatCurrency, formatDate, getDaysUntilExpiry } from '../../utils/formatters';
import {
  computeAttendanceDashboardMetrics,
  formatDuration,
  formatTimeInTimezone,
  getDateStringInTimezone,
  getEffectiveAttendanceStatus,
} from '../../utils/attendanceUtils';
import { StatCard } from '../../components/common/StatCard';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { GymStackIcon } from '../../components/common/GymStackLogo';
import { Member } from '../../types/member';
import { MemberMembership } from '../../types/membership';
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
import { clsx } from 'clsx';

// Donut chart status palette specification:
// { name: 'Active', color: '#10B981' }
// { name: 'Expiring', color: '#F59E0B' }
// { name: 'Expired', color: '#EF4444' }
// { name: 'Inactive', color: '#94A3B8' }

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
      className="gymstack-chart-tooltip fitcore-chart-tooltip rounded-lg px-3 py-1.5 pointer-events-none select-none transition-shadow"
      style={{
        backgroundColor: '#FFFFFF',
        color: '#111827',
        border: '1px solid #E5E7EB',
        borderRadius: '8px',
        boxShadow: '0 4px 6px -1px rgba(16, 24, 40, 0.08)',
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
        className="gymstack-tooltip-count"
        style={{
          fontSize: '11px',
          fontWeight: 500,
          color: '#667085',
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
  const statCardRefs = useRef<(HTMLDivElement | null)[]>([]);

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
          const [mList, aList, mbrList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
            membershipService.getMemberships(gymId).catch(() => []),
          ]);

          const mbrMap = new Map<string, MemberMembership>();
          // Sort mbrList so active memberships with latest endDate take precedence
          const sortedMbrList = [...mbrList].sort((a, b) => {
            const aActive = a.status === 'active' ? 1 : 0;
            const bActive = b.status === 'active' ? 1 : 0;
            if (aActive !== bActive) return aActive - bActive;
            return (a.endDate || '').localeCompare(b.endDate || '');
          });

          for (const mbr of sortedMbrList) {
            if (mbr.status !== 'cancelled' && mbr.endDate) {
              if (mbr.memberId) mbrMap.set(mbr.memberId, mbr);
              if (mbr.memberNumber) mbrMap.set(mbr.memberNumber, mbr);
            }
          }

          const enrichedMembers = mList.map((m) => {
            const mbr = mbrMap.get(m.id) || (m.memberNumber ? mbrMap.get(m.memberNumber) : undefined);
            if (!mbr) return m;
            return {
              ...m,
              planExpiryDate: mbr.endDate || m.planExpiryDate,
              activePlanName: mbr.planName || m.activePlanName,
              activePlanId: mbr.planId || m.activePlanId,
            };
          });

          if (isSubscribed) {
            setMembers(enrichedMembers);
            setAttendance(aList);
            setPayments([]);
            setExpenses([]);
          }
        } else {
          // Owners and managers load members, attendance, recorded payments, and expenses
          const [mList, aList, pList, eList, mbrList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
            paymentService.getPayments(gymId),
            expenseService.getExpenses(gymId, userProfile?.role).catch(() => []),
            membershipService.getMemberships(gymId).catch(() => []),
          ]);

          const mbrMap = new Map<string, MemberMembership>();
          // Sort mbrList so active memberships with latest endDate take precedence
          const sortedMbrList = [...mbrList].sort((a, b) => {
            const aActive = a.status === 'active' ? 1 : 0;
            const bActive = b.status === 'active' ? 1 : 0;
            if (aActive !== bActive) return aActive - bActive;
            return (a.endDate || '').localeCompare(b.endDate || '');
          });

          for (const mbr of sortedMbrList) {
            if (mbr.status !== 'cancelled' && mbr.endDate) {
              if (mbr.memberId) mbrMap.set(mbr.memberId, mbr);
              if (mbr.memberNumber) mbrMap.set(mbr.memberNumber, mbr);
            }
          }

          const enrichedMembers = mList.map((m) => {
            const mbr = mbrMap.get(m.id) || (m.memberNumber ? mbrMap.get(m.memberNumber) : undefined);
            if (!mbr) return m;
            return {
              ...m,
              planExpiryDate: mbr.endDate || m.planExpiryDate,
              activePlanName: mbr.planName || m.activePlanName,
              activePlanId: mbr.planId || m.activePlanId,
            };
          });

          if (isSubscribed) {
            setMembers(enrichedMembers);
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

    // Invalidate and refetch immediately when real-time data events fire
    const handleDataChanged = () => {
      if (isSubscribed) {
        loadData();
      }
    };
    window.addEventListener(NOTIFICATION_EVENT, handleDataChanged);

    return () => {
      isSubscribed = false;
      window.removeEventListener(NOTIFICATION_EVENT, handleDataChanged);
    };
  }, [gymId, isTrainer, authLoading, isDemoMode, userProfile?.role]);

  // Derived KPI metrics using deterministic utilities
  const memberCounts = computeMemberLifecycleCounts(members);
  const financials = computeFinancialSummaries(payments, expenses);

  const today = getDateStringInTimezone(new Date(), currentGym?.timezone);
  const attendanceMetrics = computeAttendanceDashboardMetrics(attendance, today, currentGym?.timezone);
  const todayAttendanceCount = attendanceMetrics.totalVisitsToday;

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
        <div className="relative mb-4">
          <GymStackIcon size="2xl" className="filter drop-shadow-[0_4px_24px_var(--brand-glow)] animate-pulse" alt="GymStack" />
        </div>
        <div className="w-8 h-8 border-2 border-[var(--brand-primary)]/30 border-t-[var(--brand-primary)] rounded-full animate-spin mb-3 shadow-[0_0_20px_var(--brand-glow)]" />
        <p className="text-xs font-semibold text-[var(--text-secondary)]">Loading tenant analytics...</p>
      </div>
    );
  }

  if (!gymId && !isDemoMode) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-8 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl">
        <AlertCircle className="w-10 h-10 text-[var(--warning-main)] mb-3" />
        <h3 className="text-lg font-bold text-[var(--text-primary)]">No Gym Tenant Assigned</h3>
        <p className="text-xs text-[var(--text-muted)] max-w-md mt-1 leading-relaxed">
          Your authenticated account is not associated with an authorized gym tenant. Please contact your gym administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Demo Data Environment Ribbon - Slim & Elegant */}
      {isDemoMode && (
        <div className="p-2.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>
              <strong className="font-semibold">DEMO ENVIRONMENT</strong> — All figures, member lists, and financial summaries are simulated sample data.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-[var(--warning-light)] text-[var(--warning-text)] border border-[var(--warning-border)] px-2 py-0.5 rounded font-bold uppercase tracking-wider flex-shrink-0">
            Sample Data
          </span>
        </div>
      )}

      {/* Welcome Banner */}
      <Card variant="elevated" className="p-0 overflow-hidden bg-white border border-[#E8EAF1] shadow-xs rounded-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 sm:p-7">
          <div className="flex items-start gap-4">
            {currentGym?.logoUrl ? (
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-white border border-[#E8EAF1] p-1.5 items-center justify-center flex-shrink-0 overflow-hidden shadow-xs">
                <img
                  src={currentGym.logoUrl}
                  alt={currentGym.name}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-[#F3EEFF] border border-[#7C3AED]/20 p-2 items-center justify-center flex-shrink-0 overflow-hidden shadow-xs">
                <GymStackIcon size="md" alt="GymStack" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7C3AED] mb-1.5 uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#7C3AED] animate-pulse" />
                <span>Facility Operational</span>
                <span className="text-[#98A2B3]">•</span>
                <span className="text-[#667085] font-normal">{formattedCurrentDate}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#171827] tracking-tight">
                Welcome back, {userProfile?.displayName?.split(' ')[0] || 'Partner'}
              </h2>
              <p className="text-xs sm:text-sm text-[#667085] mt-1 max-w-xl">
                You are managing <span className="font-semibold text-[#7C3AED]">{currentGym?.name || 'Assigned Gym'}</span> ({currentGym?.code || 'GYM'}). Here is today's real-time facility performance.
              </p>
            </div>
          </div>

          {/* Quick Action Launcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => navigate('/attendance')}
              variant="outline"
              size="sm"
              leftIcon={<UserCheck className="w-4 h-4 text-[#7C3AED]" />}
            >
              Check In
            </Button>
            {!isTrainer && (
              <Button
                onClick={() => navigate('/payments')}
                variant="outline"
                size="sm"
                leftIcon={<Receipt className="w-4 h-4 text-[#7C3AED]" />}
              >
                Record Payment
              </Button>
            )}
            <Button
              onClick={() => navigate('/plans')}
              variant="outline"
              size="sm"
              leftIcon={<Dumbbell className="w-4 h-4 text-[#7C3AED]" />}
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
      </Card>

      {/* Primary KPI Cards - with animated counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          ref={(el) => (statCardRefs.current[0] = el)}
          title="Total Registered Members"
          value={memberCounts.total}
          icon={<Users className="w-5 h-5 text-[#7C3AED]" />}
          comparison="registered member profiles"
          animate
        />

        <StatCard
          ref={(el) => (statCardRefs.current[1] = el)}
          title="Active Memberships"
          value={memberCounts.activeTotal}
          icon={<CreditCard className="w-5 h-5 text-[#10B981]" />}
          badge={
            memberCounts.activePercentage === 100 && memberCounts.total > 0
              ? 'All Active'
              : `${memberCounts.activePercentage}% Active`
          }
          comparison="Memberships currently in effect"
          animate
        />

        <StatCard
          ref={(el) => (statCardRefs.current[2] = el)}
          title="Today's Check-ins"
          value={attendanceMetrics.totalVisitsToday}
          icon={<UserCheck className="w-5 h-5 text-[#7C3AED]" />}
          badge={`${attendanceMetrics.currentlyInsideCount} Inside`}
          comparison={`${attendanceMetrics.completedSessionsToday} completed • ${attendanceMetrics.uniqueMembersToday} unique`}
          animate
        />

        {isTrainer ? (
          <StatCard
            ref={(el) => (statCardRefs.current[3] = el)}
            title="Floor Check-in Rate"
            value={`${memberCounts.activeTotal > 0 ? Math.round((todayAttendanceCount / memberCounts.activeTotal) * 100) : 0}%`}
            icon={<UserCheck className="w-5 h-5 text-[#10B981]" />}
            comparison="active member attendance"
            trend="up"
            trendValue="Floor Activity"
            animate
          />
        ) : (
          <StatCard
            ref={(el) => (statCardRefs.current[3] = el)}
            title="Revenue This Month"
            value={formatCurrency(financials.currentMonthRevenue)}
            icon={<TrendingUp className="w-5 h-5 text-[#10B981]" />}
            comparison={`${MONTH_NAMES[new Date().getMonth()]} receipts`}
            animate
          />
        )}
      </div>

      {/* Analytics Row: Revenue Trend & Donut Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Performance or Floor Attendance Chart */}
        <Card
          variant="elevated"
          className="lg:col-span-2"
          title={isTrainer ? "Floor Check-ins & Attendance Trend" : "Revenue Performance & Cash Flow"}
          subtitle={
            isTrainer ? (
              `${timeframe.charAt(0).toUpperCase() + timeframe.slice(1)} gym floor check-in volume`
            ) : (
              <span className="text-[11px] text-[#667085]">
                Collections: <strong className="text-[#171827] font-medium">{formatCurrency(timeframeRevenue)}</strong>
                {' • '}Expenses: <strong className="text-[#EF4444] font-medium">{formatCurrency(timeframeExpenses)}</strong>
                {' • '}Net Flow: <strong className={clsx('font-medium', timeframeNet >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]')}>{formatCurrency(timeframeNet)}</strong>
              </span>
            )
          }
          action={
            <div className="flex items-center gap-1 bg-[#F8F9FC] p-1 rounded-lg border border-[#E8EAF1] text-xs">
              {(['weekly', 'monthly', 'yearly'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTimeframe(t)}
                  className={clsx(
                    'px-2.5 py-1 rounded-md font-medium capitalize transition-all',
                    timeframe === t
                      ? 'bg-white shadow-xs text-[#7C3AED] font-semibold border border-[#E8EAF1]'
                      : 'text-[#667085] hover:text-[#171827]'
                  )}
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
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="period"
                    stroke="#98A2B3"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#E8EAF1' }}
                  />
                  <YAxis
                    stroke="#98A2B3"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#E8EAF1' }}
                    tickFormatter={isTrainer ? (val) => `${val}` : (val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`)}
                  />
                  <Tooltip
                    itemSorter={(item) => (item.dataKey === 'revenue' || item.name === 'Collections' ? -1 : 1)}
                    formatter={(val: number, name: string) => [
                      isTrainer ? `${val} check-ins` : formatCurrency(val),
                      name === 'expenses' || name === 'Expenses'
                        ? 'Expenses'
                        : isTrainer
                        ? 'Floor Attendance'
                        : 'Collections',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E8EAF1',
                      borderRadius: '10px',
                      color: '#171827',
                      fontSize: '12px',
                      boxShadow: '0 10px 25px rgba(16, 24, 40, 0.08)',
                    }}
                    itemStyle={{ fontWeight: 600 }}
                    labelStyle={{ color: '#171827', fontWeight: 700 }}
                  />
                  {!isTrainer && (
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses"
                      stroke="#EF4444"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorExp)"
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={isTrainer ? "attendance" : "revenue"}
                    name={isTrainer ? "Floor Attendance" : "Collections"}
                    stroke="#7C3AED"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-6 bg-[#F8F9FC] rounded-xl border border-dashed border-[#E8EAF1]">
                <Receipt className="w-8 h-8 text-[var(--text-muted)] mb-2 opacity-60" />
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  No {isTrainer ? 'check-in' : 'revenue'} activity recorded for this {timeframe} period
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 max-w-sm">
                  {isTrainer
                    ? 'Member front-desk check-ins will generate floor analytics automatically.'
                    : 'Collections and disbursements recorded during this period will appear here in real time.'}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Membership Status Distribution */}
        <Card variant="elevated" title="Membership Distribution" subtitle="Proportion of member lifecycle statuses">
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
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-primary)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.4)',
                    }}
                    itemStyle={{ color: 'var(--text-primary)' }}
                    labelStyle={{ color: 'var(--text-primary)', fontWeight: 700 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-4 text-[var(--text-muted)]">
                <Users className="w-8 h-8 text-[var(--text-muted)] mb-2 opacity-60" />
                <p className="text-xs font-semibold text-[var(--text-secondary)]">No member lifecycle records</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Register members to view distribution.</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-primary)] text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--success-main)]" />
              <span className="text-[var(--text-muted)]">Active:</span>
              <span className="font-semibold text-[var(--text-primary)] ml-auto">{memberCounts.active}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--warning-main)]" />
              <span className="text-[var(--text-muted)]">Expiring:</span>
              <span className="font-semibold text-[var(--text-primary)] ml-auto">{memberCounts.expiring}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--error-main)]" />
              <span className="text-[var(--text-muted)]">Expired:</span>
              <span className="font-semibold text-[var(--text-primary)] ml-auto">{memberCounts.expired}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)]" />
              <span className="text-[var(--text-muted)]">Inactive:</span>
              <span className="font-semibold text-[var(--text-primary)] ml-auto">{memberCounts.inactive}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Operational Sections: Expiring Members, Today's Checkins & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Expiring Soon Watchlist */}
        <Card variant="elevated"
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
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              <CheckCircle2 className="w-8 h-8 text-[var(--success-main)] mx-auto mb-2 opacity-80" />
              No memberships expiring in the next 14 days.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-primary)] -my-2">
              {expiringMembers.map((member) => {
                const days = getDaysUntilExpiry(member.planExpiryDate);
                return (
                  <div key={member.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)] leading-tight">{member.fullName}</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                        {member.memberNumber} • {member.activePlanName || 'Membership'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded font-medium bg-[var(--warning-bg)] text-[var(--warning-text)] border border-[var(--warning-border)]">
                        {days === 0 ? 'Today' : `${days} days left`}
                      </span>
                      <p className="text-[10px] text-[var(--text-muted)] mt-1">{formatDate(member.planExpiryDate)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Live Attendance Activity */}
        <Card variant="elevated"
          title="Today's Front Desk Activity"
          subtitle="Live occupancy, visits & check-out sessions"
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
          {/* 4-Metric Attendance Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 pb-3 border-b border-[var(--border-primary)]">
            <div className="px-2.5 py-1.5 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1]">
              <p className="text-[10px] font-semibold text-[#667085] uppercase">Visits</p>
              <p className="text-sm font-bold text-[#171827]">{attendanceMetrics.totalVisitsToday}</p>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0]">
              <p className="text-[10px] font-semibold text-[#027A48] uppercase">Inside Gym</p>
              <p className="text-sm font-bold text-[#027A48]">{attendanceMetrics.currentlyInsideCount}</p>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-[#F3EEFF] border border-[#DDD6FE]">
              <p className="text-[10px] font-semibold text-[#6D28D9] uppercase">Completed</p>
              <p className="text-sm font-bold text-[#6D28D9]">{attendanceMetrics.completedSessionsToday}</p>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
              <p className="text-[10px] font-semibold text-[#175CD3] uppercase">Unique</p>
              <p className="text-sm font-bold text-[#175CD3]">{attendanceMetrics.uniqueMembersToday}</p>
            </div>
          </div>

          {recentAttendance.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              <Clock className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2 opacity-60" />
              No check-ins recorded today yet.
              <p className="text-[11px] mt-1">Members checking in will appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-primary)] -my-2">
              {recentAttendance.map((rec) => {
                const effStatus = getEffectiveAttendanceStatus(rec, today);
                const isInside = effStatus === 'checked_in';
                return (
                  <div key={rec.id} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center font-bold text-[10px] ${
                          isInside
                            ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-main)]'
                            : 'bg-[#F3EEFF] border-[#DDD6FE] text-[#6D28D9]'
                        }`}
                      >
                        {isInside ? 'IN' : 'OUT'}
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">{rec.memberName}</p>
                        <p className="text-[11px] text-[var(--text-muted)] font-mono">{rec.memberNumber}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {formatTimeInTimezone(rec.checkInTime, currentGym?.timezone)}
                        {rec.checkOutTime
                          ? ` – ${formatTimeInTimezone(rec.checkOutTime, currentGym?.timezone)}`
                          : ''}
                      </span>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {rec.checkOutTime
                          ? `Duration: ${formatDuration(rec.durationMinutes)}`
                          : `Inside • ${rec.checkedInBy || 'Reception'}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Recent Payment Invoices (Owner) or Floor Roster (Trainer) */}
        {isTrainer ? (
          <Card variant="elevated"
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
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <Users className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2 opacity-60" />
                No active members found.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-primary)] -my-2">
                {members.slice(0, 5).map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">{m.fullName}</p>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono">
                        {m.memberNumber} • {m.activePlanName || 'Fitness'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded font-medium text-[10px] bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)]">
                        {m.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : (
          <Card variant="elevated"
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
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <Receipt className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2 opacity-60" />
                No payment transactions recorded.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-primary)] -my-2">
                {recentPayments.map((pay) => (
                  <div key={pay.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">{pay.memberName}</p>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono">
                        {pay.receiptNumber} • {pay.paymentMethod.toUpperCase()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[var(--text-primary)]">{formatCurrency(pay.amount)}</p>
                      <span className="inline-block text-[10px] text-[var(--success-main)] font-medium">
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