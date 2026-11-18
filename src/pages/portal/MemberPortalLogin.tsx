/**
 * GymStack Member Portal Login Page
 * Route: /portal
 * 
 * Allows members to enter solely their Member ID to access their read-only dashboard.
 * Zero password, zero PIN, zero OTP, zero email required.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  IdCard,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  ArrowLeft,
  Building,
  Lock,
} from 'lucide-react';
import { useMemberPortal } from '../../context/MemberPortalContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { GymStackLogo } from '../../components/common/GymStackLogo';

export const MemberPortalLogin: React.FC = () => {
  const [memberId, setMemberId] = useState('');
  const [gymCode, setGymCode] = useState('');
  const {
    loginWithMemberId,
    isLoading,
    error: portalError,
    requiresGymDisambiguation,
    matchingGyms,
    isSessionValid,
  } = useMemberPortal();
  const [localError, setLocalError] = useState<string | null>(null);
  const navigate = useNavigate();

  // If already logged in with an active session, forward to dashboard
  useEffect(() => {
    if (isSessionValid()) {
      navigate('/portal/dashboard', { replace: true });
    }
  }, [isSessionValid, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const clean = memberId.trim().toUpperCase();
    if (!clean) {
      setLocalError('Please enter your Member ID (e.g. aa, 01, A1, HF_01, 1001, MEM/2026/001).');
      return;
    }

    if (clean.length < 1 || clean.length > 50) {
      setLocalError('Please enter a valid Member ID between 1 and 50 characters.');
      return;
    }

    const success = await loginWithMemberId(clean, gymCode.trim() || undefined);
    if (success) {
      navigate('/portal/dashboard');
    }
  };

  const displayError = localError || portalError;

  return (
    <div className="min-h-screen bg-[#F8F9FC] relative overflow-hidden flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-[#7C3AED] selection:text-white">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#7C3AED]/5 blur-[120px] rounded-full pointer-events-none" />

      {/* Brand Header */}
      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center z-10 mb-2">
        <div className="flex flex-col items-center justify-center">
          <GymStackLogo
            variant="full"
            size="2xl"
            showTagline={true}
            className="mb-1 drop-shadow-xs"
          />
        </div>
      </div>

      <div className="relative mt-5 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0 z-10">
        <div className="bg-white py-8 px-6 shadow-[0_10px_30px_rgba(16,24,40,0.06)] rounded-2xl border border-[#E8EAF1] sm:px-10">
          {/* Header Title */}
          <div className="mb-6 text-left">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/20 mb-3">
              <IdCard className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>Public Read-Only Portal</span>
            </div>
            <h1 className="text-xl font-bold text-[#171827] tracking-tight">Member Portal</h1>
            <p className="text-xs text-[#667085] mt-1">
              Access your gym membership information and attendance records.
            </p>
          </div>

          {/* Error Alert */}
          {displayError && (
            <div className="mb-5 p-3.5 bg-[#FEF2F2] border border-[#FECDCA] rounded-xl flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <div className="text-xs text-[#B42318] leading-relaxed font-medium">
                {displayError}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Input
                label="Enter Member ID"
                type="text"
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="e.g. aa, 01, A1, HF_01, 1001, MEM/2026/001"
                leftIcon={<IdCard className="w-4 h-4 text-[#7C3AED]" />}
                required
                autoFocus
                className="uppercase tracking-wider font-mono text-sm"
                helperText="Enter your Member ID assigned by your gym (e.g. aa, 01, A1, HF_01, 1001, MEM/2026/001)."
              />
            </div>

            {requiresGymDisambiguation && (
              <div className="p-4 bg-[#F8F9FC] border border-[#E8EAF1] rounded-xl space-y-3 animate-fadeIn">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7C3AED]">
                  <Building className="w-4 h-4 text-[#7C3AED]" />
                  <span>Select Your Gym Facility</span>
                </div>
                <p className="text-[11px] text-[#667085]">
                  This Member ID is registered across multiple gym facilities. Please select your gym or enter its facility code to view your dashboard.
                </p>

                {matchingGyms && matchingGyms.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-medium text-[#475467]">Matching Gym Facilities:</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {matchingGyms.map((g) => {
                        const isSelected = gymCode.toUpperCase() === (g.code || g.id).toUpperCase();
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setGymCode(g.code || g.id);
                              if (localError) setLocalError(null);
                            }}
                            className={`p-2.5 rounded-lg border text-left text-xs transition-all flex flex-col justify-between ${
                              isSelected
                                ? 'border-[#7C3AED] bg-[#F3EEFF] text-[#7C3AED] shadow-xs ring-1 ring-[#7C3AED]'
                                : 'border-[#E8EAF1] bg-white text-[#475467] hover:border-[#7C3AED]/50 hover:bg-[#F8F9FC]'
                            }`}
                          >
                            <span className="font-semibold text-[#171827]">{g.name}</span>
                            <span className="text-[10px] text-[#667085] font-mono mt-0.5">
                              Code: <strong className="text-[#7C3AED]">{g.code || g.id}</strong>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <Input
                  label="Gym Facility Code or Name"
                  type="text"
                  value={gymCode}
                  onChange={(e) => {
                    setGymCode(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="e.g. HF, YF, or PC"
                  leftIcon={<Building className="w-4 h-4 text-[#7C3AED]" />}
                  required
                  className="uppercase tracking-wider font-mono text-sm"
                  helperText="Choose from the matching gyms above or type your gym code."
                />
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full justify-center py-2.5 text-sm font-semibold shadow-xs"
              isLoading={isLoading}
              rightIcon={!isLoading ? <ArrowRight className="w-4 h-4" /> : undefined}
            >
              View My Dashboard
            </Button>
          </form>

          {/* Privacy Disclosure Notice */}
          <div className="mt-6 pt-5 border-t border-[#E8EAF1]">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
              <ShieldCheck className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#667085] leading-relaxed">
                <strong className="text-[#171827] font-semibold">Privacy Notice:</strong> Member ID-only access provides a convenient, read-only view of your membership and attendance. Personal details such as phone numbers, emails, and home addresses are hidden for your privacy.
              </p>
            </div>
          </div>

          {/* Link back to Owner / Staff Login */}
          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] hover:text-[#7C3AED] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Owner / Trainer Staff Login</span>
            </Link>
          </div>
        </div>

        {/* Demo hints */}
        <div className="mt-4 text-center">
          <p className="text-[11px] text-[#98A2B3]">
            Demo Member IDs: <span className="font-mono text-[#7C3AED] font-medium">HF_01</span> (Hari Fitness), <span className="font-mono text-[#7C3AED] font-medium">YF-1001</span> (Young Fitness), <span className="font-mono text-[#7C3AED] font-medium">PC001</span> (Power Club), <span className="font-mono text-[#7C3AED] font-medium">1001</span> (Shared)
          </p>
        </div>
      </div>
    </div>
  );
};
