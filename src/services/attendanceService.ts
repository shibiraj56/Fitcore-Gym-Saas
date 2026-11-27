import { AttendanceRecord } from '../types/attendance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import {
  calculateDurationMinutes,
  formatTimeInTimezone,
  getDateStringInTimezone,
  getEffectiveAttendanceStatus,
} from '../utils/attendanceUtils';
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  runTransaction,
} from 'firebase/firestore';

// In-flight concurrency guard per (gymId, memberId) to prevent duplicate rapid submissions
const activeOperationLocks = new Set<string>();

function acquireLock(gymId: string, memberId: string): string {
  const key = `${gymId}:${memberId}`;
  if (activeOperationLocks.has(key)) {
    throw new Error('An attendance operation is already in progress for this member.');
  }
  activeOperationLocks.add(key);
  return key;
}

export const attendanceService = {
  async getAttendance(gymId: string, date?: string): Promise<AttendanceRecord[]> {
    if (!gymId) return [];
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getAttendance(gymId, date);
    }
    const colRef = collection(db, 'gyms', gymId, 'attendance');
    const q = date ? query(colRef, where('date', '==', date)) : colRef;
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
  },

  async getActiveSession(
    gymId: string,
    memberId: string,
    timeZone?: string
  ): Promise<AttendanceRecord | null> {
    if (!gymId || !memberId) return null;
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getActiveAttendanceSession(gymId, memberId, timeZone);
    }
    const today = getDateStringInTimezone(new Date(), timeZone);
    const colRef = collection(db, 'gyms', gymId, 'attendance');
    const q = query(colRef, where('memberId', '==', memberId));
    const snap = await getDocs(q);
    const records = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
    return (
      records.find((r) => getEffectiveAttendanceStatus(r, today) === 'checked_in') || null
    );
  },

  async checkIn(
    gymId: string,
    memberId: string,
    checkedInBy: string,
    timeZone?: string
  ): Promise<AttendanceRecord> {
    if (!gymId || !memberId) {
      throw new Error('Gym and member identifiers are required.');
    }

    const lockKey = acquireLock(gymId, memberId);
    try {
      if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
        return demoStore.checkIn(gymId, memberId, checkedInBy, timeZone);
      }

      const firestore = db;
      const nowIso = new Date().toISOString();
      const today = getDateStringInTimezone(nowIso, timeZone);
      const colRef = collection(firestore, 'gyms', gymId, 'attendance');

      // Pre-check legacy active sessions without activeAttendanceId pointer
      const memberAttSnap = await getDocs(query(colRef, where('memberId', '==', memberId)));
      const legacyActive = memberAttSnap.docs
        .map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord))
        .find((r) => getEffectiveAttendanceStatus(r, today) === 'checked_in');

      if (legacyActive) {
        throw new Error(
          `${legacyActive.memberName} is already checked in (since ${formatTimeInTimezone(legacyActive.checkInTime, timeZone)}). Please check out first.`
        );
      }

      const memberDocRef = doc(firestore, 'gyms', gymId, 'members', memberId);

      // Atomic Firestore transaction enforcing one active session per member per gym
      return await runTransaction(firestore, async (transaction) => {
        const memberSnap = await transaction.get(memberDocRef);
        if (!memberSnap.exists()) {
          throw new Error('Member record not found in assigned gym.');
        }
        const member = memberSnap.data();

        if (member.activeAttendanceId) {
          const activeRef = doc(firestore, 'gyms', gymId, 'attendance', member.activeAttendanceId);
          const activeSnap = await transaction.get(activeRef);
          if (activeSnap.exists()) {
            const activeData = activeSnap.data() as AttendanceRecord;
            if (getEffectiveAttendanceStatus(activeData, today) === 'checked_in') {
              throw new Error(
                `${member.fullName} is already checked in (since ${formatTimeInTimezone(activeData.checkInTime, timeZone)}). Please check out first.`
              );
            }
          }
        }

        const newAttRef = doc(colRef);
        const newRecord: Omit<AttendanceRecord, 'id'> = {
          gymId,
          memberId,
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          checkInTime: nowIso,
          status: 'checked_in',
          date: today,
          membershipStatus: member.status || 'active',
          checkedInBy,
          updatedAt: nowIso,
        };

        transaction.set(newAttRef, newRecord);
        transaction.update(memberDocRef, {
          activeAttendanceId: newAttRef.id,
          updatedAt: nowIso,
        });

        return { id: newAttRef.id, ...newRecord };
      });
    } finally {
      activeOperationLocks.delete(lockKey);
    }
  },

  async checkOut(
    gymId: string,
    memberId: string,
    checkedOutBy: string,
    attendanceId?: string,
    timeZone?: string
  ): Promise<AttendanceRecord> {
    if (!gymId || !memberId) {
      throw new Error('Gym and member identifiers are required.');
    }

    const lockKey = acquireLock(gymId, memberId);
    try {
      if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
        return demoStore.checkOut(gymId, memberId, checkedOutBy, attendanceId, timeZone);
      }

      const firestore = db;
      const nowIso = new Date().toISOString();
      const today = getDateStringInTimezone(nowIso, timeZone);
      const colRef = collection(firestore, 'gyms', gymId, 'attendance');

      let resolvedAttendanceId = attendanceId;
      if (!resolvedAttendanceId) {
        const memberAttSnap = await getDocs(query(colRef, where('memberId', '==', memberId)));
        const activeRec = memberAttSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord))
          .find((r) => getEffectiveAttendanceStatus(r, today) === 'checked_in');
        resolvedAttendanceId = activeRec?.id;
      }

      const memberDocRef = doc(firestore, 'gyms', gymId, 'members', memberId);

      // Atomic Firestore transaction to close active session and release member lock
      return await runTransaction(firestore, async (transaction) => {
        const memberSnap = await transaction.get(memberDocRef);
        if (!memberSnap.exists()) {
          throw new Error('Member record not found in assigned gym.');
        }
        const member = memberSnap.data();

        const targetAttId = resolvedAttendanceId || member.activeAttendanceId;
        if (!targetAttId) {
          throw new Error('No active check-in session found for this member.');
        }

        const attRef = doc(firestore, 'gyms', gymId, 'attendance', targetAttId);
        const attSnap = await transaction.get(attRef);
        if (!attSnap.exists()) {
          throw new Error('Active attendance session not found.');
        }

        const attData = attSnap.data() as Omit<AttendanceRecord, 'id'>;
        if (attData.gymId !== gymId || attData.memberId !== memberId) {
          throw new Error('Unauthorized attendance record access.');
        }

        if (getEffectiveAttendanceStatus(attData, today) === 'checked_out') {
          throw new Error('Member has already checked out of this session.');
        }

        const durationMinutes = calculateDurationMinutes(attData.checkInTime, nowIso);
        const updates = {
          checkOutTime: nowIso,
          durationMinutes,
          status: 'checked_out' as const,
          checkedOutBy,
          updatedAt: nowIso,
        };

        transaction.update(attRef, updates);
        transaction.update(memberDocRef, {
          activeAttendanceId: null,
          updatedAt: nowIso,
        });

        return {
          id: attSnap.id,
          ...attData,
          ...updates,
        };
      });
    } finally {
      activeOperationLocks.delete(lockKey);
    }
  },
};
