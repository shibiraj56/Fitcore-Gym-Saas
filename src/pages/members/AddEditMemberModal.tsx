import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Member, MemberStatus } from '../../types/member';
import { MembershipPlan } from '../../types/membership';
import { calculateEndDate, getTodayDateStr } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';

interface AddEditMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<Member>) => Promise<void>;
  member?: Member | null;
  plans: MembershipPlan[];
  existingMembers?: Member[];
}

export const AddEditMemberModal: React.FC<AddEditMemberModalProps> = ({
  isOpen,
  onClose,
  onSave,
  member,
  plans,
  existingMembers = [],
}) => {
  const [memberNumber, setMemberNumber] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [dob, setDob] = useState('');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [address, setAddress] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [status, setStatus] = useState<MemberStatus>('active');
  const [activePlanId, setActivePlanId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { currentGym } = useAuth();

  const handleAutoSuggestId = () => {
    const prefix = currentGym?.memberPrefix ? currentGym.memberPrefix.trim() : 'MEM';
    let nextNum = existingMembers.length + 1;
    let candidate = `${prefix}${String(nextNum).padStart(2, '0')}`;
    while (existingMembers.some((m) => m.memberNumber.toLowerCase() === candidate.toLowerCase())) {
      nextNum++;
      candidate = `${prefix}${String(nextNum).padStart(2, '0')}`;
    }
    setMemberNumber(candidate);
    if (errors.memberNumber) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated.memberNumber;
        return updated;
      });
    }
  };

  useEffect(() => {
    const todayStr = getTodayDateStr();
    if (member) {
      setMemberNumber(member.memberNumber);
      setJoinDate(member.joinDate || todayStr);
      setFullName(member.fullName);
      setPhone(member.phone);
      setEmail(member.email || '');
      setGender(member.gender);
      setDob(member.dob || '');
      setBloodGroup(member.bloodGroup || 'B+');
      setAddress(member.address || '');
      setEmergencyName(member.emergencyContact?.name || '');
      setEmergencyPhone(member.emergencyContact?.phone || '');
      setEmergencyRelation(member.emergencyContact?.relationship || '');
      setStatus(member.status);
      setActivePlanId(member.activePlanId || '');
      setNotes(member.notes || '');
    } else {
      setMemberNumber('');
      setJoinDate(todayStr);
      setFullName('');
      setPhone('');
      setEmail('');
      setGender('male');
      setDob('');
      setBloodGroup('B+');
      setAddress('');
      setEmergencyName('');
      setEmergencyPhone('');
      setEmergencyRelation('');
      setStatus('active');
      setActivePlanId(plans[0]?.id || '');
      setNotes('');
    }
    setErrors({});
  }, [member, plans, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    const todayStr = getTodayDateStr();
    const cleanJoinDate = joinDate.trim().split('T')[0];

    if (!member) {
      const trimmedMemberNumber = memberNumber.trim();
      if (!trimmedMemberNumber) {
        newErrors.memberNumber = 'Member ID is required';
      } else if (
        existingMembers.some(
          (m) => m.memberNumber.trim().toLowerCase() === trimmedMemberNumber.toLowerCase()
        )
      ) {
        newErrors.memberNumber = `A member with ID "${trimmedMemberNumber}" already exists in this gym.`;
      }
    }

    if (!cleanJoinDate) {
      newErrors.joinDate = 'Joining date is required';
    } else if (cleanJoinDate > todayStr) {
      newErrors.joinDate = 'Joining date cannot be in the future';
    }

    if (!fullName.trim()) newErrors.fullName = 'Full name is required';
    if (!phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = 'Valid 10-digit phone number is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      const selectedPlan = plans.find((p) => p.id === activePlanId);
      let expiryDate: string | undefined = member?.planExpiryDate;

      // Calculate expiry date if a plan is selected for new member, or changed for existing member
      if (selectedPlan && (!member || member.activePlanId !== selectedPlan.id || !expiryDate)) {
        // Membership validity starts today (onboarding/registration date), logically separate from historical joining date
        const membershipStartDate = todayStr;
        expiryDate = calculateEndDate(membershipStartDate, selectedPlan.durationDays);
      }

      const memberPayload: Partial<Member> = {
        ...(member ? {} : { memberNumber: memberNumber.trim() }),
        fullName: fullName.trim(),
        phone: phone.trim(),
        gender,
        bloodGroup,
        status,
        joinDate: cleanJoinDate,
      };

      const trimmedEmail = email.trim();
      if (trimmedEmail) {
        memberPayload.email = trimmedEmail;
      }

      if (dob) {
        memberPayload.dob = dob;
      }

      const trimmedAddress = address.trim();
      if (trimmedAddress) {
        memberPayload.address = trimmedAddress;
      }

      const trimmedNotes = notes.trim();
      if (trimmedNotes) {
        memberPayload.notes = trimmedNotes;
      }

      if (selectedPlan) {
        memberPayload.activePlanId = selectedPlan.id;
        memberPayload.activePlanName = selectedPlan.name;
        if (expiryDate) {
          memberPayload.planExpiryDate = expiryDate;
        }
      }

      if (emergencyName.trim()) {
        memberPayload.emergencyContact = {
          name: emergencyName.trim(),
          phone: emergencyPhone.trim(),
          relationship: emergencyRelation.trim() || 'Contact',
        };
      }

      await onSave(memberPayload);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Could not save member details.';
      if (
        msg.includes('already exists') ||
        msg.toLowerCase().includes('duplicate') ||
        msg.includes('Member ID')
      ) {
        setErrors((prev) => ({ ...prev, memberNumber: msg }));
      }
    } finally {
      setLoading(false);
    }
  };

  const planOptions = [
    { label: 'None / Trial', value: '' },
    ...plans.map((p) => ({ label: `${p.name} (${p.durationDays} days - ₹${p.price})`, value: p.id })),
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={member ? 'Edit Member Profile' : 'Register New Member'}
      description="Enter customer registration details. Personal data is securely partitioned."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={loading}>
            {member ? 'Save Changes' : 'Complete Registration'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="relative">
            {!member && (
              <div className="absolute right-0 top-0 z-10">
                <button
                  type="button"
                  onClick={handleAutoSuggestId}
                  className="text-[11px] font-medium text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline"
                >
                  Suggest ID ({currentGym?.memberPrefix || 'MEM'})
                </button>
              </div>
            )}
            <Input
              label="Member ID"
              value={memberNumber}
              onChange={(e) => {
                setMemberNumber(e.target.value);
                if (errors.memberNumber) {
                  setErrors((prev) => {
                    const updated = { ...prev };
                    delete updated.memberNumber;
                    return updated;
                  });
                }
              }}
              placeholder="e.g. YF-0250, TRP001"
              error={errors.memberNumber}
              required={!member}
              disabled={!!member}
              helperText={
                member
                  ? 'Member ID is locked and cannot be changed.'
                  : 'Enter any custom Member ID (e.g. YF-0250, TRP001, aa, 01, MEM/2026/001)'
              }
            />
          </div>

          <Input
            label="Joining Date"
            type="date"
            value={joinDate}
            max={getTodayDateStr()}
            onChange={(e) => {
              setJoinDate(e.target.value);
              if (errors.joinDate) {
                setErrors((prev) => {
                  const updated = { ...prev };
                  delete updated.joinDate;
                  return updated;
                });
              }
            }}
            error={errors.joinDate}
            required
            helperText="For existing members, select their original gym joining date."
          />

          <Input
            label="Full Name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName) {
                setErrors((prev) => {
                  const updated = { ...prev };
                  delete updated.fullName;
                  return updated;
                });
              }
            }}
            placeholder="e.g. Rahul Sharma"
            error={errors.fullName}
            required
          />

          <Input
            label="Phone Number"
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone) {
                setErrors((prev) => {
                  const updated = { ...prev };
                  delete updated.phone;
                  return updated;
                });
              }
            }}
            placeholder="9876543210"
            error={errors.phone}
            required
          />

          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rahul@example.com"
          />

          <Select
            label="Gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as any)}
            options={[
              { label: 'Male', value: 'male' },
              { label: 'Female', value: 'female' },
              { label: 'Other', value: 'other' },
            ]}
          />

          <Input
            label="Date of Birth"
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />

          <Select
            label="Blood Group"
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            options={[
              { label: 'B+', value: 'B+' },
              { label: 'A+', value: 'A+' },
              { label: 'O+', value: 'O+' },
              { label: 'AB+', value: 'AB+' },
              { label: 'B-', value: 'B-' },
              { label: 'A-', value: 'A-' },
              { label: 'O-', value: 'O-' },
              { label: 'AB-', value: 'AB-' },
            ]}
          />
        </div>

        {/* Membership Details */}
        <div className="pt-2 border-t border-[var(--border-primary)]">
          <h4 className="text-xs font-bold text-[var(--brand-primary)] uppercase tracking-wide mb-3">
            Membership Assignment
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Assigned Plan"
              value={activePlanId}
              onChange={(e) => setActivePlanId(e.target.value)}
              options={planOptions}
            />

            <Select
              label="Membership Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as MemberStatus)}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Expiring Soon', value: 'expiring' },
                { label: 'Expired', value: 'expired' },
                { label: 'Inactive / Suspended', value: 'inactive' },
              ]}
            />
          </div>
        </div>

        {/* Emergency Contact */}
        <div className="pt-2 border-t border-[var(--border-primary)]">
          <h4 className="text-xs font-bold text-[var(--brand-primary)] uppercase tracking-wide mb-3">
            Emergency Contact
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Contact Name"
              value={emergencyName}
              onChange={(e) => setEmergencyName(e.target.value)}
              placeholder="e.g. Sunita Sharma"
            />
            <Input
              label="Relationship"
              value={emergencyRelation}
              onChange={(e) => setEmergencyRelation(e.target.value)}
              placeholder="Spouse / Parent"
            />
            <Input
              label="Emergency Phone"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              placeholder="9876543212"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border-primary)]">
          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
            Notes & Health Considerations
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Training goals, previous injuries, medical conditions..."
            className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/40 focus:border-[var(--brand-primary)]"
          />
        </div>
      </form>
    </Modal>
  );
};