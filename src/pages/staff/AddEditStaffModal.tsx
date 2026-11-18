import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { StaffMember } from '../../types/staff';

interface AddEditStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<StaffMember>) => Promise<void>;
  staff?: StaffMember | null;
}

export const AddEditStaffModal: React.FC<AddEditStaffModalProps> = ({
  isOpen,
  onClose,
  onSave,
  staff,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [role, setRole] = useState<'manager' | 'staff' | 'trainer'>('trainer');
  const [specialization, setSpecialization] = useState('');
  const [salary, setSalary] = useState<number>(35000);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (staff) {
      setFullName(staff.fullName);
      setEmail(staff.email);
      setPhone(staff.phone);
      setDesignation(staff.designation);
      setRole(staff.role);
      setSpecialization(staff.specialization || '');
      setSalary(staff.salary || 35000);
      setIsActive(staff.isActive);
    } else {
      setFullName('');
      setEmail('');
      setPhone('');
      setDesignation('Fitness Trainer');
      setRole('trainer');
      setSpecialization('');
      setSalary(35000);
      setIsActive(true);
    }
    setErrors({});
  }, [staff, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = 'Full name is required';
    if (!email.trim()) errs.email = 'Email address is required';
    if (!phone.trim()) errs.phone = 'Phone number is required';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    try {
      const payload: Partial<StaffMember> = {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        designation: designation.trim(),
        role,
        salary: Number(salary),
        isActive,
        joinedDate: staff?.joinedDate || new Date().toISOString().split('T')[0],
      };
      if (specialization.trim()) {
        payload.specialization = specialization.trim();
      }
      await onSave(payload);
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
      title={staff ? 'Edit Staff Profile' : 'Add Team Member'}
      description="Add trainers, operations managers, and front desk personnel."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={loading}>
            {staff ? 'Update Staff' : 'Add to Team'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Manish Rawat"
          error={errors.fullName}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="manish@youngfitness.in"
            error={errors.email}
            required
          />

          <Input
            label="Phone Number"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9811224455"
            error={errors.phone}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Job Designation"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="e.g. Senior Strength Coach"
            required
          />

          <Select
            label="Operational Role"
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
            options={[
              { label: 'Trainer / Coach', value: 'trainer' },
              { label: 'Operations Manager', value: 'manager' },
              { label: 'Front Desk / Staff', value: 'staff' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Specialization / Certifications"
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            placeholder="e.g. Hypertrophy, CrossFit L1"
          />

          <Input
            label="Monthly Salary (₹ INR)"
            type="number"
            min={0}
            step={1000}
            value={salary}
            onChange={(e) => setSalary(Number(e.target.value))}
          />
        </div>

        <div className="pt-2 flex items-center gap-2">
          <input
            type="checkbox"
            id="staffActive"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-surface-border bg-surface-elevated text-brand-500 focus:ring-brand-500"
          />
          <label htmlFor="staffActive" className="text-xs font-semibold text-navy-200 cursor-pointer">
            Active employee on duty
          </label>
        </div>
      </form>
    </Modal>
  );
};
