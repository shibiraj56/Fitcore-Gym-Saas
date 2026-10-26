import { Expense } from '../types/finance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc } from 'firebase/firestore';

export const expenseService = {
  async getExpenses(gymId: string, operatorRole?: string): Promise<Expense[]> {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to access operating expenses.');
    }
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getExpenses(gymId, operatorRole);
    }
    const colRef = collection(db, 'gyms', gymId, 'expenses');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense));
  },

  async addExpense(
    gymId: string,
    data: Omit<Expense, 'id' | 'gymId' | 'createdAt'>,
    operatorRole?: string
  ): Promise<Expense> {
    if (operatorRole === 'trainer') {
      throw new Error('403 Forbidden: Trainers are not permitted to record operating expenses.');
    }
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addExpense(gymId, data, operatorRole);
    }

    const colRef = collection(db, 'gyms', gymId, 'expenses');
    const newExpense: Omit<Expense, 'id'> = {
      ...data,
      gymId,
      createdAt: new Date().toISOString(),
    };
    const docRef = await addDoc(colRef, newExpense);
    return { id: docRef.id, ...newExpense };
  },
};
