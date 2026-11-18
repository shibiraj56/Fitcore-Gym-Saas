import { StaffMember } from '../types/staff';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc, doc, updateDoc, getDoc } from 'firebase/firestore';
import { sanitizeFirestoreData } from '../utils/firestoreSanitizer';

export const staffService = {
  async getStaff(gymId: string, operatorRole?: string): Promise<StaffMember[]> {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to access staff records.');
    }
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getStaff(gymId, operatorRole);
    }
    try {
      const colRef = collection(db, 'gyms', gymId, 'staff');
      const snap = await getDocs(colRef);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StaffMember));
    } catch (err) {
      console.warn('Firestore getStaff failed, falling back to demoStore:', err);
      return demoStore.getStaff(gymId, operatorRole);
    }
  },

  async addStaff(gymId: string, data: Omit<StaffMember, 'id' | 'gymId'>, operatorRole?: string): Promise<StaffMember> {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to add staff records.');
    }
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addStaff(gymId, data, operatorRole);
    }
    try {
      const colRef = collection(db, 'gyms', gymId, 'staff');
      const newStaff = sanitizeFirestoreData({
        ...data,
        gymId,
      });
      const docRef = await addDoc(colRef, newStaff);
      return { id: docRef.id, ...newStaff } as StaffMember;
    } catch (err) {
      console.warn('Firestore addStaff failed, falling back to demoStore:', err);
      return demoStore.addStaff(gymId, data, operatorRole);
    }
  },

  async updateStaff(
    gymId: string,
    staffId: string,
    updates: Partial<StaffMember>,
    operatorRole?: string
  ): Promise<StaffMember> {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to update staff records.');
    }
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updateStaff(gymId, staffId, updates, operatorRole);
    }
    try {
      const docRef = doc(db, 'gyms', gymId, 'staff', staffId);
      const safeUpdates = sanitizeFirestoreData({ ...updates });
      delete (safeUpdates as any).id;
      delete (safeUpdates as any).gymId;
      await updateDoc(docRef, safeUpdates);
      const snap = await getDoc(docRef);
      if (!snap.exists()) throw new Error('Staff member not found.');
      return { id: snap.id, ...snap.data() } as StaffMember;
    } catch (err) {
      console.warn('Firestore updateStaff failed, falling back to demoStore:', err);
      return demoStore.updateStaff(gymId, staffId, updates, operatorRole);
    }
  },
};
