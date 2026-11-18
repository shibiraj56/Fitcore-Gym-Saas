import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { MembershipPlan } from '../../types/membership';
import { X, Plus } from 'lucide-react';

interface AddEditPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<MembershipPlan>) => Promise<void>;
  plan?: MembershipPlan | null;
}

export const AddEditPlanModal: React.FC<AddEditPlanModalProps> = ({
  isOpen,
  onClose,
  onSave,
  plan,
}) => {
  const [name, setName] = useState('');
  const [durationDays, setDurationDays] = useState(30);
  const [price, setPrice] = useState(3000);
  const [description, setDescription] = useState('');
  const [features, setFeatures] = useState<string[]>([]);
  const [featureInput, setFeatureInput] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (plan) {
      setName(plan.name);
      setDurationDays(plan.durationDays);
      setPrice(plan.price);
      setDescription(plan.description);
      setFeatures(plan.features || []);
      setIsActive(plan.isActive);
    } else {
      setName('');
      setDurationDays(30);
      setPrice(3000);
      setDescription('');
      setFeatures(['Unlimited Gym Access', 'Locker Room Usage']);
      setIsActive(true);
    }
    setErrors({});
  }, [plan, isOpen]);

  const addFeature = () => {
    if (featureInput.trim()) {
      setFeatures([...features, featureInput.trim()]);
      setFeatureInput('');
    }
  };

  const removeFeature = (idx: number) => {
    setFeatures(features.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) newErrors.name = 'Plan name is required';
    if (price < 0) newErrors.price = 'Price must be positive';
    if (durationDays <= 0) newErrors.durationDays = 'Duration must be at least 1 day';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      await onSave({
        name: name.trim(),
        durationDays: Number(durationDays),
        price: Number(price),
        description: description.trim(),
        features,
        isActive,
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
      title={plan ? 'Edit Membership Plan' : 'Create Membership Plan'}
      description="Define package duration, subscription fee (in INR), and inclusive features."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={loading}>
            {plan ? 'Update Plan' : 'Save Plan'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Plan Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Annual Elite Strength"
          error={errors.name}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-navy-200 mb-1.5">
              Duration (Preset or Custom Days)
            </label>
            <div className="flex gap-2">
              <Select
                options={[
                  { label: '1 Month (30 Days)', value: '30' },
                  { label: '3 Months (90 Days)', value: '90' },
                  { label: '6 Months (180 Days)', value: '180' },
                  { label: '1 Year (365 Days)', value: '365' },
                ]}
                value={String(durationDays)}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <Input
            label="Price (₹ INR)"
            type="number"
            min={0}
            step={100}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            placeholder="24000"
            error={errors.price}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy-200 mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Short package summary visible to members and front desk staff..."
            className="w-full rounded-lg border border-surface-border bg-surface-elevated p-2.5 text-xs text-navy-50 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        {/* Features tag manager */}
        <div>
          <label className="block text-xs font-semibold text-navy-200 mb-1.5">Included Features</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={featureInput}
              onChange={(e) => setFeatureInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addFeature();
                }
              }}
              placeholder="e.g. Steam & Sauna, Diet Consultation"
              className="flex-1 rounded-lg border border-surface-border bg-surface-elevated px-3 py-1.5 text-xs text-navy-50 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <Button type="button" variant="outline" size="sm" onClick={addFeature} leftIcon={<Plus className="w-3.5 h-3.5" />}>
              Add
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {features.map((feat, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-elevated border border-surface-border text-xs text-navy-200"
              >
                <span>{feat}</span>
                <button
                  type="button"
                  onClick={() => removeFeature(idx)}
                  className="text-navy-400 hover:text-rose-400"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="pt-2 flex items-center gap-2">
          <input
            type="checkbox"
            id="planIsActive"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-surface-border bg-surface-elevated text-brand-500 focus:ring-brand-500"
          />
          <label htmlFor="planIsActive" className="text-xs font-medium text-navy-200 cursor-pointer">
            Plan is active and available for member assignments
          </label>
        </div>
      </form>
    </Modal>
  );
};
