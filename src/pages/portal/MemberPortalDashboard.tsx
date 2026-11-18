/**
 * GymStack Member Portal Dashboard
 * Route: /portal/dashboard
 * 
 * Responsive read-only dashboard for gym members authenticated via Member ID.
 * Strictly adheres to the Graphite + Violet dark theme system.
 * Zero exposure of phone numbers, emails, addresses, emergency contacts, or internal gym records.
 */

import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IdCard,
  LogOut,
  Calendar,
  Clock,
  CreditCard,
  Dumbbell,
  CheckCircle2,
  AlertTriangle,
  Building2,
  ShieldCheck,
  Receipt,
  UserCheck,
  Activity,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useMemberPortal } from '../../context/MemberPortalContext';
import { Button } from '../../components/common/Button';
import { Badge, BadgeVariant } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { StatCard } from '../../components/common/StatCard';
import { GymStackLogo, GymStackIcon } from '../../components/common/GymStackLogo';
import { formatCurrency, formatDate, formatTime } from '../../utils/formatters';

export const MemberPortalDashboard: React.FC = () => {
  const { portalData, exitPortal, isSessionValid } = useMemberPortal();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSessionValid() || !portalData) {
      navigate('/portal', { replace: true });
    }
  }, [isSessionValid, portalData, navigate]);

  if (!portalData) {
    return null;
  }

  const { member, gym, membership, attendance, payments } = portalData;

  const handleExit = () => {
    exitPortal();
    navigate('/portal');
  };

  const getStatusBadgeVariant = (status: string): BadgeVariant => {
    switch (status) {
      case 'active':
        return 'active';
      case 'expiring':
        return 'expiring';
      case 'expired':
        return 'expired';
      case 'inactive':
        return 'inactive';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#171827] flex flex-col selection:bg-[#7C3AED] selection:text-white">
      {/* Top Portal Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8EAF1] px-4 sm:px-6 lg:px-8 py-3.5 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GymStackLogo variant="symbol" size="md" />
            <div className="h-5 w-px bg-[#E8EAF1] hidden sm:block" />
            <div className="hidden sm:flex flex-col">
              <span className="text-xs font-bold text-[#171827] tracking-wide uppercase font-mono">
                {gym.name}
              </span>
              <span className="text-[10px] text-[#7C3AED] font-medium">Member Portal</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <IdCard className="w-4 h-4 text-[#7C3AED]" />
              <span className="text-xs font-mono font-semibold text-[#171827]">ID: {member.memberNumber}</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleExit}
              className="text-xs font-medium text-[#475467] hover:text-[#171827] border-[#E8EAF1] hover:bg-[#F8F9FC]"
              leftIcon={<LogOut className="w-3.5 h-3.5 text-[#EF4444]" />}
            >
              Exit Portal
            </Button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Welcome Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-[#E8EAF1] p-6 sm:p-8 shadow-xs">
          <div className="absolute top-0 right-0 w-80 h-80 bg-[#7C3AED]/5 blur-[90px] rounded-full pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/20 mb-2">
                <Sparkles className="w-3 h-3 text-[#7C3AED]" />
                <span>Verified Member View</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#171827] tracking-tight">
                Welcome back, {member.fullName}!
              </h1>
              <p className="text-xs sm:text-sm text-[#667085] mt-1">
                Here is your active membership status, attendance overview, and payment history at{' '}
                <strong className="text-[#171827]">{gym.name}</strong>.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto">
              <Badge variant={getStatusBadgeVariant(member.status)} size="md" className="uppercase font-bold tracking-wider px-3 py-1">
                {member.status}
              </Badge>
              <div className="px-3 py-1 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1] text-xs font-mono text-[#7C3AED] font-semibold">
                Member #{member.memberNumber}
              </div>
            </div>
          </div>
        </div>

        {/* KPI Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Stat 1: Plan & Expiry */}
          <Card className="bg-white border border-[#E8EAF1] p-5 shadow-xs hover:border-[#7C3AED]/40 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#667085] uppercase tracking-wider font-mono">Active Plan</span>
              <div className="p-2 rounded-xl bg-[#F3EEFF] border border-[#7C3AED]/20">
                <Dumbbell className="w-4 h-4 text-[#7C3AED]" />
              </div>
            </div>
            <div className="text-xl font-bold text-[#171827] truncate">{membership.planName}</div>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-[#667085]">
                Expires: <strong className="text-[#171827] font-mono">{membership.planExpiryDate ? formatDate(membership.planExpiryDate) : 'Ongoing'}</strong>
              </span>
              <span className={`font-semibold font-mono ${membership.daysRemaining <= 7 ? 'text-[#B54708]' : 'text-[#027A48]'}`}>
                {membership.daysRemaining} days left
              </span>
            </div>
          </Card>

          {/* Stat 2: Attendance */}
          <Card className="bg-white border border-[#E8EAF1] p-5 shadow-xs hover:border-[#7C3AED]/40 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#667085] uppercase tracking-wider font-mono">Total Check-Ins</span>
              <div className="p-2 rounded-xl bg-[#ECFDF5] border border-[#D1FADF]">
                <Activity className="w-4 h-4 text-[#027A48]" />
              </div>
            </div>
            <div className="text-xl font-bold text-[#171827] font-mono">{attendance.totalVisits} Workouts</div>
            <div className="mt-2 text-xs text-[#667085]">
              Last Check-In:{' '}
              <strong className="text-[#171827] font-mono">
                {attendance.lastCheckIn ? formatDate(attendance.lastCheckIn.split('T')[0]) : 'No visits yet'}
              </strong>
            </div>
          </Card>

          {/* Stat 3: Last Payment */}
          <Card className="bg-white border border-[#E8EAF1] p-5 shadow-xs hover:border-[#7C3AED]/40 transition-all sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#667085] uppercase tracking-wider font-mono">Last Payment</span>
              <div className="p-2 rounded-xl bg-[#EFF6FF] border border-[#B2DDFF]">
                <CreditCard className="w-4 h-4 text-[#175CD3]" />
              </div>
            </div>
            <div className="text-xl font-bold text-[#171827] font-mono">
              {payments.lastPaymentAmount !== null ? formatCurrency(payments.lastPaymentAmount) : 'No Payments'}
            </div>
            <div className="mt-2 text-xs text-[#667085]">
              Date:{' '}
              <strong className="text-[#171827] font-mono">
                {payments.lastPaymentDate ? formatDate(payments.lastPaymentDate) : 'N/A'}
              </strong>
            </div>
          </Card>
        </div>

        {/* Two-Column Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Section: Attendance Activity */}
          <div className="bg-white rounded-2xl border border-[#E8EAF1] p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-[#E8EAF1]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#ECFDF5] border border-[#D1FADF]">
                  <Clock className="w-4 h-4 text-[#027A48]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#171827]">Recent Attendance Logs</h2>
                  <p className="text-xs text-[#667085]">Your recent check-in timestamps at the gym</p>
                </div>
              </div>
              <span className="text-xs font-mono font-semibold text-[#667085]">
                {attendance.recentLogs.length} Records
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {attendance.recentLogs.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="w-8 h-8 text-[#98A2B3] mx-auto mb-2" />
                  <p className="text-xs text-[#667085]">No attendance check-ins recorded yet.</p>
                </div>
              ) : (
                attendance.recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] hover:border-[#7C3AED]/40 hover:bg-white transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-[#10B981]" />
                      <div>
                        <div className="text-xs font-semibold text-[#171827] font-mono">
                          {formatDate(log.date)}
                        </div>
                        <div className="text-[11px] text-[#667085]">Workout Session</div>
                      </div>
                    </div>
                    <div className="text-xs font-mono text-[#7C3AED] font-semibold">
                      {log.checkInTime.includes('T') ? formatTime(log.checkInTime) : 'Checked In'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Section: Payment Receipts */}
          <div className="bg-white rounded-2xl border border-[#E8EAF1] p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-[#E8EAF1]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#F3EEFF] border border-[#7C3AED]/20">
                  <Receipt className="w-4 h-4 text-[#7C3AED]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#171827]">Payment Receipts</h2>
                  <p className="text-xs text-[#667085]">Verified membership payments on file</p>
                </div>
              </div>
              <span className="text-xs font-mono font-semibold text-[#667085]">
                {payments.recentReceipts.length} Receipts
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {payments.recentReceipts.length === 0 ? (
                <div className="text-center py-8">
                  <Receipt className="w-8 h-8 text-[#98A2B3] mx-auto mb-2" />
                  <p className="text-xs text-[#667085]">No payment receipts on record.</p>
                </div>
              ) : (
                payments.recentReceipts.map((rcpt) => (
                  <div
                    key={rcpt.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] hover:border-[#7C3AED]/40 hover:bg-white transition-all"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#171827] font-mono">
                        {rcpt.receiptNumber}
                      </div>
                      <div className="text-[11px] text-[#667085] flex items-center gap-2 mt-0.5">
                        <span>{formatDate(rcpt.date)}</span>
                        <span>•</span>
                        <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-white text-[#475467] border border-[#E8EAF1]">
                          {rcpt.paymentMethod}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-[#027A48] font-mono">
                        {formatCurrency(rcpt.amount)}
                      </div>
                      <div className="text-[10px] text-[#667085]">Paid</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Membership Details & Facility Card */}
        <div className="bg-white rounded-2xl border border-[#E8EAF1] p-6 shadow-xs">
          <h2 className="text-sm font-bold text-[#171827] uppercase tracking-wider font-mono mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#7C3AED]" />
            <span>Facility & Membership Info</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <span className="text-[11px] text-[#667085] font-mono block mb-1">Gym Facility</span>
              <span className="text-xs font-bold text-[#171827]">{gym.name}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <span className="text-[11px] text-[#667085] font-mono block mb-1">Joining Date</span>
              <span className="text-xs font-bold text-[#171827] font-mono">
                {member.joinDate ? formatDate(member.joinDate) : 'On record'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <span className="text-[11px] text-[#667085] font-mono block mb-1">Facility Location</span>
              <span className="text-xs font-bold text-[#171827] truncate block">
                {gym.address || gym.city || 'Gym Center'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <span className="text-[11px] text-[#667085] font-mono block mb-1">Gym Desk Phone</span>
              <span className="text-xs font-bold text-[#171827] font-mono">{gym.phone || 'Contact Reception'}</span>
            </div>
          </div>
        </div>

        {/* Privacy & Public-Access Disclosure Footer */}
        <div className="p-4 rounded-2xl bg-[#F8F9FC] border border-[#E8EAF1] flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#7C3AED] shrink-0 mt-0.5" />
          <div className="text-xs text-[#667085] leading-relaxed">
            <p>
              <strong className="text-[#171827] font-semibold">Privacy & Security Notice:</strong> Member ID-only access provides a convenient, read-only view of your membership and attendance. Personal details such as phone numbers, emails, and home addresses are hidden for your privacy.
            </p>
            <p className="mt-1 text-[11px] text-[#98A2B3]">
              To renew your membership, make an advance payment, or update your personal contact details, please visit your gym reception desk.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
