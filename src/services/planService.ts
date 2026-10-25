import { MembershipPlan } from '../types/membership';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, doc, getDocs, addDoc, updateDoc } from 'firebase/firestore';

export const planService = {
  async getPlans(gymId: string): Promise<MembershipPlan[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getPlans(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'plans');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MembershipPlan));
  },

  async addPlan(
    gymId: string,
    data: Omit<MembershipPlan, 'id' | 'gymId' | 'createdAt'>
  ): Promise<MembershipPlan> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addPlan(gymId, data);
    }
    const colRef = collection(db, 'gyms', gymId, 'plans');
    const planData = { ...data, gymId, createdAt: new Date().toISOString() };
    const docRef = await addDoc(colRef, planData);
    return { id: docRef.id, ...planData } as MembershipPlan;
  },

  async updatePlan(
    gymId: string,
    planId: string,
    updates: Partial<MembershipPlan>
  ): Promise<MembershipPlan> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updatePlan(gymId, planId, updates);
    }
    const docRef = doc(db, 'gyms', gymId, 'plans', planId);
    const safeUpdates = { ...updates };
    delete (safeUpdates as any).id;
    delete (safeUpdates as any).gymId;
    delete (safeUpdates as any).createdAt;
    await updateDoc(docRef, { ...safeUpdates, updatedAt: new Date().toISOString() });
    const plans = await this.getPlans(gymId);
    const updated = plans.find((p) => p.id === planId);
    if (!updated) throw new Error('Plan not found');
    return updated;
  },
};
