import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Member } from '../../types/member';
import { MembershipPlan, MemberMembership } from '../../types/membership';
import { useAuth } from '../../context/AuthContext';
import { membershipService } from '../../services/membershipService';
import { paymentService } from '../../services/paymentService';
import { notificationService } from '../../services/notificationService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, calculateEndDate, getNextDayDateStr, getTodayDateStr, formatDate } from '../../utils/formatters';
import { RefreshCw } from 'lucide-react';

interface AssignPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  member?: Member | null;
  members?: Member[];
  memberships?: MemberMembership[];
  plans: MembershipPlan[];
  onSuccess: () => Promise<void> | void;
}

export const AssignPlanModal: React.FC<AssignPlanModalProps> = ({
  isOpen,
  onClose,
  member,
  members = [],
  memberships = [],
  plans,
  onSuccess,
}) => {
  const { currentGym, userProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(member?.id || members[0]?.id || '');
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id || '');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [price, setPrice] = useState(plans[0]?.price || 0);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash' | 'card' | 'bank_transfer'>('upi');
  const [recordPaymentNow, setRecordPaymentNow] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (member?.id) {
      setSelectedMemberId(member.id);
    } else if (members.length > 0 && (!selectedMemberId || !members.some((m) => m.id === selectedMemberId))) {
      setSelectedMemberId(members[0].id);
    }
  }, [member, members, isOpen]);

  const activeMember = members.find((m) => m.id === selectedMemberId) || member || (members.length > 0 ? members[0] : null);
  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  const existingActiveMbr = (memberships || []).find(
    (m) => m.memberId === activeMember?.id && m.status === 'active'
  );

  useEffect(() => {
    const todayStr = getTodayDateStr();
    if (existingActiveMbr && existingActiveMbr.endDate && existingActiveMbr.endDate >= todayStr) {
      setStartDate(getNextDayDateStr(existingActiveMbr.endDate));
    } else {
      setStartDate(todayStr);
    }
  }, [activeMember?.id, existingActiveMbr?.endDate]);

  useEffect(() => {
    if (selectedPlan) {
      setPrice(selectedPlan.price);
    }
  }, [selectedPlanId, selectedPlan]);

  const endDate = selectedPlan ? calculateEndDate(startDate, selectedPlan.durationDays) : startDate;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember) {
      error('Selection Error', 'Please select a member.');
      return;
    }
    if (!selectedPlan) {
      error('Selection Error', 'Please select a valid membership plan.');
      return;
    }

    setLoading(true);
    try {
      const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || 'young-fitness';

      // 1. Assign membership record (automatically carries forward and archives prior active memberships)
      const assignedMbr = await membershipService.assignMembership(gymId, {
        memberId: activeMember.id,
        memberName: activeMember.fullName,
        memberNumber: activeMember.memberNumber,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        startDate,
        endDate,
        price,
        paidAmount: recordPaymentNow ? price : 0,
        status: 'active',
        paymentStatus: recordPaymentNow ? 'paid' : 'unpaid',
      });

      // 2. If recordPaymentNow is true, also create a payment record linked to this membership
      if (recordPaymentNow) {
        const recordedPay = await paymentService.recordPayment(gymId, {
          memberId: activeMember.id,
          memberName: activeMember.fullName,
          memberNumber: activeMember.memberNumber,
          membershipId: assignedMbr.id, // Explicit bidirectional linkage
          planName: selectedPlan.name,
          amount: price,
          paymentMethod,
          status: 'paid',
          transactionReference: `${paymentMethod.toUpperCase()}-TXN-${Date.now().toString().slice(-6)}`,
          date: getTodayDateStr(),
          recordedBy: userProfile?.displayName || 'Reception',
          notes: `Membership renewal for ${selectedPlan.name}`,
        });

        // Trigger WhatsApp verified invoice receipt notification
        notificationService.triggerInvoiceReceipt({
          gymId,
          memberId: activeMember.id,
          receiptNumber: recordedPay.receiptNumber,
          amount: price,
          paymentMethod,
          planName: selectedPlan.name,
        });
      }

      // Trigger WhatsApp welcome & plan confirmation notification
      notificationService.triggerMemberWelcome({
        gymId,
        memberId: activeMember.id,
        membershipId: assignedMbr.id,
      });

      success(
        'Plan Assigned',
        `${selectedPlan.name} is now active for ${activeMember.fullName} until ${assignedMbr.endDate || endDate}.`
      );
      await onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error('[AssignPlanModal Error]', err);
      const msg = err instanceof Error ? err.message : 'Could not assign plan.';
      error('Assignment Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign / Renew Membership"
      description={
        activeMember
          ? `Subscription configuration for ${activeMember.fullName} (${activeMember.memberNumber})`
          : 'Configure member subscription and validity'
      }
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
        {members.length > 0 && (
          <Select
            label="Select Member *"
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            options={members.map((m) => ({
              label: `${m.fullName} (${m.memberNumber})`,
              value: m.id,
            }))}
            required
          />
        )}

        {existingActiveMbr && existingActiveMbr.endDate && existingActiveMbr.endDate >= getTodayDateStr() && (
          <div className="p-3 rounded-xl bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#6D28D9] text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <RefreshCw className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>Active Subscription Carry-Forward</span>
            </div>
            <p className="text-[11px] mt-1 text-[#5B21B6] leading-relaxed">
              {activeMember?.fullName} has an active <strong>{existingActiveMbr.planName}</strong> plan valid until{' '}
              <strong>{formatDate(existingActiveMbr.endDate)}</strong>. Remaining days will be carried forward; new renewal cycle starts on{' '}
              <strong>{formatDate(startDate)}</strong>.
            </p>
          </div>
        )}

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
            label="Expiry Date (Auto-calculated)"
            type="date"
            value={endDate}
            disabled
            className="opacity-70 cursor-not-allowed"
          />
        </div>

        <div className="p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#171827]">Record Payment Immediately</p>
              <p className="text-[11px] text-[#667085]">Issue receipt and mark subscription as fully paid</p>
            </div>
            <input
              type="checkbox"
              checked={recordPaymentNow}
              onChange={(e) => setRecordPaymentNow(e.target.checked)}
              className="h-4 w-4 rounded border-[#E8EAF1] bg-white text-[#7C3AED] focus:ring-[#7C3AED]"
            />
          </div>

          {recordPaymentNow && (
            <div className="pt-2 border-t border-[#E8EAF1] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Amount (₹)"
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                required
              />

              <Select
                label="Payment Mode"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                options={[
                  { label: 'UPI (GPay / PhonePe)', value: 'upi' },
                  { label: 'Cash Payment', value: 'cash' },
                  { label: 'Card (POS)', value: 'card' },
                  { label: 'Bank Transfer', value: 'bank_transfer' },
                ]}
              />
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
