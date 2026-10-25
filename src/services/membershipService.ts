import { MemberMembership } from '../types/membership';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, addDoc, getDocs, doc, updateDoc } from 'firebase/firestore';

export const membershipService = {
  async getMemberships(gymId: string): Promise<MemberMembership[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getMemberships(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'memberships');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MemberMembership));
  },

  async assignMembership(
    gymId: string,
    data: Omit<MemberMembership, 'id' | 'gymId' | 'createdAt'>
  ): Promise<MemberMembership> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.assignMembership(gymId, data);
    }

    const colRef = collection(db, 'gyms', gymId, 'memberships');
    const mbrData = { ...data, gymId, createdAt: new Date().toISOString() };
    const docRef = await addDoc(colRef, mbrData);

    // Synchronize member document active plan and expiration date
    try {
      const memberDocRef = doc(db, 'gyms', gymId, 'members', data.memberId);
      await updateDoc(memberDocRef, {
        activePlanId: data.planId,
        activePlanName: data.planName,
        planExpiryDate: data.endDate,
        status: 'active',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn('Could not update member plan assignment fields:', err);
    }

    return { id: docRef.id, ...mbrData } as MemberMembership;
  },
};
