import React, { useState, useEffect } from 'react';
import { Receipt, Plus, Search, Printer, CreditCard, Filter, MessageSquare, DollarSign, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { paymentService } from '../../services/paymentService';
import { memberService } from '../../services/memberService';
import { membershipService } from '../../services/membershipService';
import { notificationService } from '../../services/notificationService';
import { NOTIFICATION_EVENT } from '../../services/appNotificationService';
import { Payment } from '../../types/finance';
import { Member } from '../../types/member';
import { MemberMembership } from '../../types/membership';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ReceiptModal } from './ReceiptModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, normalizeWhatsAppPhone } from '../../utils/formatters';
import { clsx } from 'clsx';

export const PaymentsList: React.FC = () => {
  const { currentGym, userProfile } = useAuth();
  const { success, error } = useToast();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [memberships, setMemberships] = useState<MemberMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');

  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const gymId = userProfile?.gymId || currentGym?.id || 'young-fitness';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pList, mList, mbrList] = await Promise.all([
        paymentService.getPayments(gymId),
        memberService.getMembers(gymId),
        membershipService.getMemberships(gymId),
      ]);
      setPayments(pList);
      setMembers(mList);
      setMemberships(mbrList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Listen to data mutations so payments, check-ins, and collections refresh dynamically
    const handleDataChanged = () => {
      fetchData();
    };
    window.addEventListener(NOTIFICATION_EVENT, handleDataChanged);
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, handleDataChanged);
    };
  }, [gymId]);

  const handleRecordPayment = async (data: any) => {
    try {
      const savedPay = await paymentService.recordPayment(gymId, {
        ...data,
        recordedBy: userProfile?.displayName || 'Reception',
        status: 'paid',
      });
      success('Payment Recorded', `Payment of ${formatCurrency(data.amount)} recorded successfully.`);

      // Automatically trigger WhatsApp receipt if enabled
      notificationService.triggerInvoiceReceipt({
        gymId,
        memberId: data.memberId,
        receiptNumber: savedPay.receiptNumber,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        planName: data.planName,
      });

      fetchData();
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[PaymentService Error] Failed to record payment for gym "${gymId}": [${errCode}] ${errMsg}`);
      error('Failed', `Could not record payment: ${errMsg}`);
      throw err;
    }
  };

  const handleSendWhatsAppReceipt = async (p: Payment) => {
    // 1. Locate member profile for phone number and opt-out checks
    const member = members.find((m) => m.id === p.memberId || m.memberNumber === p.memberNumber);
    if (!member) {
      error('Member Not Found', `Could not find member profile for "${p.memberName}".`);
      return;
    }

    if (member.whatsappOptOut) {
      error('Member Opted Out', `${member.fullName} has opted out of WhatsApp notifications.`);
      return;
    }

    const normalizedPhone = normalizeWhatsAppPhone(member.phone);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      error('Missing Phone Number', `${member.fullName} has no valid 10-digit mobile number on record.`);
      return;
    }

    // 2. Check if automated Cloud API is configured and attempt automated delivery
    try {
      const config = await notificationService.getConfig(gymId);
      const isCloudConfigured = config.provider === 'meta_cloud_api' && config.isVerified;

      if (isCloudConfigured) {
        const res = await notificationService.sendSingleReminder({
          gymId,
          memberId: p.memberId,
          type: 'invoice_receipt',
          receiptNumber: p.receiptNumber,
          paidAmountNumber: p.amount,
          paymentMethod: p.paymentMethod,
          planName: p.planName,
        });

        if (res.success && res.status !== 'unconfigured') {
          success('Receipt Delivered', `Payment receipt delivered to ${member.fullName} via WhatsApp Cloud API.`);
          return;
        }
      }
    } catch {
      // Ignore automated check error and proceed to direct WhatsApp draft
    }

    // 3. Direct WhatsApp Draft via wa.me:
    const draftRes = notificationService.openReceiptWhatsAppDraft({
      gymName: currentGym?.name || 'GymStack Facility',
      gymPhone: currentGym?.phone || '',
      payment: p,
      memberPhone: member.phone,
      receiptUrl: `${window.location.origin}/payments`,
    });

    if (draftRes.success) {
      if (gymId) {
        notificationService.recordDraftOpened(gymId, {
          memberId: member.id,
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          recipientPhone: member.phone,
          type: 'invoice_receipt',
          messageBody: draftRes.messageBody || '',
          receiptNumber: p.receiptNumber,
          paidAmount: p.amount,
          planName: p.planName,
        }).catch(() => {});
      }
      success('WhatsApp Draft Opened', `Prepared receipt draft for ${member.fullName} in WhatsApp. Review and tap Send.`);
    } else {
      error('Cannot Open WhatsApp', draftRes.error || 'Failed to prepare WhatsApp message.');
    }
  };

  const totalCollected = payments.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);
  const thisMonthCollected = payments
    .filter((p) => {
      if (p.status !== 'paid') return false;
      const payDate = new Date(p.date);
      const now = new Date();
      return payDate.getMonth() === now.getMonth() && payDate.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + p.amount, 0);

  // Compute pending dues from unpaid/partial memberships and pending transactions
  const pendingMembershipDues = memberships
    .filter((m) => m.paymentStatus !== 'paid' && m.status !== 'cancelled')
    .reduce((sum, m) => sum + Math.max(0, m.price - (m.paidAmount || 0)), 0);

  const pendingPaymentDues = payments
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPendingDues = pendingMembershipDues + pendingPaymentDues;
  const pendingCount =
    memberships.filter((m) => m.paymentStatus !== 'paid' && m.status !== 'cancelled').length +
    payments.filter((p) => p.status === 'pending').length;

  const filteredPayments = payments.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (methodFilter !== 'all' && p.paymentMethod !== methodFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchReceipt = p.receiptNumber.toLowerCase().includes(q);
      const matchName = p.memberName.toLowerCase().includes(q);
      const matchNumber = p.memberNumber.toLowerCase().includes(q);
      if (!matchReceipt && !matchName && !matchNumber) return false;
    }
    return true;
  });

  const paymentMethods = [...new Set(payments.map(p => p.paymentMethod))];

  const columns: Column<Payment>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt #',
      render: (p) => (
        <span className="font-mono text-xs font-bold text-[var(--brand-primary)]">{p.receiptNumber}</span>
      ),
    },
    {
      key: 'memberName',
      header: 'Member',
      render: (p) => (
        <div>
          <p className="font-semibold text-[var(--text-primary)] leading-tight">{p.memberName}</p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">{p.memberNumber}</p>
        </div>
      ),
      minWidth: '200px',
    },
    {
      key: 'amount',
      header: 'Amount Paid',
      render: (p) => (
        <span className="font-bold text-[var(--text-primary)] text-xs">{formatCurrency(p.amount)}</span>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Payment Mode',
      render: (p) => (
        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
          {p.paymentMethod}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (p) => <span className="text-xs text-[var(--text-muted)]">{formatDate(p.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <Badge variant={p.status}>{p.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => handleSendWhatsAppReceipt(p)}
            title="Send WhatsApp payment receipt"
            className="p-1.5 text-xs font-semibold text-[var(--success-main)] hover:text-[var(--success-main)] hover:bg-[var(--success-bg)] rounded-lg transition-colors inline-flex items-center gap-1"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
          <button
            onClick={() => {
              setSelectedPayment(p);
              setIsReceiptOpen(true);
            }}
            title="View printable invoice receipt"
            className="p-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:bg-[var(--brand-subtle)] rounded-lg transition-colors inline-flex items-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Receipt</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Payments & Invoices</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Total verified collections: <strong className="text-[var(--brand-primary)]">{formatCurrency(totalCollected)}</strong> across {payments.length} transactions
          </p>
        </div>
        <Button
          onClick={() => setIsRecordOpen(true)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Record Payment
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">This Month</p>
              <p className="text-2xl font-extrabold text-[var(--success-main)] mt-1">{formatCurrency(thisMonthCollected)}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-[var(--success-main)]/30" />
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total Collected</p>
              <p className="text-2xl font-extrabold text-[var(--brand-primary)] mt-1">{formatCurrency(totalCollected)}</p>
            </div>
            <DollarSign className="w-8 h-8 text-[var(--brand-primary)]/30" />
          </div>
        </Card>

        <Card className="p-4" variant="default">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Pending Dues</p>
              <p className="text-2xl font-extrabold text-[var(--warning-main)] mt-1">{formatCurrency(totalPendingDues)}</p>
              {pendingCount > 0 ? (
                <p className="text-[10px] text-[var(--warning-main)] mt-0.5 font-medium">
                  {pendingCount} unpaid {pendingCount === 1 ? 'subscription' : 'subscriptions'}
                </p>
              ) : (
                <p className="text-[10px] text-[var(--success-main)] mt-0.5 font-medium">
                  All accounts settled
                </p>
              )}
            </div>
            <AlertTriangle className="w-8 h-8 text-[var(--warning-main)]/30" />
          </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-primary)] shadow-sm">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search by receipt # or member..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border bg-[var(--bg-elevated)] focus:bg-[var(--bg-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)] transition-all"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]"
          >
            <option value="all">All Methods</option>
            {paymentMethods.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      <Table
        data={filteredPayments}
        columns={columns}
        keyExtractor={(p) => p.id}
        isLoading={loading}
        searchable={false}
        emptyTitle="No payment transactions"
        emptyDescription="Collected dues and membership fees will be cataloged here."
        emptyActionLabel="Record First Payment"
        onEmptyAction={() => setIsRecordOpen(true)}
        stickyHeader
        hoverable
      />

      <RecordPaymentModal
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
        onSave={handleRecordPayment}
        members={members}
      />

      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        payment={selectedPayment}
        gym={currentGym}
        member={members.find(
          (m) => m.id === selectedPayment?.memberId || m.memberNumber === selectedPayment?.memberNumber
        )}
      />
    </div>
  );
};