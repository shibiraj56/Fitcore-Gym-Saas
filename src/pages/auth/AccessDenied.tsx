import React from 'react';
import { ShieldAlert, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { GymStackLogo } from '../../components/common/GymStackLogo';

export const AccessDenied: React.FC = () => {
  const { error, signOut, reloadProfile } = useAuth();

  return (
    <div className="min-h-screen bg-[#0B0A10] flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <GymStackLogo variant="full" size="lg" />
      </div>
      <div className="max-w-md w-full bg-[#17151F] rounded-2xl shadow-dropdown border border-[#302B3C] p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-white">Access Restricted</h2>
        <p className="text-xs text-navy-300 mt-2 leading-relaxed">
          {error ||
            'Your authenticated account is not authorized to access this tenant, or your account profile is missing or inactive.'}
        </p>

        <div className="mt-6 p-4 rounded-xl bg-surface-card border border-surface-border text-left text-xs space-y-1.5 text-navy-300">
          <p className="font-semibold text-white">Why am I seeing this?</p>
          <ul className="list-disc pl-4 space-y-1 text-navy-400">
            <li>Your user record in Firestore has no valid gym assignment (`gymId`).</li>
            <li>Your account status is marked as inactive by the gym owner.</li>
            <li>Direct client-controlled gym switching is strictly prohibited for security.</li>
          </ul>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={reloadProfile}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Retry Check
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={signOut}
            leftIcon={<LogOut className="w-4 h-4" />}
          >
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
};
