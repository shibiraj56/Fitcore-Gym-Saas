import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Member, MemberStatus } from '../../types/member';
import { MembershipPlan } from '../../types/membership';
import { StaffMember } from '../../types/staff';
import { staffService } from '../../services/staffService';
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
  const [selectedTrainerOption, setSelectedTrainerOption] = useState('');
  const [customTrainerName, setCustomTrainerName] = useState('');
  const [selectedAdmittedByOption, setSelectedAdmittedByOption] = useState('');
  const [customAdmittedBy, setCustomAdmittedBy] = useState('');
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { currentGym, userProfile } = useAuth();

  useEffect(() => {
    if (isOpen && currentGym?.id) {
      staffService
        .getStaff(currentGym.id, userProfile?.role)
        .then((list) => {
          setStaffList(list.filter((s) => s.isActive !== false));
        })
        .catch(() => {});
    }
  }, [isOpen, currentGym?.id, userProfile?.role]);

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

      // Assign Trainer & Admission By
      if (member.admittedBy) {
        setSelectedAdmittedByOption(member.admittedBy);
        setCustomAdmittedBy('');
      } else {
        const defaultOwner = userProfile?.displayName
          ? `${userProfile.displayName} (Owner)`
          : currentGym?.name
          ? `${currentGym.name} (Owner)`
          : 'Owner';
        setSelectedAdmittedByOption(defaultOwner);
        setCustomAdmittedBy('');
      }

      if (member.assignedTrainerId) {
        setSelectedTrainerOption(member.assignedTrainerId);
        setCustomTrainerName('');
      } else if (member.assignedTrainerName) {
        setSelectedTrainerOption('__custom__');
        setCustomTrainerName(member.assignedTrainerName);
      } else {
        setSelectedTrainerOption('');
        setCustomTrainerName('');
      }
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

      // New member default: prefill admittedBy dropdown with Owner name
      const defaultOwner = userProfile?.displayName
        ? `${userProfile.displayName} (Owner)`
        : currentGym?.name
        ? `${currentGym.name} (Owner)`
        : 'Owner';
      setSelectedAdmittedByOption(defaultOwner);
      setCustomAdmittedBy('');
      setSelectedTrainerOption('');
      setCustomTrainerName('');
    }
    setErrors({});
  }, [member, plans, isOpen, userProfile, currentGym]);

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

      let finalTrainerName = '';
      let finalTrainerId = '';
      if (selectedTrainerOption === '__custom__') {
        finalTrainerName = customTrainerName.trim();
      } else if (selectedTrainerOption) {
        const matchedStaff = staffList.find((s) => s.id === selectedTrainerOption);
        finalTrainerName = matchedStaff ? matchedStaff.fullName : selectedTrainerOption;
        finalTrainerId = matchedStaff ? matchedStaff.id : '';
      }

      if (finalTrainerName) {
        memberPayload.assignedTrainerName = finalTrainerName;
        if (finalTrainerId) {
          memberPayload.assignedTrainerId = finalTrainerId;
        }
      } else {
        memberPayload.assignedTrainerName = '';
        memberPayload.assignedTrainerId = '';
      }

      let finalAdmittedBy = '';
      if (selectedAdmittedByOption === '__custom__') {
        finalAdmittedBy = customAdmittedBy.trim();
      } else if (selectedAdmittedByOption) {
        finalAdmittedBy = selectedAdmittedByOption.trim();
      }

      if (finalAdmittedBy) {
        memberPayload.admittedBy = finalAdmittedBy;
      } else {
        memberPayload.admittedBy = '';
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

  const trainers = staffList.filter(
    (s) =>
      s.role === 'trainer' ||
      s.designation?.toLowerCase().includes('trainer') ||
      s.designation?.toLowerCase().includes('coach')
  );
  const otherStaff = staffList.filter((s) => !trainers.some((t) => t.id === s.id));

  const trainerOptions = [
    { label: 'None (General Floor Trainer)', value: '' },
    ...trainers.map((t) => ({
      label: `${t.fullName} (${t.designation || 'Fitness Trainer'})`,
      value: t.id,
    })),
    ...otherStaff.map((s) => ({
      label: `${s.fullName} (${s.designation || s.role})`,
      value: s.id,
    })),
    { label: '+ Enter Custom Trainer Name...', value: '__custom__' },
  ];

  const ownerOptionLabel = userProfile?.displayName
    ? `${userProfile.displayName} (Owner)`
    : currentGym?.name
    ? `${currentGym.name} (Owner)`
    : 'Facility Owner';

  const admittedByOptions = [
    { label: ownerOptionLabel, value: ownerOptionLabel },
    ...trainers.map((t) => ({
      label: `${t.fullName} (Trainer)`,
      value: `${t.fullName} (Trainer)`,
    })),
    ...otherStaff.map((s) => ({
      label: `${s.fullName} (${s.designation || s.role || 'Staff'})`,
      value: `${s.fullName} (${s.designation || s.role || 'Staff'})`,
    })),
    { label: 'Front Desk / Reception', value: 'Front Desk / Reception' },
    ...(member?.admittedBy &&
    member.admittedBy !== ownerOptionLabel &&
    member.admittedBy !== 'Front Desk / Reception' &&
    !trainers.some((t) => `${t.fullName} (Trainer)` === member.admittedBy) &&
    !otherStaff.some((s) => `${s.fullName} (${s.designation || s.role || 'Staff'})` === member.admittedBy) &&
    member.admittedBy !== '__custom__'
      ? [{ label: member.admittedBy, value: member.admittedBy }]
      : []),
    { label: '+ Enter Custom Staff / Desk Name...', value: '__custom__' },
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

        {/* Membership & Staff Assignment */}
        <div className="pt-2 border-t border-[var(--border-primary)]">
          <h4 className="text-xs font-bold text-[var(--brand-primary)] uppercase tracking-wide mb-3">
            Membership & Staff Assignment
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

            <div>
              <Select
                label="Assign Trainer"
                value={selectedTrainerOption}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedTrainerOption(val);
                }}
                options={trainerOptions}
                hint="Assign a dedicated trainer or leave as General Floor Trainer."
              />
              {selectedTrainerOption === '__custom__' && (
                <div className="mt-2">
                  <Input
                    label="Custom Trainer Name"
                    value={customTrainerName}
                    onChange={(e) => setCustomTrainerName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar (Coach)"
                    required
                  />
                </div>
              )}
            </div>

            <div>
              <Select
                label="Admission Done By"
                value={selectedAdmittedByOption}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedAdmittedByOption(val);
                }}
                options={admittedByOptions}
                hint="Select the owner or trainer/staff who processed this admission."
              />
              {selectedAdmittedByOption === '__custom__' && (
                <div className="mt-2">
                  <Input
                    label="Custom Staff / Desk Name"
                    value={customAdmittedBy}
                    onChange={(e) => setCustomAdmittedBy(e.target.value)}
                    placeholder="e.g. Front Desk Manager"
                    required
                  />
                </div>
              )}
            </div>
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