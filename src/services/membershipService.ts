import { MemberMembership } from '../types/membership';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, addDoc, getDocs, doc, updateDoc } from 'firebase/firestore';
import { sanitizeFirestoreData, normalizeMembershipPayload } from '../utils/firestoreSanitizer';
import { memberService } from './memberService';
import { notifyDataChanged } from './appNotificationService';

export const membershipService = {
  async getMemberships(gymId: string): Promise<MemberMembership[]> {
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      return [];
    }
    const cleanGymId = gymId.trim();

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getMemberships(cleanGymId);
    }
    try {
      const colRef = collection(db, 'gyms', cleanGymId, 'memberships');
      const snap = await getDocs(colRef);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MemberMembership));
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to fetch memberships for gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },

  async assignMembership(
    gymId: string,
    data: Omit<MemberMembership, 'id' | 'gymId' | 'createdAt'>
  ): Promise<MemberMembership> {
    // 1. Validate tenant ID
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to assign a membership.');
    }
    const cleanGymId = gymId.trim();

    // 2. Validate member ID
    if (!data.memberId || typeof data.memberId !== 'string' || !data.memberId.trim()) {
      throw new Error('Member ID is required to assign a membership.');
    }
    const cleanMemberId = data.memberId.trim();

    // 3. Cross-tenant member verification
    const member = await memberService.getMember(cleanGymId, cleanMemberId);
    if (!member) {
      throw new Error(`Cross-tenant violation: Member "${cleanMemberId}" does not belong to gym tenant "${cleanGymId}".`);
    }

    // 4. Duplicate prevention & Idempotency check:
    // If an identical active membership already exists for this member, plan, and start date, return it
    const existingMemberships = await this.getMemberships(cleanGymId);
    const duplicate = existingMemberships.find(
      (m) =>
        m.memberId === cleanMemberId &&
        m.planId === data.planId &&
        m.startDate === data.startDate &&
        m.status !== 'cancelled'
    );
    if (duplicate) {
      console.warn(`[MembershipService] Returning existing membership "${duplicate.id}" for member "${cleanMemberId}" on plan "${data.planId}".`);
      return duplicate;
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const assigned = demoStore.assignMembership(cleanGymId, {
        ...data,
        memberId: cleanMemberId,
        memberName: data.memberName || member.fullName,
        memberNumber: data.memberNumber || member.memberNumber,
      });
      notifyDataChanged();
      return assigned;
    }

    // 5. Normalize & sanitize payload to prevent "Unsupported field value: undefined"
    const normalizedData = normalizeMembershipPayload({
      ...data,
      memberId: cleanMemberId,
      memberName: data.memberName || member.fullName,
      memberNumber: data.memberNumber || member.memberNumber,
    });

    const mbrData = sanitizeFirestoreData({
      ...normalizedData,
      gymId: cleanGymId,
      createdAt: new Date().toISOString(),
    });

    try {
      const colRef = collection(db, 'gyms', cleanGymId, 'memberships');
      const docRef = await addDoc(colRef, mbrData);
      console.log(`[MembershipService] Successfully created membership ${docRef.id} for member ${cleanMemberId} in gym ${cleanGymId}`);

      // Synchronize member document active plan and expiration date
      try {
        await memberService.updateMember(cleanGymId, cleanMemberId, {
          activePlanId: data.planId,
          activePlanName: data.planName,
          planExpiryDate: data.endDate,
          status: 'active',
        });
      } catch (syncErr) {
        console.warn(`[MembershipService Diagnostic] Could not update member document plan fields: ${syncErr}`);
      }

      notifyDataChanged();
      return { id: docRef.id, ...mbrData } as MemberMembership;
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to persist membership in gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },

  async updateMembership(
    gymId: string,
    membershipId: string,
    updates: Partial<MemberMembership>
  ): Promise<MemberMembership> {
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to update a membership.');
    }
    const cleanGymId = gymId.trim();

    if (!membershipId || typeof membershipId !== 'string' || !membershipId.trim()) {
      throw new Error('Membership ID is required.');
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updateMembership(cleanGymId, membershipId, updates);
    }

    // Protect immutable keys per Firestore rules
    const safeUpdates: Record<string, any> = { ...updates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.createdAt;

    const sanitizedUpdates = sanitizeFirestoreData({
      ...safeUpdates,
      updatedAt: new Date().toISOString(),
    });

    try {
      const docRef = doc(db, 'gyms', cleanGymId, 'memberships', membershipId);
      await updateDoc(docRef, sanitizedUpdates);
      const allMemberships = await this.getMemberships(cleanGymId);
      const updated = allMemberships.find((m) => m.id === membershipId);
      if (!updated) {
        throw new Error(`Membership "${membershipId}" not found after update.`);
      }
      return updated;
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to update membership "${membershipId}" in gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },
};
