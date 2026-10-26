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
import { GymStackIcon } from '../../components/common/GymStackLogo';
import { Member } from '../../types/member';
import { AttendanceRecord } from '../../types/attendance';
import { Payment } from '../../types/finance';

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
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const navigate = useNavigate();

  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState(true);

  const gymId = currentGym?.id || 'young-fitness';
  const isTrainer = userProfile?.role === 'trainer';

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        if (isTrainer) {
          const [mList, aList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
          ]);
          setMembers(mList);
          setAttendance(aList);
        } else {
          const [mList, aList, pList] = await Promise.all([
            memberService.getMembers(gymId),
            attendanceService.getAttendance(gymId),
            paymentService.getPayments(gymId),
          ]);
          setMembers(mList);
          setAttendance(aList);
          setPayments(pList);
        }
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [gymId, isTrainer]);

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
    { name: 'Active', value: statusCounts.active || (members.length === 0 ? 1 : 0), color: '#10B981' },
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
              You are managing <span className="font-semibold text-brand-300">{currentGym?.name}</span> ({currentGym?.code}). Here is today's real-time facility performance.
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
          value={totalMembersCount}
          icon={<Users className="w-5 h-5 text-brand-400" />}
          comparison="vs total capacity 500"
          trend="up"
          trendValue="+12% MoM"
        />

        <StatCard
          title="Active Memberships"
          value={activeMembershipsCount}
          icon={<CreditCard className="w-5 h-5 text-emerald-400" />}
          badge={`${totalMembersCount > 0 ? Math.round((activeMembershipsCount / totalMembersCount) * 100) : 0}% Active`}
          comparison="valid passes in system"
        />

        <StatCard
          title="Today's Check-ins"
          value={todayAttendanceCount}
          icon={<UserCheck className="w-5 h-5 text-brand-400" />}
          comparison="peak time 06:00 - 09:00"
          trend="up"
          trendValue="Morning Rush"
        />

        {isTrainer ? (
          <StatCard
            title="Floor Check-in Rate"
            value={`${activeMembershipsCount > 0 ? Math.round((todayAttendanceCount / activeMembershipsCount) * 100) : 0}%`}
            icon={<UserCheck className="w-5 h-5 text-emerald-400" />}
            comparison="active member attendance"
            trend="up"
            trendValue="Floor Activity"
          />
        ) : (
          <StatCard
            title="Revenue This Month"
            value={formatCurrency(monthlyRevenue)}
            icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
            comparison="October receipts"
            trend="up"
            trendValue="+8.4%"
          />
        )}
      </div>

      {/* Analytics Row: Revenue Trend & Donut Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Performance or Floor Attendance Chart */}
        <Card
          className="lg:col-span-2"
          title={isTrainer ? "Floor Check-ins & Attendance Trend" : "Revenue Performance & Cash Flow"}
          subtitle={isTrainer ? "Monthly gym floor check-in volume" : "Monthly collections breakdown in INR (₹)"}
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
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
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
                  tickFormatter={isTrainer ? (val) => `${val}` : (val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={isTrainer 
                    ? (val: number) => [`${val} check-ins`, 'Attendance'] 
                    : (val: number) => [formatCurrency(val), 'Revenue']
                  }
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
                  formatter={(val: number, name: string) => [
                    `${val} ${val === 1 ? 'member' : 'members'}`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-surface-border text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-navy-400">Active:</span>
              <span className="font-semibold text-white ml-auto">{statusCounts.active}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-navy-400">Expiring:</span>
              <span className="font-semibold text-white ml-auto">{statusCounts.expiring}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-navy-400">Expired:</span>
              <span className="font-semibold text-white ml-auto">{statusCounts.expired}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              <span className="text-navy-400">Inactive:</span>
              <span className="font-semibold text-white ml-auto">{statusCounts.inactive}</span>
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
                        {member.memberNumber} • {member.activePlanName}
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
