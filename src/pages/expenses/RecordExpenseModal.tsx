import React, { useState } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { ExpenseCategory } from '../../types/finance';

interface RecordExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    description?: string;
    reference?: string;
  }) => Promise<void>;
}

export const RecordExpenseModal: React.FC<RecordExpenseModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [amount, setAmount] = useState<number>(5000);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    if (amount <= 0) {
      setError('Amount must be greater than 0');
      return;
    }

    setLoading(true);
    try {
      await onSave({
        title: title.trim(),
        category,
        amount: Number(amount),
        date,
        description: description.trim() || undefined,
        reference: reference.trim() || undefined,
      });
      setTitle('');
      setDescription('');
      setReference('');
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
      title="Record Operating Expense"
      description="Track gym overheads, lease payments, electricity, salaries, or maintenance."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={loading}>
            Record Expense
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Expense Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Electricity Bill - October"
          error={error}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            options={[
              { label: 'Facility Lease / Rent', value: 'rent' },
              { label: 'Power & Utilities', value: 'utilities' },
              { label: 'Staff & Trainer Payroll', value: 'salary' },
              { label: 'Equipment Repair & AMC', value: 'maintenance' },
              { label: 'New Equipment Purchase', value: 'equipment' },
              { label: 'Marketing & Promotions', value: 'marketing' },
              { label: 'Supplements & Retail', value: 'supplements' },
              { label: 'Facility Sanitization & Housekeeping', value: 'cleaning' },
              { label: 'Other Overheads', value: 'other' },
            ]}
          />

          <Input
            label="Amount (₹ INR)"
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Expense Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />

          <Input
            label="Voucher / Reference #"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. TSSPDCL-9942"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy-200 mb-1">Description / Memo</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Vendor info, payment reference, reason for expense..."
            className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2.5 text-xs text-navy-50 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      </form>
    </Modal>
  );
};
