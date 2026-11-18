/**
 * GymStack Member Portal Service
 * Client-side communication with the secure backend member lookup endpoint.
 */

import { MemberPortalLookupResponse } from '../types/portal';
import { demoStore } from '../data/demoStore';
import { DEMO_GYMS } from '../data/demoData';

export const memberPortalService = {
  /**
   * Looks up a member across gym tenants by Member ID.
   * Calls the secure serverless backend endpoint POST /api/portal/lookup.
   * Falls back to client-side demoStore only if network/API server is completely unreachable.
   */
  async lookupMember(rawMemberId: string, gymCode?: string): Promise<MemberPortalLookupResponse> {
    const cleanId = (rawMemberId || '').trim().toUpperCase();
    if (!cleanId) {
      throw new Error('Please enter your Member ID.');
    }

    if (cleanId.length < 1 || cleanId.length > 50 || !/^[A-Za-z0-9/_\s.-]{1,50}$/.test(cleanId)) {
      throw new Error('Invalid Member ID format. Please check your Member ID.');
    }

    try {
      const payload: { memberId: string; gymCode?: string } = { memberId: cleanId };
      if (gymCode && gymCode.trim()) {
        payload.gymCode = gymCode.trim().toUpperCase();
      }

      const response = await fetch('/api/portal/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        // If HTTP 404, check if the member exists in local demoStore (e.g. registered in browser demo session)
        if (response.status === 404) {
          try {
            const demoMatch = this.lookupInDemoStore(cleanId, gymCode);
            if (demoMatch && demoMatch.success) {
              return demoMatch;
            }
          } catch {
            // Fall through to throw authoritative server error
          }
        }

        if (response.status === 409) {
          const err: any = new Error(data?.error || 'This Member ID is registered across multiple gym facilities. Please select your gym facility.');
          err.requiresGymDisambiguation = true;
          err.matchingGyms = data?.matchingGyms || [];
          throw err;
        }

        if (data?.error) {
          throw new Error(data.error);
        }
        throw new Error(`Lookup failed with status ${response.status}.`);
      }

      if (data && data.success) {
        return data as MemberPortalLookupResponse;
      }
      throw new Error('Invalid response structure received from member portal server.');
    } catch (networkErr: any) {
      // If it's a specific API error (like 404, 409, 429, 403), rethrow it immediately
      if (
        networkErr.message &&
        !networkErr.message.includes('Failed to fetch') &&
        !networkErr.message.includes('NetworkError') &&
        !networkErr.message.includes('Load failed')
      ) {
        throw networkErr;
      }

      console.warn('[MemberPortalService] API endpoint unavailable, attempting local demo fallback:', networkErr.message);

      // Offline / local development fallback against demoStore
      return this.lookupInDemoStore(cleanId, gymCode);
    }
  },

  /**
   * Local demo store fallback for sandbox/offline environments.
   * Strictly enforces the same privacy invariants (NO phone, NO email, NO address).
   */
  lookupInDemoStore(cleanId: string, gymCode?: string): MemberPortalLookupResponse {
    const cleanGymCode = gymCode ? gymCode.trim().toUpperCase() : null;

    // Collect all gyms uniquely into a Map
    const gymMap = new Map<string, any>();
    const allStoredGyms = demoStore.getAllGyms ? demoStore.getAllGyms() : [];
    for (const g of allStoredGyms) {
      if (g && g.id) {
        gymMap.set(g.id, g);
        gymMap.set(g.id.replace(/_/g, '-'), g);
      }
    }
    for (const g of DEMO_GYMS) {
      if (g && g.id) {
        if (!gymMap.has(g.id)) gymMap.set(g.id, g);
        if (!gymMap.has(g.id.replace(/_/g, '-'))) gymMap.set(g.id.replace(/_/g, '-'), g);
      }
    }

    // Direct resolution across all stored members in demoStore
    const allMembers = demoStore.getAllMembers ? demoStore.getAllMembers() : [];
    let allMatches: Array<{ gym: any; member: any }> = [];
    const seenMemberKeys = new Set<string>();

    for (const m of allMembers) {
      const num = String(m.memberNumber || '').trim().toUpperCase();
      const mid = String((m as any).memberId || '').trim().toUpperCase();
      const id = String(m.id || '').trim().toUpperCase();
      const strippedId = id.replace(/^MEM_/, '');
      const idMatches = num === cleanId || mid === cleanId || id === cleanId || strippedId === cleanId;
      if (!idMatches) continue;

      const mGymId = m.gymId || '';
      let gym = gymMap.get(mGymId) || gymMap.get(mGymId.replace(/_/g, '-'));
      if (!gym) {
        gym = demoStore.getGym(mGymId) || { id: mGymId, name: mGymId, code: mGymId.toUpperCase() };
      }

      if (cleanGymCode) {
        const gymMatches =
          (gym.code && gym.code.toUpperCase() === cleanGymCode) ||
          (gym.id && gym.id.toUpperCase() === cleanGymCode) ||
          (gym.id && gym.id.toUpperCase().replace(/_/g, '-') === cleanGymCode.replace(/_/g, '-')) ||
          (gym.name && gym.name.toUpperCase().includes(cleanGymCode));
        if (!gymMatches) continue;
      }

      const key = `${gym.id}:${m.id || m.memberNumber}`;
      if (!seenMemberKeys.has(key)) {
        seenMemberKeys.add(key);
        allMatches.push({ gym, member: m });
      }
    }

    if (allMatches.length === 0) {
      if (cleanGymCode) {
        throw new Error(`Member ID "${cleanId}" was not found in gym facility "${cleanGymCode}".`);
      }
      throw new Error(`Member ID "${cleanId}" was not found. Please verify your Member ID with your gym administration.`);
    }

    const uniqueGymIds = Array.from(new Set(allMatches.map((m) => m.gym.id)));
    if (uniqueGymIds.length > 1) {
      const err: any = new Error(`Member ID "${cleanId}" is registered with multiple gym facilities. Please select your gym facility.`);
      err.requiresGymDisambiguation = true;
      err.matchingGyms = uniqueGymIds.map((gId) => {
        const match = allMatches.find((m) => m.gym.id === gId);
        return {
          id: gId,
          name: match?.gym?.name || gId,
          code: match?.gym?.code || '',
        };
      });
      throw err;
    }

    const { gym, member } = allMatches[0];

    if (member.status === 'inactive' || member.status === 'disabled') {
      throw new Error('Portal access is currently inactive for this membership account. Please contact your gym reception.');
    }

    // Attendance
    const allAtt = demoStore.getAttendance(gym.id);
    const memberAtt = allAtt
      .filter((a) => a.memberId === member.id || a.memberNumber === member.memberNumber)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    // Payments
    const allPay = demoStore.getPayments(gym.id);
    const memberPay = allPay
      .filter((p) => p.memberId === member.id || p.memberNumber === member.memberNumber)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    let daysRemaining = 0;
    if (member.planExpiryDate) {
      const today = new Date().toISOString().split('T')[0];
      const diffTime = new Date(member.planExpiryDate).getTime() - new Date(today).getTime();
      daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }

    return {
      success: true,
      session: {
        token: `demo_token_${Date.now()}`,
        memberId: member.id,
        memberNumber: member.memberNumber,
        gymId: gym.id,
        expiresAt: Date.now() + 30 * 60 * 1000,
      },
      member: {
        id: member.id,
        memberNumber: member.memberNumber,
        fullName: member.fullName,
        joinDate: member.joinDate || '',
        status: member.status || 'active',
      },
      gym: {
        id: gym.id,
        name: gym.name || 'GymStack Facility',
        phone: gym.phone || '',
        address: gym.address || '',
        city: gym.city || '',
        logoUrl: gym.logoUrl || '',
        currencySymbol: gym.currencySymbol || '₹',
      },
      membership: {
        planName: member.activePlanName || 'Active Membership Plan',
        planExpiryDate: member.planExpiryDate || null,
        status: member.status || 'active',
        daysRemaining,
      },
      attendance: {
        totalVisits: memberAtt.length,
        lastCheckIn: memberAtt.length > 0 ? memberAtt[0].checkInTime || memberAtt[0].date : null,
        recentLogs: memberAtt.slice(0, 10).map((a) => ({
          id: a.id,
          date: a.date,
          checkInTime: a.checkInTime || a.date,
        })),
      },
      payments: {
        lastPaymentDate: memberPay.length > 0 ? memberPay[0].date : null,
        lastPaymentAmount: memberPay.length > 0 ? memberPay[0].amount : null,
        recentReceipts: memberPay.slice(0, 5).map((p) => ({
          id: p.id,
          receiptNumber: p.receiptNumber || 'REC',
          date: p.date,
          amount: p.amount,
          paymentMethod: p.paymentMethod,
          planName: p.planName,
        })),
      },
    };
  },
};
