import { AttendanceRecord } from '../types/attendance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc, query, where, doc, getDoc } from 'firebase/firestore';

export const attendanceService = {
  async getAttendance(gymId: string, date?: string): Promise<AttendanceRecord[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getAttendance(gymId, date);
    }
    const colRef = collection(db, 'gyms', gymId, 'attendance');
    const q = date ? query(colRef, where('date', '==', date)) : colRef;
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
  },

  async checkIn(gymId: string, memberId: string, checkedInBy: string): Promise<AttendanceRecord> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.checkIn(gymId, memberId, checkedInBy);
    }

    // 1. Fetch member details from Firestore
    const memberDocRef = doc(db, 'gyms', gymId, 'members', memberId);
    const memberSnap = await getDoc(memberDocRef);
    if (!memberSnap.exists()) {
      throw new Error('Member record not found in assigned gym.');
    }
    const member = memberSnap.data();

    // 2. Prevent duplicate check-in today
    const today = new Date().toISOString().split('T')[0];
    const colRef = collection(db, 'gyms', gymId, 'attendance');
    const dupQuery = query(colRef, where('date', '==', today), where('memberId', '==', memberId));
    const dupSnap = await getDocs(dupQuery);

    if (!dupSnap.empty) {
      const existing = dupSnap.docs[0].data();
      const existingTime = existing.checkInTime?.split('T')[1]?.slice(0, 5) || 'earlier';
      throw new Error(`${member.fullName} has already checked in today at ${existingTime}.`);
    }

    // 3. Write check-in document
    const newRecord: Omit<AttendanceRecord, 'id'> = {
      gymId,
      memberId,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      checkInTime: new Date().toISOString(),
      date: today,
      membershipStatus: member.status || 'active',
      checkedInBy,
    };

    const docRef = await addDoc(colRef, newRecord);
    return { id: docRef.id, ...newRecord };
  },
};
