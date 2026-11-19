import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { MemberMembership } from '../../types/membership';
import { Member } from '../../types/member';
import { PaymentMethod } from '../../types/finance';
import { useAuth } from '../../context/AuthContext';
import { membershipService } from '../../services/membershipService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, getTodayDateStr } from '../../utils/formatters';
import { CreditCard, Calendar, CheckCircle2, Receipt, AlertCircle } from 'lucide-react';

interface CollectPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  membership: MemberMembership | null;
  member?: Member | null;
  onSuccess: () => Promise<void> | void;
}

export const CollectPaymentModal: React.FC<CollectPaymentModalProps> = ({
  isOpen,
  onClose,
  membership,
  member,
  onSuccess,
}) => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const price = membership?.price || 0;
  const alreadyPaid = membership?.paidAmount || 0;
  const balanceDue = Math.max(0, price - alreadyPaid);

  const [amount, setAmount] = useState<number>(balanceDue);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [date, setDate] = useState<string>(getTodayDateStr());
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (membership) {
      const remaining = Math.max(0, (membership.price || 0) - (membership.paidAmount || 0));
      setAmount(remaining);
      setDate(getTodayDateStr());
      setTransactionReference('');
      setNotes(`Fee collection for ${membership.planName}`);
    }
  }, [membership, isOpen]);

  if (!membership) return null;

  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || 'young-fitness';
  const remainingAfterPayment = Math.max(0, balanceDue - amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      error('Invalid Amount', 'Please enter a valid payment amount greater than ₹0.');
      return;
    }

    setLoading(true);
    try {
      await membershipService.collectPayment(gymId, {
        membershipId: membership.id,
        amount: numAmount,
        paymentMethod,
        date,
        transactionReference: transactionReference.trim() || undefined,
        notes: notes.trim() || undefined,
        recordedBy: userProfile?.displayName || 'Reception',
      });

      const isFullyPaid = alreadyPaid + numAmount >= price;
      success(
        'Payment Collected',
        `Successfully collected ${formatCurrency(numAmount)} from ${membership.memberName}. Subscription is ${
          isFullyPaid ? 'fully paid' : 'partially paid'
        }.`
      );

      // Invalidate and refetch queries reactively before closing modal
      await onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error('[CollectPaymentModal Error]', err);
      const msg = err instanceof Error ? err.message : 'Could not collect payment.';
      error('Payment Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Collect Membership Dues"
      description={`Record collection and update subscription status for ${membership.memberName}`}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            isLoading={loading}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            Confirm & Mark Paid
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Bill Summary Card */}
        <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#667085] font-medium">Member Account</p>
              <h4 className="text-sm font-bold text-[#171827] mt-0.5">
                {membership.memberName}{' '}
                <span className="text-xs font-mono font-normal text-[#667085]">
                  ({membership.memberNumber || member?.memberNumber || 'ID'})
                </span>
              </h4>
            </div>
            <Badge variant={membership.paymentStatus === 'paid' ? 'paid' : 'pending'}>
              {membership.paymentStatus.toUpperCase()}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E8EAF1] text-xs">
            <div>
              <span className="text-[#667085]">Plan Package:</span>
              <p className="font-semibold text-[#171827]">{membership.planName}</p>
            </div>
            <div>
              <span className="text-[#667085]">Validity Period:</span>
              <p className="font-medium text-[#171827]">
                {formatDate(membership.startDate)} → {formatDate(membership.endDate)}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-[#E8EAF1] grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <span className="text-[#667085] block text-[11px]">Total Fee</span>
              <strong className="text-[#171827] text-sm">{formatCurrency(price)}</strong>
            </div>
            <div>
              <span className="text-[#667085] block text-[11px]">Already Paid</span>
              <strong className="text-[#059669] text-sm">{formatCurrency(alreadyPaid)}</strong>
            </div>
            <div>
              <span className="text-[#D97706] block text-[11px] font-semibold">Balance Due</span>
              <strong className="text-[#D97706] text-sm">{formatCurrency(balanceDue)}</strong>
            </div>
          </div>
        </div>

        {/* Collection Form Inputs */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#171827] mb-1">
              Amount to Collect (₹) *
            </label>
            <Input
              type="number"
              min={1}
              max={price}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value) || 0)}
              required
              helperText={
                remainingAfterPayment === 0
                  ? '✓ This payment will settle the balance completely (Fully Paid).'
                  : `Remaining balance after collection: ${formatCurrency(remainingAfterPayment)}`
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Payment Mode *"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              options={[
                { label: 'UPI (GPay / PhonePe / Paytm)', value: 'upi' },
                { label: 'Cash', value: 'cash' },
                { label: 'Credit / Debit Card', value: 'card' },
                { label: 'Bank Transfer (NEFT/IMPS)', value: 'bank_transfer' },
              ]}
              required
            />

            <div>
              <label className="block text-xs font-semibold text-[#171827] mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8EAF1] bg-white text-[#171827] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                required
              />
            </div>
          </div>

          <Input
            label="Transaction Reference (Optional)"
            placeholder="e.g. UPI Ref / Cheque No / Last 4 digits"
            value={transactionReference}
            onChange={(e) => setTransactionReference(e.target.value)}
          />

          <Input
            label="Accounting Notes (Optional)"
            placeholder="e.g. Cleared pending gym dues"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
};
