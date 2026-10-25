import { StaffMember } from '../types/staff';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc, doc, updateDoc, getDoc } from 'firebase/firestore';

export const staffService = {
  async getStaff(gymId: string): Promise<StaffMember[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getStaff(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'staff');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StaffMember));
  },

  async addStaff(gymId: string, data: Omit<StaffMember, 'id' | 'gymId'>): Promise<StaffMember> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addStaff(gymId, data);
    }
    const colRef = collection(db, 'gyms', gymId, 'staff');
    const newStaff = {
      ...data,
      gymId,
    };
    const docRef = await addDoc(colRef, newStaff);
    return { id: docRef.id, ...newStaff } as StaffMember;
  },

  async updateStaff(
    gymId: string,
    staffId: string,
    updates: Partial<StaffMember>
  ): Promise<StaffMember> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updateStaff(gymId, staffId, updates);
    }
    const docRef = doc(db, 'gyms', gymId, 'staff', staffId);
    const safeUpdates = { ...updates };
    delete (safeUpdates as any).id;
    delete (safeUpdates as any).gymId;
    await updateDoc(docRef, safeUpdates);
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('Staff member not found.');
    return { id: snap.id, ...snap.data() } as StaffMember;
  },
};
