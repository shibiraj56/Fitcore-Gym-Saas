/**
 * GymStack Member Portal Context
 * 
 * Manages public read-only session state for gym members accessing their dashboard via Member ID.
 * Strictly decoupled from Firebase Auth (AuthContext) to prevent interference with Owner/Trainer sessions.
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { MemberPortalLookupResponse } from '../types/portal';
import { memberPortalService } from '../services/memberPortalService';

const PORTAL_SESSION_STORAGE_KEY = 'gymstack_member_portal_data';

export interface MatchingGymOption {
  id: string;
  name: string;
  code?: string;
}

interface MemberPortalContextType {
  portalData: MemberPortalLookupResponse | null;
  isLoading: boolean;
  error: string | null;
  requiresGymDisambiguation: boolean;
  matchingGyms: MatchingGymOption[];
  loginWithMemberId: (memberId: string, gymCode?: string) => Promise<boolean>;
  exitPortal: () => void;
  isSessionValid: () => boolean;
}

const MemberPortalContext = createContext<MemberPortalContextType | undefined>(undefined);

export const MemberPortalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [portalData, setPortalData] = useState<MemberPortalLookupResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresGymDisambiguation, setRequiresGymDisambiguation] = useState<boolean>(false);
  const [matchingGyms, setMatchingGyms] = useState<MatchingGymOption[]>([]);

  // Restore stored session from sessionStorage on initial mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(PORTAL_SESSION_STORAGE_KEY);
      if (stored) {
        const parsed: MemberPortalLookupResponse = JSON.parse(stored);
        if (parsed?.session?.expiresAt && parsed.session.expiresAt > Date.now()) {
          setPortalData(parsed);
        } else {
          sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
        }
      }
    } catch {
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
    }
  }, []);

  const isSessionValid = (): boolean => {
    if (!portalData || !portalData.session) return false;
    return portalData.session.expiresAt > Date.now();
  };

  const loginWithMemberId = async (memberId: string, gymCode?: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    setRequiresGymDisambiguation(false);

    try {
      const data = await memberPortalService.lookupMember(memberId, gymCode);
      setPortalData(data);
      setMatchingGyms([]);
      try {
        sessionStorage.setItem(PORTAL_SESSION_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Non-blocking storage error
      }
      setIsLoading(false);
      return true;
    } catch (err: any) {
      const msg = err.message || 'Could not verify Member ID. Please check your ID and try again.';
      setError(msg);
      if (err.requiresGymDisambiguation) {
        setRequiresGymDisambiguation(true);
        setMatchingGyms(err.matchingGyms || []);
      } else {
        setMatchingGyms([]);
      }
      setPortalData(null);
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
      setIsLoading(false);
      return false;
    }
  };

  const exitPortal = () => {
    setPortalData(null);
    setError(null);
    setRequiresGymDisambiguation(false);
    setMatchingGyms([]);
    try {
      sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
    } catch {}
  };

  return (
    <MemberPortalContext.Provider
      value={{
        portalData,
        isLoading,
        error,
        requiresGymDisambiguation,
        matchingGyms,
        loginWithMemberId,
        exitPortal,
        isSessionValid,
      }}
    >
      {children}
    </MemberPortalContext.Provider>
  );
};

export function useMemberPortal() {
  const context = useContext(MemberPortalContext);
  if (!context) {
    throw new Error('useMemberPortal must be used within a MemberPortalProvider');
  }
  return context;
}
