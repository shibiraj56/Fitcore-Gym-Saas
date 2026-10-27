import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  Bell,
  Send,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Filter,
  DollarSign,
  UserCheck,
  Eye,
  Sliders,
  ShieldCheck,
  Phone,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { notificationService } from '../../services/notificationService';
import {
  WhatsAppNotificationConfig,
  WhatsAppNotificationRecord,
  PendingPaymentSummary,
  UpcomingRenewalSummary,
  WhatsAppNotificationType,
} from '../../types/notification';
import { formatRenewalMessage, formatPaymentMessage } from '../../../server/whatsapp/reminderEngine';
import { StatCard } from '../../components/common/StatCard';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';

import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
  openWhatsAppDraft,
} from '../../utils/whatsappDraft';
import { WhatsAppDraftModal } from '../../components/common/WhatsAppDraftModal';
import { memberService } from '../../services/memberService';
import { Member } from '../../types/member';

type ActiveTab = 'renewals' | 'payments' | 'history' | 'queue';

export const NotificationDashboard: React.FC = () => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  // Strict tenant resolution: never fall back to hardcoded default gym in live mode
  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';
  const gymName = currentGym?.name || 'GymStack Facility';
  const gymPhone = currentGym?.phone || '+91 98765 43210';

  const [activeTab, setActiveTab] = useState<ActiveTab>('renewals');
  const [config, setConfig] = useState<WhatsAppNotificationConfig | null>(null);
  const [renewals, setRenewals] = useState<UpcomingRenewalSummary[]>([]);
  const [pendingPayments, setPendingPayments] = useState<PendingPaymentSummary[]>([]);
  const [notifications, setNotifications] = useState<WhatsAppNotificationRecord[]>([]);
  const [allMembers, setAllMembers] = useState<Member[]>([]);
  const [composeMember, setComposeMember] = useState<Member | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processingBatch, setProcessingBatch] = useState(false);

  // Search & Filters for History
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Preview & Send Modal state
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<{
    memberId: string;
    memberName: string;
    memberNumber: string;
    phone: string;
    type: WhatsAppNotificationType;
    membershipId?: string;
    planName?: string;
    expiryDate?: string;
    totalAmount?: number;
    paidAmount?: number;
    pendingAmount?: number;
    dueDate?: string;
    messageBody: string;
    isOptedOut?: boolean;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WhatsAppNotificationRecord | null>(null);
  const [messageDetailOpen, setMessageDetailOpen] = useState(false);

  const handleRetryNotification = async (notifId: string) => {
    setRetryingId(notifId);
    try {
      const res = await notificationService.retryNotification(gymId, notifId);
      if (res.success) {
        success('Retry Succeeded', 'WhatsApp message has been re-dispatched and delivered.');
      } else if (res.status === 'skipped') {
        info('Notice', res.skippedReason || 'Message was skipped.');
      } else {
        error('Retry Failed', res.error || 'Retry attempt failed.');
      }
      await loadData();
    } catch (err: any) {
      error('Retry Error', err.message || 'Could not retry notification.');
    } finally {
      setRetryingId(null);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [cfg, renewList, pendList, notifList, memList] = await Promise.all([
        notificationService.getConfig(gymId),
        notificationService.getUpcomingRenewals(gymId),
        notificationService.getPendingPayments(gymId),
        notificationService.getNotifications(gymId),
        memberService.getMembers(gymId),
      ]);
      setConfig(cfg);
      setRenewals(renewList);
      setPendingPayments(pendList);
      setNotifications(notifList);
      setAllMembers(memList);
    } catch (err: any) {
      console.error('Failed to load notification dashboard data:', err);
      error('Load Error', 'Could not retrieve notification records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [gymId]);

  // Handle Triggering Daily Automated Batch Reminders
  const handleRunBatchReminders = async () => {
    setProcessingBatch(true);
    try {
      const result = await notificationService.processDailyReminders(gymId);
      if (result.status === 'skipped') {
        info('Notice', result.reason || 'Reminders job skipped.');
      } else {
        success(
          'Reminders Processed',
          `Dispatched ${result.totalSent || 0} automated reminders successfully.`
        );
      }
      await loadData();
    } catch (err: any) {
      error('Processing Failed', err.message || 'Failed to process reminders.');
    } finally {
      setProcessingBatch(false);
    }
  };

  // Open Preview Modal for Renewal Reminder
  const handleOpenRenewalPreview = (r: UpcomingRenewalSummary) => {
    const messageBody = formatRenewalMessage({
      memberName: r.memberName,
      gymName,
      expiryDate: r.expiryDate,
      planName: r.planName,
      gymPhone,
    });

    setPreviewData({
      memberId: r.memberId,
      memberName: r.memberName,
      memberNumber: r.memberNumber,
      phone: r.phone,
      type: 'renewal_reminder',
      membershipId: r.membershipId,
      planName: r.planName,
      expiryDate: r.expiryDate,
      messageBody,
      isOptedOut: r.whatsappOptOut,
    });
    setPreviewModalOpen(true);
  };

  // Open Preview Modal for Payment Reminder
  const handleOpenPaymentPreview = (p: PendingPaymentSummary) => {
    const messageBody = formatPaymentMessage({
      memberName: p.memberName,
      gymName,
      totalAmount: p.totalAmount,
      paidAmount: p.paidAmount,
      pendingAmount: p.pendingAmount,
      dueDate: p.dueDate,
    });

    setPreviewData({
      memberId: p.memberId,
      memberName: p.memberName,
      memberNumber: p.memberNumber,
      phone: p.phone,
      type: 'payment_reminder',
      membershipId: p.membershipId,
      planName: p.planName,
      totalAmount: p.totalAmount,
      paidAmount: p.paidAmount,
      pendingAmount: p.pendingAmount,
      dueDate: p.dueDate,
      messageBody,
      isOptedOut: p.whatsappOptOut,
    });
    setPreviewModalOpen(true);
  };

  // Direct WhatsApp Draft Handler (wa.me)
  const handleOpenWhatsAppDraft = async () => {
    if (!previewData) return;

    if (previewData.isOptedOut) {
      error('Blocked', 'This member has opted out of WhatsApp reminders.');
      return;
    }

    if (!isValidWhatsAppPhone(previewData.phone)) {
      error('Invalid Mobile', 'Member has no valid 10-digit mobile number on record.');
      return;
    }

    const res = openWhatsAppDraft(previewData.phone, previewData.messageBody);
    if (!res.success) {
      error('Failed to Open', res.error || 'Could not prepare WhatsApp draft.');
      return;
    }

    // Record local draft audit event
    if (gymId) {
      try {
        await notificationService.recordDraftOpened(gymId, {
          memberId: previewData.memberId,
          memberName: previewData.memberName,
          memberNumber: previewData.memberNumber,
          recipientPhone: previewData.phone,
          type: previewData.type,
          messageBody: previewData.messageBody,
          planName: previewData.planName,
          expiryDate: previewData.expiryDate,
          totalAmount: previewData.totalAmount,
          paidAmount: previewData.paidAmount,
          pendingAmount: previewData.pendingAmount,
          dueDate: previewData.dueDate,
        });
      } catch (err) {
        console.warn('Draft record deferred:', err);
      }
    }

    success(
      'WhatsApp Draft Opened',
      `Prepared message for ${previewData.memberName} in WhatsApp. Review and tap Send.`
    );

    setPreviewModalOpen(false);
    await loadData();
  };

  // Execute Dispatch via Meta Cloud API if configured
  const handleConfirmSend = async () => {
    if (!previewData) return;

    if (previewData.isOptedOut) {
      error('Blocked', 'This member has opted out of WhatsApp reminders.');
      return;
    }

    setIsSending(true);
    try {
      const result = await notificationService.sendSingleReminder({
        gymId,
        memberId: previewData.memberId,
        type: previewData.type,
        membershipId: previewData.membershipId,
        operatorRole: userProfile?.role || 'owner',
      });

      if (result.status === 'skipped') {
        info('Notice', result.skippedReason || 'Message was skipped.');
      } else if (result.success) {
        success(
          'WhatsApp Dispatched',
          `Message delivered to ${previewData.memberName} (${previewData.phone}).`
        );
      } else {
        error('Dispatch Failed', result.error || 'Could not send WhatsApp message.');
      }

      setPreviewModalOpen(false);
      await loadData();
    } catch (err: any) {
      error('Error', err.message || 'Failed to dispatch notification.');
    } finally {
      setIsSending(false);
    }
  };

  // Filter audit history
  const filteredNotifications = notifications.filter((n) => {
    if (statusFilter !== 'all' && n.status !== statusFilter) return false;
    if (typeFilter !== 'all' && n.type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = n.memberName?.toLowerCase().includes(q);
      const matchNumber = n.memberNumber?.toLowerCase().includes(q);
      const matchPhone = n.recipientPhone?.includes(q);
      if (!matchName && !matchNumber && !matchPhone) return false;
    }
    return true;
  });

  // Calculate high-level KPIs
  const totalSent = notifications.filter((n) => n.status === 'sent' || n.status === 'delivered').length;
  const totalFailed = notifications.filter((n) => n.status === 'failed').length;
  const totalPendingDues = pendingPayments.reduce((sum, p) => sum + p.pendingAmount, 0);
  const expiringCount = renewals.filter((r) => r.status === 'expiring' || r.status === 'expired').length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              WhatsApp Notifications
            </h1>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                config?.isEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              {config?.isEnabled ? 'Automations Active' : 'Test Sandbox Mode'}
            </span>
          </div>
          <p className="text-xs text-navy-400 mt-1">
            Automated membership renewals, pending balance reminders & verified WhatsApp audit logs
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {allMembers.length > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setComposeMember(allMembers[0]);
                setIsComposeOpen(true);
              }}
              leftIcon={<MessageSquare className="w-4 h-4 text-emerald-400" />}
            >
              Compose Draft
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleRunBatchReminders}
            isLoading={processingBatch}
            leftIcon={<RefreshCw className="w-4 h-4 text-brand-400" />}
          >
            Run Reminder Check
          </Button>

          <Button
            size="sm"
            onClick={() => navigate('/settings')}
            leftIcon={<Sliders className="w-4 h-4" />}
          >
            WhatsApp Settings
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Expiring & Expired Passes"
          value={expiringCount}
          icon={<Clock className="w-5 h-5 text-amber-400" />}
          comparison="requires renewal alert"
          trend={expiringCount > 0 ? 'down' : 'up'}
          trendValue={`${renewals.filter((r) => r.isExpired).length} Expired`}
        />

        <StatCard
          title="Members with Pending Dues"
          value={pendingPayments.length}
          icon={<DollarSign className="w-5 h-5 text-rose-400" />}
          comparison={`Total Dues: ${formatCurrency(totalPendingDues)}`}
        />

        <StatCard
          title="WhatsApp Alerts Sent"
          value={totalSent}
          icon={<Send className="w-5 h-5 text-brand-400" />}
          comparison={`${notifications.length} total logged`}
          badge={config?.provider === 'meta_cloud_api' ? 'Meta Cloud API' : 'Mock Provider'}
        />

        <StatCard
          title="Delivery Success Rate"
          value={
            totalSent + totalFailed > 0
              ? `${Math.round((totalSent / (totalSent + totalFailed)) * 100)}%`
              : '100%'
          }
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
          comparison={`${totalFailed} failed attempts`}
        />
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-surface-border">
        <nav className="flex space-x-6">
          <button
            onClick={() => setActiveTab('renewals')}
            className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 ${
              activeTab === 'renewals'
                ? 'text-brand-400 border-b-2 border-brand-500 shadow-violet-subtle'
                : 'text-navy-400 hover:text-white'
            }`}
          >
            <span>Upcoming Renewals</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {renewals.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 ${
              activeTab === 'payments'
                ? 'text-brand-400 border-b-2 border-brand-500 shadow-violet-subtle'
                : 'text-navy-400 hover:text-white'
            }`}
          >
            <span>Pending Balance Dues</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30">
              {pendingPayments.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('queue')}
            className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 ${
              activeTab === 'queue'
                ? 'text-brand-400 border-b-2 border-brand-500 shadow-violet-subtle'
                : 'text-navy-400 hover:text-white'
            }`}
          >
            <span>Automation Schedule</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-2 ${
              activeTab === 'history'
                ? 'text-brand-400 border-b-2 border-brand-500 shadow-violet-subtle'
                : 'text-navy-400 hover:text-white'
            }`}
          >
            <span>Notification Audit Log</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-brand-500/20 text-brand-300 border border-brand-500/30">
              {notifications.length}
            </span>
          </button>
        </nav>
      </div>

      {/* 1. UPCOMING RENEWALS TAB */}
      {activeTab === 'renewals' && (
        <Card
          title="Membership Renewal Alerts"
          subtitle="Members approaching expiry or expired. Reminders automatically trigger at 7d, 3d, 1d, and on expiry."
        >
          {renewals.length === 0 ? (
            <div className="text-center py-8 text-navy-500 text-xs">
              No active or expiring memberships found for {gymName}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-surface-border text-navy-500 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Member</th>
                    <th className="py-2.5 px-3">Plan Package</th>
                    <th className="py-2.5 px-3">Expiry Date</th>
                    <th className="py-2.5 px-3">Timeline Status</th>
                    <th className="py-2.5 px-3">WhatsApp Opt-In</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {renewals.map((r) => (
                    <tr key={r.membershipId} className="hover:bg-surface-hover/60 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-white">{r.memberName}</div>
                        <div className="text-[11px] text-navy-400 font-mono">
                          {r.memberNumber} • {r.phone}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-medium text-navy-200">{r.planName}</td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-white">{formatDate(r.expiryDate)}</div>
                      </td>
                      <td className="py-3 px-3">
                        {r.isExpired ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            Expired {Math.abs(r.daysUntilExpiry)}d ago
                          </span>
                        ) : r.daysUntilExpiry === 0 ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/30 text-amber-200 border border-amber-500/40">
                            Expires Today
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Expires in {r.daysUntilExpiry} days
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {r.whatsappOptOut ? (
                          <span className="text-[11px] font-semibold text-rose-400 flex items-center gap-1">
                            <X className="w-3.5 h-3.5" /> Opted Out
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Subscribed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenRenewalPreview(r)}
                          leftIcon={<MessageSquare className="w-3.5 h-3.5 text-brand-400" />}
                        >
                          Preview & Send
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* 2. PENDING PAYMENTS TAB */}
      {activeTab === 'payments' && (
        <Card
          title="Pending Payment Reminders"
          subtitle="Calculated from verified payment records. Members with settled balances are automatically excluded."
        >
          {pendingPayments.length === 0 ? (
            <div className="text-center py-8 text-navy-500 text-xs">
              All member invoices in {gymName} are fully settled! Zero pending dues.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-surface-border text-navy-500 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Member</th>
                    <th className="py-2.5 px-3">Plan / Invoice</th>
                    <th className="py-2.5 px-3">Total Amount</th>
                    <th className="py-2.5 px-3">Paid Amount</th>
                    <th className="py-2.5 px-3">Pending Balance</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {pendingPayments.map((p) => (
                    <tr key={p.membershipId} className="hover:bg-surface-hover/60 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-navy-900">{p.memberName}</div>
                        <div className="text-[11px] text-navy-500 font-mono">
                          {p.memberNumber} • {p.phone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-navy-800">{p.planName}</span>
                        <div className="text-[10px] text-navy-400 capitalize">
                          Status: {p.paymentStatus}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-navy-800">
                        {formatCurrency(p.totalAmount)}
                      </td>
                      <td className="py-3 px-3 font-mono text-emerald-600 font-semibold">
                        {formatCurrency(p.paidAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-rose-600 text-sm">
                          {formatCurrency(p.pendingAmount)}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-navy-900">{p.dueDate || 'Upon Receipt'}</div>
                        {p.isOverdue && (
                          <span className="text-[10px] font-bold text-rose-600">
                            Overdue by {p.daysOverdue} days
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenPaymentPreview(p)}
                          leftIcon={<MessageSquare className="w-3.5 h-3.5 text-brand-600" />}
                        >
                          Preview & Send
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* 3. AUTOMATION SCHEDULE QUEUE TAB */}
      {activeTab === 'queue' && (
        <div className="space-y-6">
          <Card
            title="Automated Reminder Schedule & Policies"
            subtitle="Configured trigger windows for daily automated dispatch runs"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Renewal Schedule */}
              <div className="p-4 rounded-xl bg-surface-bg border border-surface-border space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                    Membership Renewal Cadence
                  </h4>
                </div>
                <div className="space-y-2 text-xs text-navy-300">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>7 Days Before Expiry</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>3 Days Before Expiry</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>1 Day Before Expiry</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>On Expiry Date</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>Overdue Follow-up</span>
                    <span className="font-semibold text-emerald-400">+3d, +7d After Expiry</span>
                  </div>
                </div>
              </div>

              {/* Payment Schedule */}
              <div className="p-4 rounded-xl bg-surface-bg border border-surface-border space-y-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                    Pending Payment Cadence
                  </h4>
                </div>
                <div className="space-y-2 text-xs text-navy-300">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>3 Days Before Due Date</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>1 Day Before Due Date</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>On Payment Due Date</span>
                    <span className="font-semibold text-emerald-400">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-surface-elevated border border-surface-border">
                    <span>Overdue Payment Reminder</span>
                    <span className="font-semibold text-emerald-400">+3d, +7d Overdue</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quiet Hours & Safeguards Info */}
            <div className="mt-6 p-4 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-brand-300 font-bold">
                <ShieldCheck className="w-4 h-4 text-brand-400" />
                <span>Quiet Hours & Safety Guardrails Active</span>
              </div>
              <p className="text-navy-300 leading-relaxed">
                Quiet hours are in effect from <strong>21:00 to 08:00 ({config?.timezone || 'Asia/Kolkata'})</strong>.
                Automated reminders never execute during quiet hours to protect member experience.
                All messages enforce idempotency to prevent duplicate reminders within the same schedule window.
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* 4. NOTIFICATION AUDIT LOG TAB */}
      {activeTab === 'history' && (
        <Card
          title="Notification Audit Trail"
          subtitle="Real-time log of sent, delivered, failed, and skipped WhatsApp messages with provider message IDs"
        >
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-navy-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by member, number, or phone..."
                className="w-full pl-9 pr-3.5 py-1.5 rounded-lg border border-surface-border bg-surface-elevated text-xs text-navy-50 placeholder:text-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-surface-border bg-surface-elevated text-xs text-navy-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="all">All Statuses</option>
                <option value="draft_opened">Drafts Opened</option>
                <option value="delivered">Delivered</option>
                <option value="sent">Sent</option>
                <option value="skipped">Skipped</option>
                <option value="failed">Failed</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-surface-border bg-surface-elevated text-xs text-navy-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="all">All Types</option>
                <option value="general_message">General Notes</option>
                <option value="renewal_reminder">Renewal Alerts</option>
                <option value="payment_reminder">Payment Alerts</option>
                <option value="welcome_message">Welcome & Confirmations</option>
                <option value="invoice_receipt">Invoice Receipts</option>
                <option value="test_message">Test Messages</option>
              </select>
            </div>
          </div>

          {filteredNotifications.length === 0 ? (
            <div className="text-center py-8 text-navy-500 text-xs">
              No matching notification records found in the audit trail.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-surface-border text-navy-500 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Date / Time</th>
                    <th className="py-2.5 px-3">Recipient</th>
                    <th className="py-2.5 px-3">Alert Type</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Provider ID / Details</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {filteredNotifications.map((n) => (
                    <tr key={n.id} className="hover:bg-surface-hover/60 transition-colors">
                      <td className="py-3 px-3 font-mono text-[11px] text-navy-600">
                        {n.sentAt ? new Date(n.sentAt).toLocaleString('en-IN') : formatDate(n.createdAt)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-navy-900">{n.memberName}</div>
                        <div className="text-[11px] text-navy-500 font-mono">
                          {n.memberNumber} • {n.recipientPhone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {n.type === 'general_message' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                            General Note
                          </span>
                        ) : n.type === 'renewal_reminder' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            Renewal Alert
                          </span>
                        ) : n.type === 'payment_reminder' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            Payment Reminder
                          </span>
                        ) : n.type === 'welcome_message' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            Welcome Pass
                          </span>
                        ) : n.type === 'invoice_receipt' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Invoice Receipt
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-500/15 text-brand-300 border border-brand-500/30">
                            Test Message
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {n.status === 'delivered' ? (
                          <span className="text-emerald-400 font-bold flex items-center gap-1 text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Delivered
                          </span>
                        ) : n.status === 'sent' ? (
                          <span className="text-brand-300 font-bold flex items-center gap-1 text-[11px]">
                            <Send className="w-3.5 h-3.5 text-brand-400" /> Sent
                          </span>
                        ) : n.status === 'draft_opened' ? (
                          <span className="text-violet-300 font-bold flex items-center gap-1 text-[11px]">
                            <MessageSquare className="w-3.5 h-3.5 text-violet-400" /> Draft Opened
                          </span>
                        ) : n.status === 'skipped' ? (
                          <span className="text-navy-400 font-semibold flex items-center gap-1 text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5 text-navy-400" /> Skipped
                          </span>
                        ) : (
                          <span className="text-rose-400 font-bold flex items-center gap-1 text-[11px]">
                            <X className="w-3.5 h-3.5 text-rose-400" /> Failed
                            {n.retryCount ? ` (${n.retryCount} retries)` : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-navy-600 font-mono text-[10px] max-w-xs truncate">
                        {n.providerMessageId ? (
                          <span title={n.providerMessageId}>{n.providerMessageId}</span>
                        ) : n.skippedReason ? (
                          <span className="text-navy-500">{n.skippedReason}</span>
                        ) : n.error ? (
                          <span className="text-rose-600" title={n.error}>{n.error}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {n.status === 'failed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRetryNotification(n.id)}
                              isLoading={retryingId === n.id}
                              leftIcon={<RefreshCw className="w-3 h-3 text-rose-600" />}
                              className="text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 h-7 px-2.5 text-[11px]"
                            >
                              Retry
                            </Button>
                          )}
                          <button
                            onClick={() => {
                              setViewingRecord(n);
                              setMessageDetailOpen(true);
                            }}
                            className="p-1 rounded text-navy-500 hover:text-navy-900 hover:bg-surface-hover"
                            title="View message text and metadata"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Interactive Message Preview Modal */}
      {previewData && (
        <Modal
          isOpen={previewModalOpen}
          onClose={() => setPreviewModalOpen(false)}
          title="Preview WhatsApp Notification"
          description={`Verify details for ${previewData.memberName} before opening WhatsApp`}
          size="md"
          footer={
            <div className="flex items-center justify-between w-full">
              <Button variant="outline" size="sm" onClick={() => setPreviewModalOpen(false)}>
                Cancel
              </Button>
              <div className="flex items-center gap-2">
                {config?.provider === 'meta_cloud_api' && config?.isVerified && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleConfirmSend}
                    isLoading={isSending}
                    disabled={previewData.isOptedOut}
                    leftIcon={<Send className="w-4 h-4 text-brand-400" />}
                  >
                    Send via Cloud API
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={handleOpenWhatsAppDraft}
                  disabled={previewData.isOptedOut || !isValidWhatsAppPhone(previewData.phone)}
                  leftIcon={<MessageSquare className="w-4 h-4 text-emerald-400" />}
                >
                  Open WhatsApp
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            {previewData.isOptedOut && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>
                  Member has opted out of WhatsApp alerts. Automated and draft messages are blocked.
                </span>
              </div>
            )}

            {!isValidWhatsAppPhone(previewData.phone) && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>
                  Member has no valid 10-digit mobile number on record. Please update their profile before sending.
                </span>
              </div>
            )}

            {/* Recipient Meta */}
            <div className="grid grid-cols-2 gap-3 text-xs p-3 rounded-xl bg-surface-bg border border-surface-border">
              <div>
                <span className="text-navy-400 text-[10px] uppercase font-bold">Recipient</span>
                <p className="font-semibold text-white">{previewData.memberName}</p>
                <p className="font-mono text-navy-400">{previewData.memberNumber}</p>
              </div>
              <div>
                <span className="text-navy-400 text-[10px] uppercase font-bold">Destination</span>
                <p className="font-mono font-semibold text-white flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-brand-400" /> {previewData.phone || 'Missing'}
                </p>
                {isValidWhatsAppPhone(previewData.phone) ? (
                  <p className="text-[10px] text-emerald-400 font-bold uppercase flex items-center gap-1 mt-0.5">
                    <Check className="w-3 h-3" /> Valid (+{normalizeWhatsAppPhone(previewData.phone)})
                  </p>
                ) : (
                  <p className="text-[10px] text-rose-400 font-bold uppercase flex items-center gap-1 mt-0.5">
                    <AlertTriangle className="w-3 h-3" /> Invalid Number
                  </p>
                )}
              </div>
            </div>

            {/* Simulated WhatsApp Chat Bubble */}
            <div>
              <span className="text-navy-400 text-[10px] uppercase font-bold block mb-1.5">
                Message Preview
              </span>
              <div className="p-4 rounded-2xl bg-[#0B0A10] border border-surface-border text-xs text-navy-50 font-sans shadow-inner">
                <div className="bg-surface-elevated p-3.5 rounded-xl rounded-tl-none shadow-subtle space-y-2 whitespace-pre-wrap leading-relaxed max-w-sm border border-surface-border">
                  <p>{previewData.messageBody}</p>
                  <div className="text-[10px] text-right text-navy-400 flex items-center justify-end gap-1">
                    <span>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                    <CheckCircle2 className="w-3 h-3 text-brand-400" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Message Details / Audit Inspector Modal */}
      {viewingRecord && (
        <Modal
          isOpen={messageDetailOpen}
          onClose={() => {
            setMessageDetailOpen(false);
            setViewingRecord(null);
          }}
          title="Notification Audit Record"
          description="Verified delivery and payload audit log details"
          size="md"
          footer={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setMessageDetailOpen(false);
                setViewingRecord(null);
              }}
            >
              Close
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-surface-bg border border-surface-border grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-navy-500 uppercase font-bold">Recipient</span>
                <p className="font-semibold text-navy-900 mt-0.5">{viewingRecord.memberName}</p>
                <p className="font-mono text-[11px] text-navy-600">{viewingRecord.memberNumber} • {viewingRecord.recipientPhone}</p>
              </div>
              <div>
                <span className="text-[10px] text-navy-500 uppercase font-bold">Status</span>
                <p className="font-bold capitalize text-white mt-0.5 flex items-center gap-1">
                  {viewingRecord.status === 'delivered' ? (
                    <span className="text-emerald-400">Delivered</span>
                  ) : viewingRecord.status === 'sent' ? (
                    <span className="text-brand-300">Sent</span>
                  ) : viewingRecord.status === 'draft_opened' ? (
                    <span className="text-violet-300">Draft Opened in WhatsApp</span>
                  ) : viewingRecord.status === 'skipped' ? (
                    <span className="text-navy-400">Skipped</span>
                  ) : (
                    <span className="text-rose-400">Failed</span>
                  )}
                </p>
                <p className="text-[10px] text-navy-400 font-mono">
                  {viewingRecord.sentAt ? new Date(viewingRecord.sentAt).toLocaleString('en-IN') : formatDate(viewingRecord.createdAt)}
                </p>
              </div>
            </div>

            {viewingRecord.providerMessageId && (
              <div className="p-2.5 rounded-lg bg-surface-bg border border-surface-border text-xs">
                <span className="text-[10px] text-navy-500 uppercase font-bold block mb-0.5">Meta Provider Message ID</span>
                <p className="font-mono text-[11px] text-navy-300 break-all select-all">{viewingRecord.providerMessageId}</p>
              </div>
            )}

            {viewingRecord.error && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                <span className="text-[10px] uppercase font-bold block mb-0.5">Failure Reason</span>
                <p>{viewingRecord.error}</p>
              </div>
            )}

            <div>
              <span className="text-[10px] text-navy-500 uppercase font-bold block mb-1.5">Delivered Content</span>
              <div className="p-4 rounded-2xl bg-[#0B0A10] border border-surface-border text-xs text-navy-50 font-sans">
                <div className="bg-surface-elevated p-3.5 rounded-xl rounded-tl-none shadow-subtle space-y-2 whitespace-pre-wrap leading-relaxed max-w-sm border border-surface-border">
                  <p>{viewingRecord.messageBody}</p>
                  <div className="text-[10px] text-right text-navy-400 flex items-center justify-end gap-1">
                    <span>{viewingRecord.sentAt ? new Date(viewingRecord.sentAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'Drafted'}</span>
                    <CheckCircle2 className="w-3 h-3 text-brand-400" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Free WhatsApp Direct Draft Modal */}
      {composeMember && (
        <WhatsAppDraftModal
          isOpen={isComposeOpen}
          onClose={() => {
            setIsComposeOpen(false);
            setComposeMember(null);
          }}
          member={composeMember}
          initialType="general"
          onSuccess={loadData}
        />
      )}
    </div>
  );
};
