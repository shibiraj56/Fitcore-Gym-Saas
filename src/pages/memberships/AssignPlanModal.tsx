import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Member } from '../../types/member';
import { MembershipPlan } from '../../types/membership';
import { useAuth } from '../../context/AuthContext';
import { membershipService } from '../../services/membershipService';
import { paymentService } from '../../services/paymentService';
import { notificationService } from '../../services/notificationService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';

interface AssignPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member;
  plans: MembershipPlan[];
  onSuccess: () => void;
}

export const AssignPlanModal: React.FC<AssignPlanModalProps> = ({
  isOpen,
  onClose,
  member,
  plans,
  onSuccess,
}) => {
  const { currentGym, userProfile } = useAuth();
  const { success, error } = useToast();

  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id || '');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [price, setPrice] = useState(plans[0]?.price || 0);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash' | 'card' | 'bank_transfer'>('upi');
  const [recordPaymentNow, setRecordPaymentNow] = useState(true);
  const [loading, setLoading] = useState(false);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  useEffect(() => {
    if (selectedPlan) {
      setPrice(selectedPlan.price);
    }
  }, [selectedPlanId, selectedPlan]);

  const calculateEndDate = (start: string, durationDays: number): string => {
    try {
      const d = new Date(start);
      d.setDate(d.getDate() + durationDays);
      return d.toISOString().split('T')[0];
    } catch {
      return start;
    }
  };

  const endDate = selectedPlan ? calculateEndDate(startDate, selectedPlan.durationDays) : startDate;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) {
      error('Selection Error', 'Please select a valid membership plan.');
      return;
    }

    setLoading(true);
    try {
      const gymId = currentGym?.id || 'young-fitness';

      // 1. Assign membership record
      const assignedMbr = await membershipService.assignMembership(gymId, {
        memberId: member.id,
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        startDate,
        endDate,
        price,
        paidAmount: recordPaymentNow ? price : 0,
        status: 'active',
        paymentStatus: recordPaymentNow ? 'paid' : 'unpaid',
      });

      // 2. If recordPaymentNow is true, also create a payment record with receipt
      if (recordPaymentNow) {
        const recordedPay = await paymentService.recordPayment(gymId, {
          memberId: member.id,
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          planName: selectedPlan.name,
          amount: price,
          paymentMethod,
          status: 'paid',
          transactionReference: `${paymentMethod.toUpperCase()}-TXN-${Date.now().toString().slice(-6)}`,
          date: startDate,
          recordedBy: userProfile?.displayName || 'Reception',
          notes: `Membership renewal for ${selectedPlan.name}`,
        });

        // Trigger WhatsApp verified invoice receipt notification
        notificationService.triggerInvoiceReceipt({
          gymId,
          memberId: member.id,
          receiptNumber: recordedPay.receiptNumber,
          amount: price,
          paymentMethod,
          planName: selectedPlan.name,
        });
      }

      // Trigger WhatsApp welcome & plan confirmation notification
      notificationService.triggerMemberWelcome({
        gymId,
        memberId: member.id,
        membershipId: assignedMbr.id,
      });

      success('Plan Assigned', `${selectedPlan.name} is now active for ${member.fullName} until ${endDate}.`);
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      error('Assignment Failed', 'Could not assign plan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign / Renew Membership"
      description={`Active subscription configuration for ${member.fullName} (${member.memberNumber})`}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleAssign} isLoading={loading}>
            Confirm & Activate
          </Button>
        </>
      }
    >
      <form onSubmit={handleAssign} className="space-y-4">
        <Select
          label="Select Package"
          value={selectedPlanId}
          onChange={(e) => setSelectedPlanId(e.target.value)}
          options={plans.map((p) => ({
            label: `${p.name} — ${p.durationDays} Days (${formatCurrency(p.price)})`,
            value: p.id,
          }))}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Start Date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />

          <Input
            label="Calculated Expiry Date"
            type="date"
            value={endDate}
            disabled
            helperText={`${selectedPlan?.durationDays || 30} days validity period`}
          />
        </div>

        <Input
          label="Subscription Fee (₹ INR)"
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
          required
        />

        <div className="pt-2 border-t border-surface-border">
          <div className="flex items-center gap-2 mb-3">
            <input
              type="checkbox"
              id="recordPay"
              checked={recordPaymentNow}
              onChange={(e) => setRecordPaymentNow(e.target.checked)}
              className="rounded border-surface-border bg-surface-elevated text-brand-500 focus:ring-brand-500"
            />
            <label htmlFor="recordPay" className="text-xs font-semibold text-navy-200 cursor-pointer">
              Record receipt and mark as fully paid
            </label>
          </div>

          {recordPaymentNow && (
            <Select
              label="Payment Method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              options={[
                { label: 'UPI / QR Code', value: 'upi' },
                { label: 'Cash', value: 'cash' },
                { label: 'Credit / Debit Card', value: 'card' },
                { label: 'Net Banking / IMPS', value: 'bank_transfer' },
              ]}
            />
          )}
        </div>
      </form>
    </Modal>
  );
};
