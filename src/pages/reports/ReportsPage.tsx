import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Download,
  Calendar,
  Filter,
  Users,
  CreditCard,
  UserCheck,
  TrendingUp,
  TrendingDown,
  Receipt,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { paymentService } from '../../services/paymentService';
import { expenseService } from '../../services/expenseService';
import { attendanceService } from '../../services/attendanceService';
import { membershipService } from '../../services/membershipService';
import { Member } from '../../types/member';
import { MemberMembership } from '../../types/membership';
import { Payment, Expense } from '../../types/finance';
import { AttendanceRecord } from '../../types/attendance';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, formatTime, getDaysUntilExpiry } from '../../utils/formatters';
import { GymStackChartTooltip } from '../../components/common/ChartTooltip';

export const ReportsPage: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const isTrainer = userProfile?.role === 'trainer';

  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'financial' | 'members' | 'attendance'>('financial');
  const [loading, setLoading] = useState(true);

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';

  useEffect(() => {
    if (isTrainer) {
      setLoading(false);
      return;
    }
    if (!gymId && !isDemoMode) {
      setLoading(false);
      return;
    }
    async function loadData() {
      setLoading(true);
      try {
        const [mList, mbrList, pList, eList, aList] = await Promise.all([
          memberService.getMembers(gymId),
          membershipService.getMemberships(gymId).catch(() => []),
          paymentService.getPayments(gymId),
          expenseService.getExpenses(gymId),
          attendanceService.getAttendance(gymId),
        ]);

        const mbrMap = new Map<string, MemberMembership>();
        for (const mbr of mbrList) {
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
            planExpiryDate: m.planExpiryDate || mbr.endDate,
            activePlanName: m.activePlanName || mbr.planName,
            activePlanId: m.activePlanId || mbr.planId,
          };
        });

        setMembers(enrichedMembers);
        setPayments(pList);
        setExpenses(eList);
        setAttendance(aList);
      } catch (err) {
        console.error('Failed to load reports data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [gymId, isTrainer]);

  // Financial calculations preserving authentic business logic
  const totalRevenue = payments.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netIncome = totalRevenue - totalExpenses;
  const isNetDeficit = netIncome < 0;

  // Sanitizes a field against CSV Formula Injection (CWE-1236) and escapes double quotes
  const sanitizeCSV = (val: unknown): string => {
    if (val === null || val === undefined) return '""';
    let str = String(val);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    str = str.replace(/"/g, '""');
    return `"${str}"`;
  };

  // Real CSV export generator from authorized records
  const exportToCSV = (datasetType: 'payments' | 'members' | 'attendance' | 'expenses') => {
    if (isTrainer) {
      error('403 Forbidden', 'Trainers are not authorized to export business reports or financial data.');
      return;
    }
    let csvContent = '';
    let filename = '';

    if (datasetType === 'payments') {
      filename = `${currentGym?.code || 'GYM'}_Payments_Report_${new Date().toISOString().split('T')[0]}.csv`;
      csvContent = 'ReceiptNumber,MemberName,MemberNumber,PlanName,Amount,Method,Date,Status,RecordedBy\n';
      payments.forEach((p) => {
        csvContent += `${sanitizeCSV(p.receiptNumber)},${sanitizeCSV(p.memberName)},${sanitizeCSV(p.memberNumber)},${sanitizeCSV(p.planName || '')},${p.amount},${sanitizeCSV(p.paymentMethod)},${sanitizeCSV(p.date)},${sanitizeCSV(p.status)},${sanitizeCSV(p.recordedBy)}\n`;
      });
    } else if (datasetType === 'members') {
      filename = `${currentGym?.code || 'GYM'}_Members_Audit_${new Date().toISOString().split('T')[0]}.csv`;
      csvContent = 'MemberNumber,FullName,Phone,Email,Status,ActivePlan,ExpiryDate,JoinDate\n';
      members.forEach((m) => {
        csvContent += `${sanitizeCSV(m.memberNumber)},${sanitizeCSV(m.fullName)},${sanitizeCSV(m.phone)},${sanitizeCSV(m.email || '')},${sanitizeCSV(m.status)},${sanitizeCSV(m.activePlanName || '')},${sanitizeCSV(m.planExpiryDate || '')},${sanitizeCSV(m.joinDate)}\n`;
      });
    } else if (datasetType === 'attendance') {
      filename = `${currentGym?.code || 'GYM'}_Attendance_Report_${new Date().toISOString().split('T')[0]}.csv`;
      csvContent = 'Date,CheckInTime,CheckOutTime,DurationMinutes,AttendanceStatus,MemberName,MemberNumber,MembershipStatus,CheckedInBy,CheckedOutBy\n';
      attendance.forEach((a) => {
        csvContent += `${sanitizeCSV(a.date)},${sanitizeCSV(a.checkInTime)},${sanitizeCSV(a.checkOutTime || '')},${a.durationMinutes ?? ''},${sanitizeCSV(a.status || 'checked_in')},${sanitizeCSV(a.memberName)},${sanitizeCSV(a.memberNumber)},${sanitizeCSV(a.membershipStatus)},${sanitizeCSV(a.checkedInBy || '')},${sanitizeCSV(a.checkedOutBy || '')}\n`;
      });
    } else {
      filename = `${currentGym?.code || 'GYM'}_Expenses_Report_${new Date().toISOString().split('T')[0]}.csv`;
      csvContent = 'Title,Category,Amount,Date,Reference,RecordedBy\n';
      expenses.forEach((e) => {
        csvContent += `${sanitizeCSV(e.title)},${sanitizeCSV(e.category)},${e.amount},${sanitizeCSV(e.date)},${sanitizeCSV(e.reference || '')},${sanitizeCSV(e.recordedBy)}\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    success('CSV Export Generated', `Exported ${filename} from authorized dataset.`);
  };

  // Preserve exact comparison data with authentic negative balance representation
  const financialComparisonData = [
    { name: 'Collections', amount: totalRevenue, fill: '#10B981' },
    { name: 'Disbursements', amount: totalExpenses, fill: '#EF4444' },
    {
      name: isNetDeficit ? 'Net Deficit' : 'Net Surplus',
      amount: netIncome,
      fill: isNetDeficit ? '#DC2626' : '#3B82F6',
    },
  ];

  if (isTrainer) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-[#E8EAF1] shadow-sm max-w-lg mx-auto my-12">
        <div className="w-12 h-12 bg-[#FEF2F2] text-[#DC2626] rounded-xl flex items-center justify-center mx-auto mb-4 font-bold text-lg border border-[#FECACA]">
          403
        </div>
        <h2 className="text-lg font-bold text-[#171827] mb-1">Access Restricted</h2>
        <p className="text-xs text-[#667085] mb-4">
          Trainers are not authorized to view financial summaries, business analytics, or download ledger reports.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* Header & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#171827] tracking-tight">Business Reports & Audits</h2>
          <p className="text-xs text-[#667085] mt-0.5">
            Operational and financial metrics for {currentGym?.name}
          </p>
        </div>

        {/* Real CSV Export Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV('payments')}
            leftIcon={<Download className="w-3.5 h-3.5 text-[#7C3AED]" />}
          >
            Export Invoices CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV('members')}
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" />}
          >
            Export Members CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV('expenses')}
            leftIcon={<Download className="w-3.5 h-3.5 text-[#DC2626]" />}
          >
            Export Expenses CSV
          </Button>
        </div>
      </div>

      {/* Report Switcher Tabs */}
      <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-[#E8EAF1] shadow-xs text-xs w-fit">
        {(['financial', 'members', 'attendance'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg font-semibold capitalize transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-[#667085] hover:text-[#171827] hover:bg-[#F8F9FC]'
            }`}
          >
            {tab} Report
          </button>
        ))}
      </div>

      {/* =========================================================================
          TAB 1: FINANCIAL AUDIT REPORT
         ========================================================================= */}
      {activeTab === 'financial' && (
        <div className="space-y-6">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs font-semibold text-[#667085] uppercase tracking-wider">Gross Collections</span>
              <p className="text-2xl font-extrabold text-[#059669] mt-2">{formatCurrency(totalRevenue)}</p>
              <p className="text-xs text-[#667085] mt-1">{payments.length} verified transactions</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs font-semibold text-[#667085] uppercase tracking-wider">Operating Expenses</span>
              <p className="text-2xl font-extrabold text-[#DC2626] mt-2">{formatCurrency(totalExpenses)}</p>
              <p className="text-xs text-[#667085] mt-1">{expenses.length} expense vouchers</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs font-semibold text-[#667085] uppercase tracking-wider">
                {isNetDeficit ? 'Net Operating Deficit' : 'Net Operating Surplus'}
              </span>
              <p className={`text-2xl font-extrabold mt-2 ${isNetDeficit ? 'text-[#DC2626]' : 'text-[#171827]'}`}>
                {formatCurrency(netIncome)}
              </p>
              <p className="text-xs text-[#667085] mt-1">Pre-tax operating balance</p>
            </div>
          </div>

          {/* Comparison Bar Chart with Contrasting Light & Dark Tooltip */}
          <Card
            title="Financial Overview Comparison"
            subtitle="Gross collections vs operational disbursements and net balance"
          >
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={financialComparisonData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#777184" fontSize={12} tickLine={false} />
                  <YAxis
                    stroke="#777184"
                    fontSize={12}
                    tickLine={false}
                    tickFormatter={(v) => {
                      if (v === 0) return '₹0';
                      const prefix = v < 0 ? '-' : '';
                      return `${prefix}₹${Math.abs(v) / 1000}k`;
                    }}
                  />
                  <Tooltip
                    content={<GymStackChartTooltip />}
                    allowEscapeViewBox={{ x: true, y: true }}
                    offset={12}
                    wrapperStyle={{ outline: 'none', zIndex: 50, pointerEvents: 'none' }}
                    contentStyle={{
                      backgroundColor: '#201D2B',
                      borderColor: '#302B3C',
                      borderRadius: '8px',
                      color: '#F5F3FF',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.5)',
                    }}
                    itemStyle={{ color: '#A78BFA' }}
                    labelStyle={{ color: '#F5F3FF', fontWeight: 600 }}
                    formatter={(val: number) => [formatCurrency(val), 'Amount']}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} barSize={54}>
                    {financialComparisonData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Verified Invoices & Collections Table */}
          <Card
            title="Verified Collections Ledger"
            subtitle="Recent payment receipts recorded in this gym tenant"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportToCSV('payments')}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Export
              </Button>
            }
          >
            {payments.length === 0 ? (
              <p className="text-xs text-[#667085] py-6 text-center">No payment transactions recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E8EAF1] text-[#667085] uppercase tracking-wider text-[10px] bg-[#FAFAFC]">
                      <th className="py-2.5 px-3">Receipt #</th>
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Plan / Purpose</th>
                      <th className="py-2.5 px-3">Payment Mode</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EAF1]">
                    {payments.slice(0, 8).map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8F9FC] transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#7C3AED]">{p.receiptNumber}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-[#171827]">{p.memberName}</span>
                          <span className="text-[11px] text-[#667085] font-mono block">{p.memberNumber}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[#475467] font-medium">{p.planName || 'General Fitness'}</td>
                        <td className="py-2.5 px-3">
                          <span className="uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F8F9FC] border border-[#E8EAF1] text-[#344054]">
                            {p.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#667085]">{formatDate(p.date)}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#059669]">
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 2: MEMBERS AUDIT REPORT
         ========================================================================= */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs text-[#667085]">Total Registered</span>
              <p className="text-2xl font-bold text-[#171827] mt-1">{members.length}</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs text-[#059669] font-medium">Active Passes</span>
              <p className="text-2xl font-bold text-[#059669] mt-1">
                {members.filter((m) => {
                  if (m.status !== 'active') return false;
                  const days = m.planExpiryDate ? getDaysUntilExpiry(m.planExpiryDate) : null;
                  return days === null || days >= 0;
                }).length}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs text-[#D97706] font-medium">Expiring Soon (≤7d)</span>
              <p className="text-2xl font-bold text-[#D97706] mt-1">
                {members.filter((m) => {
                  if (!m.planExpiryDate) return false;
                  const days = getDaysUntilExpiry(m.planExpiryDate);
                  return days !== null && days >= 0 && days <= 7;
                }).length}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E8EAF1] shadow-xs">
              <span className="text-xs text-[#DC2626] font-medium">Expired Members</span>
              <p className="text-2xl font-bold text-[#DC2626] mt-1">
                {members.filter((m) => {
                  if (!m.planExpiryDate) return false;
                  const days = getDaysUntilExpiry(m.planExpiryDate);
                  return days !== null && days < 0;
                }).length}
              </p>
            </div>
          </div>

          <Card title="Membership Plan Enrollments" subtitle="Distribution of active gym packages">
            <div className="divide-y divide-[#E8EAF1]">
              {Array.from(new Set(members.map((m) => m.activePlanName || 'No Assigned Plan'))).map((pName) => {
                const count = members.filter((m) => (m.activePlanName || 'No Assigned Plan') === pName).length;
                const percentage = Math.round((count / (members.length || 1)) * 100);
                return (
                  <div key={pName} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#171827]">{pName}</p>
                      <p className="text-[#667085]">{percentage}% of member base</p>
                    </div>
                    <span className="font-bold text-[#7C3AED] text-sm">{count} members</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 3: ATTENDANCE AUDIT REPORT
         ========================================================================= */}
      {activeTab === 'attendance' && (
        <Card title="Attendance Audit Summary" subtitle="Total verified check-in volume">
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] flex items-center justify-between text-xs">
              <span className="text-[#475467] font-medium">Lifetime Total Check-ins Logged:</span>
              <span className="font-bold text-[#171827] text-base">{attendance.length}</span>
            </div>

            <Button
              size="sm"
              onClick={() => exportToCSV('attendance')}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Export Complete Attendance History CSV
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
