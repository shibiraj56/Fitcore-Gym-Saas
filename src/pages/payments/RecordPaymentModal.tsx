import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Member } from '../../types/member';
import { PaymentMethod } from '../../types/finance';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    memberId: string;
    memberName: string;
    memberNumber: string;
    planName?: string;
    amount: number;
    paymentMethod: PaymentMethod;
    transactionReference: string;
    date: string;
    notes?: string;
  }) => Promise<void>;
  members: Member[];
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  onSave,
  members,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');
  const [amount, setAmount] = useState(3000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (members.length > 0 && !selectedMemberId) {
      setSelectedMemberId(members[0].id);
    }
  }, [members, selectedMemberId]);

  const selectedMember = members.find((m) => m.id === selectedMemberId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;

    setLoading(true);
    try {
      await onSave({
        memberId: selectedMember.id,
        memberName: selectedMember.fullName,
        memberNumber: selectedMember.memberNumber,
        planName: selectedMember.activePlanName || 'Standard Package',
        amount: Number(amount),
        paymentMethod,
        transactionReference: reference.trim() || `${paymentMethod.toUpperCase()}-MANUAL-${Date.now().toString().slice(-4)}`,
        date,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Member Payment"
      description="Issue official invoice and update member account balance."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={loading}>
            Generate Receipt & Save
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Select Member"
          value={selectedMemberId}
          onChange={(e) => setSelectedMemberId(e.target.value)}
          options={members.map((m) => ({
            label: `${m.fullName} (${m.memberNumber})`,
            value: m.id,
          }))}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Amount Paid (₹ INR)"
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            required
          />

          <Select
            label="Payment Mode"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            options={[
              { label: 'UPI / Google Pay / PhonePe', value: 'upi' },
              { label: 'Cash Payment', value: 'cash' },
              { label: 'Card (POS Machine)', value: 'card' },
              { label: 'Direct Bank NEFT / IMPS', value: 'bank_transfer' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Payment Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />

          <Input
            label="Reference / Transaction ID"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. UPI/261011894..."
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy-200 mb-1">Remarks</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Annual renewal payment, installment 1"
            className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2.5 text-xs text-navy-50 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      </form>
    </Modal>
  );
};
