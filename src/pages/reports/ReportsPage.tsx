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
  Receipt,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { memberService } from '../../services/memberService';
import { paymentService } from '../../services/paymentService';
import { expenseService } from '../../services/expenseService';
import { attendanceService } from '../../services/attendanceService';
import { Member } from '../../types/member';
import { Payment, Expense } from '../../types/finance';
import { AttendanceRecord } from '../../types/attendance';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

export const ReportsPage: React.FC = () => {
  const { currentGym } = useAuth();
  const { success } = useToast();

  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'financial' | 'members' | 'attendance'>('financial');
  const [loading, setLoading] = useState(true);

  const gymId = currentGym?.id || 'young-fitness';

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [mList, pList, eList, aList] = await Promise.all([
          memberService.getMembers(gymId),
          paymentService.getPayments(gymId),
          expenseService.getExpenses(gymId),
          attendanceService.getAttendance(gymId),
        ]);
        setMembers(mList);
        setPayments(pList);
        setExpenses(eList);
        setAttendance(aList);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [gymId]);

  const totalRevenue = payments.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netIncome = totalRevenue - totalExpenses;

  // Sanitizes a field against CSV Formula Injection (CWE-1236) and escapes double quotes
  const sanitizeCSV = (val: unknown): string => {
    if (val === null || val === undefined) return '""';
    let str = String(val);
    // Neutralize formula triggers (=, +, -, @, \t, \r)
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    // Escape quotes
    str = str.replace(/"/g, '""');
    return `"${str}"`;
  };

  // Real CSV export generator from authorized records
  const exportToCSV = (datasetType: 'payments' | 'members' | 'attendance' | 'expenses') => {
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
      csvContent = 'Date,Time,MemberName,MemberNumber,Status,CheckedInBy\n';
      attendance.forEach((a) => {
        csvContent += `${sanitizeCSV(a.date)},${sanitizeCSV(a.checkInTime)},${sanitizeCSV(a.memberName)},${sanitizeCSV(a.memberNumber)},${sanitizeCSV(a.membershipStatus)},${sanitizeCSV(a.checkedInBy || '')}\n`;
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

  const financialComparisonData = [
    { name: 'Collections', amount: totalRevenue, fill: '#10B981' },
    { name: 'Disbursements', amount: totalExpenses, fill: '#EF4444' },
    { name: 'Net Balance', amount: Math.max(0, netIncome), fill: '#3B82F6' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900 tracking-tight">Business Reports & Audits</h2>
          <p className="text-xs text-navy-500 mt-0.5">
            Operational and financial metrics for {currentGym?.name}
          </p>
        </div>

        {/* Real CSV Export Button */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV('payments')}
            leftIcon={<Download className="w-4 h-4 text-brand-600" />}
          >
            Export Invoices CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV('members')}
            leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Export Members CSV
          </Button>
        </div>
      </div>

      {/* Report Switcher Tabs */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-surface-border shadow-subtle text-xs">
        {(['financial', 'members', 'attendance'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg font-semibold capitalize transition-all ${
              activeTab === tab
                ? 'bg-navy-900 text-white shadow-subtle'
                : 'text-navy-600 hover:bg-surface-hover'
            }`}
          >
            {tab} Report
          </button>
        ))}
      </div>

      {/* Tab 1: Financial Report */}
      {activeTab === 'financial' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs font-semibold text-navy-500 uppercase tracking-wider">Gross Revenue</span>
              <p className="text-2xl font-extrabold text-emerald-600 mt-2">{formatCurrency(totalRevenue)}</p>
              <p className="text-xs text-navy-500 mt-1">{payments.length} verified invoices</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs font-semibold text-navy-500 uppercase tracking-wider">Operating Expenses</span>
              <p className="text-2xl font-extrabold text-rose-600 mt-2">{formatCurrency(totalExpenses)}</p>
              <p className="text-xs text-navy-500 mt-1">{expenses.length} expense vouchers</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs font-semibold text-navy-500 uppercase tracking-wider">Net Operating Surplus</span>
              <p className="text-2xl font-extrabold text-navy-900 mt-2">{formatCurrency(netIncome)}</p>
              <p className="text-xs text-navy-500 mt-1">Pre-tax operating balance</p>
            </div>
          </div>

          <Card title="Financial Overview Comparison" subtitle="Total collections vs operational disbursements">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={financialComparisonData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip
                    formatter={(val: number) => [formatCurrency(val), 'Amount']}
                    contentStyle={{ backgroundColor: '#101828', borderRadius: '8px', color: '#fff' }}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]} barSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 2: Members Report */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs text-navy-500">Total Members</span>
              <p className="text-2xl font-bold text-navy-900 mt-1">{members.length}</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs text-emerald-600">Active</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {members.filter((m) => m.status === 'active').length}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs text-amber-600">Expiring</span>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {members.filter((m) => m.status === 'expiring').length}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-surface-border shadow-subtle">
              <span className="text-xs text-rose-600">Expired</span>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {members.filter((m) => m.status === 'expired').length}
              </p>
            </div>
          </div>

          <Card title="Membership Plan Enrollments" subtitle="Distribution of active gym plans">
            <div className="divide-y divide-surface-border">
              {Array.from(new Set(members.map((m) => m.activePlanName || 'No Assigned Plan'))).map((pName) => {
                const count = members.filter((m) => (m.activePlanName || 'No Assigned Plan') === pName).length;
                const percentage = Math.round((count / (members.length || 1)) * 100);
                return (
                  <div key={pName} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-navy-900">{pName}</p>
                      <p className="text-navy-500">{percentage}% of member base</p>
                    </div>
                    <span className="font-bold text-navy-800 text-sm">{count} members</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 3: Attendance Report */}
      {activeTab === 'attendance' && (
        <Card title="Attendance Audit Summary" subtitle="Total verified check-in volume">
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-surface-bg border border-surface-border flex items-center justify-between text-xs">
              <span className="text-navy-600 font-medium">Lifetime Total Check-ins Logged:</span>
              <span className="font-bold text-navy-900 text-base">{attendance.length}</span>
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
