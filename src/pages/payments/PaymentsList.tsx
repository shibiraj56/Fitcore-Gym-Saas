import React, { useState, useEffect } from 'react';
import { Receipt, Plus, Search, Printer, CreditCard, Filter, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { paymentService } from '../../services/paymentService';
import { memberService } from '../../services/memberService';
import { notificationService } from '../../services/notificationService';
import { Payment } from '../../types/finance';
import { Member } from '../../types/member';
import { Table, Column } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ReceiptModal } from './ReceiptModal';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

export const PaymentsList: React.FC = () => {
  const { currentGym, userProfile } = useAuth();
  const { success, error } = useToast();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const gymId = userProfile?.gymId || currentGym?.id || 'young-fitness';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pList, mList] = await Promise.all([
        paymentService.getPayments(gymId),
        memberService.getMembers(gymId),
      ]);
      setPayments(pList);
      setMembers(mList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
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
    try {
      const res = await notificationService.sendSingleReminder({
        gymId,
        memberId: p.memberId,
        type: 'invoice_receipt',
        receiptNumber: p.receiptNumber,
        paidAmountNumber: p.amount,
        paymentMethod: p.paymentMethod,
        planName: p.planName,
      });

      if (res.success) {
        success('Receipt Sent', `WhatsApp payment receipt delivered to ${p.memberName}.`);
      } else if (res.status === 'skipped') {
        error('Notice', res.skippedReason || 'Member has opted out of WhatsApp alerts.');
      } else {
        error('Failed', res.error || 'Could not dispatch WhatsApp receipt.');
      }
    } catch (err: any) {
      error('Send Failed', err.message || 'Failed to dispatch WhatsApp receipt.');
    }
  };

  const totalCollected = payments.reduce((sum, p) => (p.status === 'paid' ? sum + p.amount : sum), 0);

  const columns: Column<Payment>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt #',
      render: (p) => (
        <span className="font-mono text-xs font-bold text-brand-300">{p.receiptNumber}</span>
      ),
    },
    {
      key: 'memberName',
      header: 'Member',
      render: (p) => (
        <div>
          <p className="font-semibold text-white leading-tight">{p.memberName}</p>
          <p className="text-[11px] text-navy-400 font-mono mt-0.5">{p.memberNumber}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount Paid',
      render: (p) => (
        <span className="font-bold text-white text-xs">{formatCurrency(p.amount)}</span>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Payment Mode',
      render: (p) => (
        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-surface-elevated border border-surface-border text-navy-200">
          {p.paymentMethod}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (p) => <span className="text-xs text-navy-400">{formatDate(p.date)}</span>,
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
            className="p-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 rounded-lg transition-colors inline-flex items-center gap-1"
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
            className="p-1.5 text-xs font-semibold text-brand-400 hover:text-brand-300 hover:bg-brand-500/10 rounded-lg transition-colors inline-flex items-center gap-1"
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
          <h2 className="text-xl font-bold text-white tracking-tight">Payments & Invoices</h2>
          <p className="text-xs text-navy-400 mt-0.5">
            Total verified collections: <strong className="text-brand-300">{formatCurrency(totalCollected)}</strong> across {payments.length} transactions
          </p>
        </div>
        <Button
          onClick={() => setIsRecordOpen(true)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Record Payment
        </Button>
      </div>

      <Table
        data={payments}
        columns={columns}
        keyExtractor={(p) => p.id}
        isLoading={loading}
        searchable={true}
        searchPlaceholder="Search by receipt # or member..."
        searchFilter={(p, q) =>
          p.receiptNumber.toLowerCase().includes(q) ||
          p.memberName.toLowerCase().includes(q) ||
          p.memberNumber.toLowerCase().includes(q)
        }
        emptyTitle="No payment transactions"
        emptyDescription="Collected dues and membership fees will be cataloged here."
        emptyActionLabel="Record First Payment"
        onEmptyAction={() => setIsRecordOpen(true)}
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
      />
    </div>
  );
};
