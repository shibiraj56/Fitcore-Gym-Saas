import React, { useState } from 'react';
import { User, Shield, Building2, Key, Mail, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { db, isFirebaseConfigured } from '../../config/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';

export const UserProfilePage: React.FC = () => {
  const { userProfile, currentGym, reloadProfile, isDemoMode } = useAuth();
  const { success, error } = useToast();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [loading, setLoading] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    setLoading(true);
    try {
      if (!isDemoMode && isFirebaseConfigured && db) {
        // Enforce that only safe fields (displayName, phone) are updated
        const userRef = doc(db, 'users', userProfile.id);
        await updateDoc(userRef, {
          displayName,
          phone,
          updatedAt: new Date().toISOString(),
        });
      }
      await reloadProfile();
      success('Profile Updated', 'User profile information updated.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      error('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">Operator Profile</h2>
        <p className="text-xs text-navy-400 mt-0.5">
          Your credentials and authorized session details
        </p>
      </div>

      <Card title="Account Overview" subtitle="User identity & assigned tenant">
        <div className="flex items-center gap-4 pb-6 border-b border-surface-border">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/20 border border-brand-500/40 text-brand-300 flex items-center justify-center font-bold text-2xl shadow-violet-subtle">
            {userProfile?.displayName?.charAt(0) || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-white">{userProfile?.displayName}</h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-brand-500/20 text-brand-300 border border-brand-500/30 shadow-violet-subtle">
                {userProfile?.role || 'Owner'}
              </span>
            </div>
            <p className="text-xs text-navy-400 mt-0.5">{userProfile?.email}</p>
            <p className="text-xs text-brand-400 font-medium mt-1">
              Authorized Tenant: {currentGym?.name} ({currentGym?.code})
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdate} className="pt-6 space-y-4">
          <Input
            label="Full Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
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
          />

          <div className="flex justify-end pt-2">
            <Button type="submit">Update Profile</Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
