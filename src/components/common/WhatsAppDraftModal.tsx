import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Phone,
  AlertTriangle,
  Clock,
  Calendar,
  CreditCard,
  CheckCircle2,
  Send,
  User,
} from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Member } from '../../types/member';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { notificationService } from '../../services/notificationService';
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
  openWhatsAppDraft,
  formatGeneralMessage,
  formatRenewalMessage,
  formatPaymentMessage,
  formatPaymentConfirmationMessage,
} from '../../utils/whatsappDraft';
import { formatCurrency, formatDate } from '../../utils/formatters';

export type WhatsAppActionType = 'general' | 'expiry' | 'payment_due' | 'payment_confirmation';

interface WhatsAppDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member | null;
  initialType?: WhatsAppActionType;
  paymentDetails?: {
    receiptNumber?: string;
    amount?: number;
    paymentMethod?: string;
    date?: string;
    planName?: string;
    pendingAmount?: number;
  };
  pendingDueDetails?: {
    totalAmount?: number;
    paidAmount?: number;
    pendingAmount?: number;
    dueDate?: string;
  };
  onSuccess?: () => void;
}

export const WhatsAppDraftModal: React.FC<WhatsAppDraftModalProps> = ({
  isOpen,
  onClose,
  member,
  initialType = 'general',
  paymentDetails,
  pendingDueDetails,
  onSuccess,
}) => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';
  const gymName = currentGym?.name || 'GymStack Facility';
  const gymPhone = currentGym?.phone || '';

  const [actionType, setActionType] = useState<WhatsAppActionType>(initialType);
  const [customText, setCustomText] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [planName, setPlanName] = useState('');
  const [pendingAmount, setPendingAmount] = useState<number>(0);
  const [dueDate, setDueDate] = useState('');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [receiptNumber, setReceiptNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');

  useEffect(() => {
    if (member) {
      setActionType(initialType);
      setCustomText('');
      setPlanName(member.activePlanName || paymentDetails?.planName || 'Gym Membership');
      setExpiryDate(member.planExpiryDate || '');

      if (pendingDueDetails) {
        setPendingAmount(pendingDueDetails.pendingAmount || 0);
        setDueDate(pendingDueDetails.dueDate || '');
      } else {
        setPendingAmount(0);
        setDueDate('');
      }

      if (paymentDetails) {
        setPaidAmount(paymentDetails.amount || 0);
        setReceiptNumber(paymentDetails.receiptNumber || `REC-${Date.now().toString().slice(-6)}`);
        setPaymentMethod(paymentDetails.paymentMethod || 'UPI');
      }
    }
  }, [member, initialType, paymentDetails, pendingDueDetails, isOpen]);

  if (!member) return null;

  const rawPhone = member.phone || '';
  const hasValidPhone = isValidWhatsAppPhone(rawPhone);
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  const isOptedOut = Boolean(member.whatsappOptOut);

  // Compute live message body
  let messageBody = '';
  if (actionType === 'general') {
    messageBody = formatGeneralMessage({
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      gymName,
      gymPhone,
      customText,
    });
  } else if (actionType === 'expiry') {
    messageBody = formatRenewalMessage({
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      gymName,
      expiryDate: expiryDate ? formatDate(expiryDate) : 'upcoming date',
      planName,
      gymPhone,
    });
  } else if (actionType === 'payment_due') {
    messageBody = formatPaymentMessage({
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      gymName,
      pendingAmount: pendingAmount > 0 ? pendingAmount : 1000,
      dueDate: dueDate ? formatDate(dueDate) : 'at your earliest convenience',
      gymPhone,
    });
  } else if (actionType === 'payment_confirmation') {
    messageBody = formatPaymentConfirmationMessage({
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      gymName,
      gymPhone,
      receiptNumber: receiptNumber || `REC-${Date.now().toString().slice(-6)}`,
      planName,
      paidAmount: paidAmount > 0 ? paidAmount : 1000,
      paymentMethod,
      date: new Date().toISOString().split('T')[0],
      receiptUrl: typeof window !== 'undefined' ? `${window.location.origin}/payments` : '',
    });
  }

  const handleOpenWhatsApp = async () => {
    if (!hasValidPhone) {
      error('Invalid Phone', 'Please provide a valid 10-digit mobile number for this member.');
      return;
    }

    if (isOptedOut) {
      error('Member Opted Out', `${member.fullName} has opted out of WhatsApp messages.`);
      return;
    }

    const typeMapping = {
      general: 'general_message' as const,
      expiry: 'renewal_reminder' as const,
      payment_due: 'payment_reminder' as const,
      payment_confirmation: 'invoice_receipt' as const,
    };

    const res = openWhatsAppDraft(rawPhone, messageBody);
    if (!res.success) {
      error('Failed to Open', res.error || 'Could not prepare WhatsApp link.');
      return;
    }

    // Record local draft audit event
    if (gymId) {
      try {
        await notificationService.recordDraftOpened(gymId, {
          memberId: member.id,
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          recipientPhone: rawPhone,
          type: typeMapping[actionType],
          messageBody,
          planName: planName || undefined,
          expiryDate: expiryDate || undefined,
          paidAmount: actionType === 'payment_confirmation' ? paidAmount : undefined,
          pendingAmount: actionType === 'payment_due' ? pendingAmount : undefined,
          receiptNumber: actionType === 'payment_confirmation' ? receiptNumber : undefined,
        });
      } catch (err) {
        console.warn('Draft audit record skipped:', err);
      }
    }

    success(
      'WhatsApp Draft Opened',
      `Prepared message for ${member.fullName} in WhatsApp. Review and tap Send.`
    );

    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Send WhatsApp Message"
      description="Direct Click-to-Chat integration via official WhatsApp URLs. Free and zero setup."
      size="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <Button
            size="sm"
            onClick={handleOpenWhatsApp}
            disabled={!hasValidPhone || isOptedOut}
            leftIcon={<MessageSquare className="w-4 h-4 text-emerald-400" />}
          >
            Open WhatsApp
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Recipient Details & Phone Validation Alert */}
        <div className="p-3.5 rounded-xl bg-surface-elevated border border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/20 border border-brand-500/30 text-brand-300 flex items-center justify-center font-bold text-sm">
              {member.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm">{member.fullName}</span>
                <span className="text-[10px] font-mono text-navy-400">({member.memberNumber})</span>
              </div>
              <p className="text-navy-300 flex items-center gap-1.5 mt-0.5 font-mono">
                <Phone className="w-3.5 h-3.5 text-navy-400" />
                {rawPhone || 'No phone number'}
              </p>
            </div>
          </div>

          <div>
            {!hasValidPhone ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-rose-400" /> Invalid Mobile
              </span>
            ) : isOptedOut ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Opted Out
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Valid (+{normalizedPhone})
              </span>
            )}
          </div>
        </div>

        {/* Warning if phone invalid or opted out */}
        {!hasValidPhone && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>
              Member has no valid 10-digit Indian mobile number on record. Please update their profile before sending WhatsApp drafts.
            </span>
          </div>
        )}

        {isOptedOut && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              This member has opted out of WhatsApp alerts. Automated and draft messages are blocked.
            </span>
          </div>
        )}

        {/* Action Type Selector Tabs */}
        <div>
          <label className="block text-xs font-semibold text-navy-200 mb-2">
            Select Message Type
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setActionType('general')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-all ${
                actionType === 'general'
                  ? 'bg-brand-500/20 border-brand-500 text-white shadow-violet-subtle'
                  : 'bg-surface-elevated border-surface-border text-navy-400 hover:text-white hover:border-[#3d374d]'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-brand-400" />
              <span>General Note</span>
            </button>

            <button
              type="button"
              onClick={() => setActionType('expiry')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-all ${
                actionType === 'expiry'
                  ? 'bg-brand-500/20 border-brand-500 text-white shadow-violet-subtle'
                  : 'bg-surface-elevated border-surface-border text-navy-400 hover:text-white hover:border-[#3d374d]'
              }`}
            >
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Expiry Alert</span>
            </button>

            <button
              type="button"
              onClick={() => setActionType('payment_due')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-all ${
                actionType === 'payment_due'
                  ? 'bg-brand-500/20 border-brand-500 text-white shadow-violet-subtle'
                  : 'bg-surface-elevated border-surface-border text-navy-400 hover:text-white hover:border-[#3d374d]'
              }`}
            >
              <CreditCard className="w-4 h-4 text-rose-400" />
              <span>Payment Due</span>
            </button>

            <button
              type="button"
              onClick={() => setActionType('payment_confirmation')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-all ${
                actionType === 'payment_confirmation'
                  ? 'bg-brand-500/20 border-brand-500 text-white shadow-violet-subtle'
                  : 'bg-surface-elevated border-surface-border text-navy-400 hover:text-white hover:border-[#3d374d]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Confirmation</span>
            </button>
          </div>
        </div>

        {/* Customizable parameters depending on actionType */}
        {actionType === 'general' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-navy-200">
              Custom Message Text (Optional)
            </label>
            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="e.g. Friendly reminder: Special Sunday strength training workshop at 10 AM!"
              rows={3}
              className="w-full rounded-xl border border-surface-border bg-surface-elevated p-3 text-xs text-navy-50 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        )}

        {actionType === 'expiry' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Plan Name</label>
              <input
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Expiration Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>
        )}

        {actionType === 'payment_due' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Pending Amount (₹)</label>
              <input
                type="number"
                value={pendingAmount}
                onChange={(e) => setPendingAmount(Number(e.target.value))}
                placeholder="1000"
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Payment Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>
        )}

        {actionType === 'payment_confirmation' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Receipt #</label>
              <input
                type="text"
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Amount Paid (₹)</label>
              <input
                type="number"
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-navy-300 font-semibold mb-1">Payment Mode</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2 text-navy-50 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Net Banking">Net Banking</option>
              </select>
            </div>
          </div>
        )}

        {/* Live WhatsApp Chat Bubble Preview */}
        <div>
          <span className="text-[11px] font-bold text-navy-300 uppercase tracking-wider block mb-2">
            WhatsApp Live Message Preview
          </span>
          <div className="p-4 rounded-2xl bg-[#0B0A10] border border-surface-border text-xs text-navy-50 font-sans shadow-inner">
            <div className="bg-surface-elevated p-3.5 rounded-xl rounded-tl-none shadow-subtle space-y-2 whitespace-pre-wrap leading-relaxed max-w-md border border-surface-border">
              <p>{messageBody}</p>
              <div className="text-[10px] text-right text-navy-400 flex items-center justify-end gap-1 pt-1">
                <span>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-400" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
