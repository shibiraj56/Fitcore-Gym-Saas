import { Member } from '../types/member';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, doc, getDocs, getDoc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';

export const memberService = {
  async getMembers(gymId: string): Promise<Member[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getMembers(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'members');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Member));
  },

  async getMember(gymId: string, memberId: string): Promise<Member | undefined> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getMember(gymId, memberId);
    }
    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return undefined;
    return { id: snap.id, ...snap.data() } as Member;
  },

  async addMember(
    gymId: string,
    data: Omit<Member, 'id' | 'gymId' | 'memberNumber' | 'createdAt'>
  ): Promise<Member> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addMember(gymId, data);
    }

    // Get current members to generate sequential member ID
    const gymMembers = await this.getMembers(gymId);
    const seq = 1000 + gymMembers.length + 1;
    const memberNumber = `MEM-${seq}`;

    const colRef = collection(db, 'gyms', gymId, 'members');
    const newMemberData = {
      ...data,
      gymId,
      memberNumber,
      createdAt: new Date().toISOString(),
    };
    const docRef = await addDoc(colRef, newMemberData);
    return { id: docRef.id, ...newMemberData } as Member;
  },

  async updateMember(gymId: string, memberId: string, updates: Partial<Member>): Promise<Member> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updateMember(gymId, memberId, updates);
    }

    // Prevent overwriting protected fields
    const safeUpdates = { ...updates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.memberNumber;
    delete safeUpdates.createdAt;

    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    await updateDoc(docRef, { ...safeUpdates, updatedAt: new Date().toISOString() });
    const updated = await this.getMember(gymId, memberId);
    if (!updated) throw new Error('Member record not found after update.');
    return updated;
  },

  async deleteMember(gymId: string, memberId: string): Promise<void> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      demoStore.deleteMember(gymId, memberId);
      return;
    }
    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    await deleteDoc(docRef);
  },
};
