import { Payment } from '../types/finance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc, doc, getDoc } from 'firebase/firestore';

export const paymentService = {
  async getPayments(gymId: string): Promise<Payment[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getPayments(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'payments');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Payment));
  },

  async recordPayment(
    gymId: string,
    data: Omit<Payment, 'id' | 'gymId' | 'receiptNumber' | 'createdAt'>
  ): Promise<Payment> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addPayment(gymId, data);
    }

    // Load gym metadata for receipt prefix
    let receiptPrefix = 'REC';
    try {
      const gymDoc = await getDoc(doc(db, 'gyms', gymId));
      if (gymDoc.exists()) {
        receiptPrefix = gymDoc.data().receiptPrefix || 'REC';
      }
    } catch {
      // fallback prefix
    }

    const currentPayments = await this.getPayments(gymId);
    const seq = String(currentPayments.length + 1).padStart(4, '0');
    const year = new Date().getFullYear();
    const receiptNumber = `${receiptPrefix}-${year}-${seq}`;

    const newPayment: Omit<Payment, 'id'> = {
      ...data,
      gymId,
      receiptNumber,
      createdAt: new Date().toISOString(),
    };

    const colRef = collection(db, 'gyms', gymId, 'payments');
    const docRef = await addDoc(colRef, newPayment);
    return { id: docRef.id, ...newPayment };
  },
};
