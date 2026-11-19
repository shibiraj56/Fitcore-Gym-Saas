import React, { useState, useEffect } from 'react';
import { User, Phone as PhoneIcon, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';

export const UserProfilePage: React.FC = () => {
  const { userProfile, currentGym, updateUserProfile } = useAuth();
  const { success, error } = useToast();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
    }
  }, [userProfile]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    if (!displayName.trim()) {
      error('Validation Error', 'Full Name cannot be empty.');
      return;
    }

    setLoading(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
      });
      success('Profile Updated', 'Operator profile name and phone number have been updated successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      error('Update Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[#171827] tracking-tight">Operator Profile</h2>
        <p className="text-xs text-[#667085] mt-0.5">
          Your credentials and authorized session details
        </p>
      </div>

      <Card title="Account Overview" subtitle="User identity & assigned tenant">
        <div className="flex items-center gap-4 pb-6 border-b border-[#E8EAF1]">
          <div className="w-16 h-16 rounded-2xl bg-[#F3EEFF] border border-[#7C3AED]/30 text-[#7C3AED] flex items-center justify-center font-bold text-2xl shadow-xs">
            {displayName?.charAt(0) || userProfile?.displayName?.charAt(0) || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-[#171827]">{displayName || userProfile?.displayName}</h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/30">
                {userProfile?.role || 'Owner'}
              </span>
            </div>
            <p className="text-xs text-[#667085] mt-0.5">{userProfile?.email}</p>
            <p className="text-xs text-[#7C3AED] font-medium mt-1">
              Authorized Tenant: {currentGym?.name || 'Assigned Gym'}{currentGym?.code ? ` (${currentGym.code})` : ''}
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdate} className="pt-6 space-y-4">
          <Input
            label="Full Name *"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Hari Fitness"
            required
          />

          <Input
            label="Email Address"
            value={userProfile?.email || ''}
            disabled
            helperText="Email cannot be changed directly in client code."
          />

          <Input
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. +91 98765 43210"
            leftIcon={<PhoneIcon className="w-4 h-4 text-[#98A2B3]" />}
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" isLoading={loading}>
              Update Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
