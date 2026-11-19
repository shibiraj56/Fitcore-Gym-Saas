import { Member } from '../types/member';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { notifyDataChanged } from './appNotificationService';
import { collection, doc, getDocs, getDoc, updateDoc, deleteDoc, runTransaction } from 'firebase/firestore';
import { sanitizeFirestoreData, normalizeMemberPayload } from '../utils/firestoreSanitizer';
import { getTodayDateStr } from '../utils/formatters';

declare const require: any;

async function syncMemberRecord(member: Member, isDelete = false): Promise<void> {
  // In Node.js environment (e.g. tests and scripts), synchronize directly with server data store
  try {
    const globalObj = globalThis as any;
    const proc = globalObj?.process;
    if (typeof proc !== 'undefined' && proc.versions && proc.versions.node) {
      let ds: any = null;

      // 1. Try require (available in Node CJS and jiti)
      try {
        if (typeof require !== 'undefined') {
          ds = require('../../server/dataStore.js');
        }
      } catch {}

      // 2. Try global require
      if (!ds) {
        try {
          const req = globalObj?.require;
          if (typeof req === 'function') {
            ds = req('../../server/dataStore.js');
          }
        } catch {}
      }

      if (ds) {
        if (isDelete) {
          if (typeof ds.deleteDemoMember === 'function') {
            ds.deleteDemoMember(member.gymId, member.id || member.memberNumber);
          }
        } else {
          if (typeof ds.addDemoMember === 'function') {
            ds.addDemoMember(member);
          } else if (typeof ds.addMember === 'function') {
            ds.addMember(member);
          }
        }
      }
    }
  } catch {}

  // In browser environment, synchronize with local dev server endpoint so Member Portal lookup discovers the member
  try {
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      await fetch('/api/portal/sync-demo-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isDelete ? { ...member, deleted: true } : member),
      }).catch(() => {});
    }
  } catch {}
}

function shouldUseDemoStore(): boolean {
  if (!isFirebaseConfigured || !db) return true;
  if (isDemoSessionActive()) return true;
  // If running in a Node.js process without a live Firestore connection / emulator
  const proc = (globalThis as any)?.process;
  if (typeof proc !== 'undefined' && proc.versions && proc.versions.node && !proc.env?.FIRESTORE_EMULATOR_HOST) {
    return true;
  }
  return false;
}

export const memberService = {
  async getMembers(gymId: string): Promise<Member[]> {
    if (shouldUseDemoStore() || !db) {
      return demoStore.getMembers(gymId);
    }
    const colRef = collection(db, 'gyms', gymId, 'members');
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Member));
  },

  async getMember(gymId: string, memberId: string): Promise<Member | undefined> {
    if (shouldUseDemoStore() || !db) {
      return demoStore.getMember(gymId, memberId);
    }
    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return undefined;
    return { id: snap.id, ...snap.data() } as Member;
  },

  async addMember(
    gymId: string,
    data: Omit<Member, 'id' | 'gymId' | 'createdAt'> & { memberNumber: string }
  ): Promise<Member> {
    const rawMemberNumber = data.memberNumber?.trim();
    if (!rawMemberNumber) {
      throw new Error('Member ID is required.');
    }

    // Validate and format joining date (defaults to today; past dates allowed, future dates rejected)
    const today = getTodayDateStr();
    const cleanJoinDate = data.joinDate ? String(data.joinDate).trim().split('T')[0] : today;
    if (cleanJoinDate > today) {
      throw new Error('Joining date cannot be in the future.');
    }

    // Normalize payload to safely strip undefined or blank optional fields (email, notes, etc.)
    const normalizedData = normalizeMemberPayload({
      ...data,
      joinDate: cleanJoinDate,
    });

    if (shouldUseDemoStore() || !db) {
      const added = demoStore.addMember(gymId, { ...normalizedData, memberNumber: rawMemberNumber });
      await syncMemberRecord(added);
      notifyDataChanged();
      return added;
    }

    // 1. Tenant-scoped pre-check for duplicate Member ID within this gym
    const colRef = collection(db, 'gyms', gymId, 'members');
    const existingSnap = await getDocs(colRef);
    const isDuplicate = existingSnap.docs.some((d) => {
      const num = (d.data() as Member).memberNumber;
      return typeof num === 'string' && num.trim().toLowerCase() === rawMemberNumber.toLowerCase();
    });

    if (isDuplicate) {
      throw new Error(`A member with ID "${rawMemberNumber}" already exists in this gym.`);
    }

    // 2. Deterministic document reference for transaction-level concurrency control
    const sanitizedKey = encodeURIComponent(rawMemberNumber.toUpperCase()).replace(/%/g, '_');
    const docId = `mem_${sanitizedKey}`;
    const docRef = doc(db, 'gyms', gymId, 'members', docId);

    // Sanitize data before calling transaction.set() so no undefined fields ever reach Firestore
    const newMemberData: Omit<Member, 'id'> = sanitizeFirestoreData({
      ...normalizedData,
      gymId,
      memberNumber: rawMemberNumber, // Preserve exact user input
      createdAt: new Date().toISOString(),
    });

    // 3. Atomic transaction write to guarantee uniqueness and prevent race conditions
    await runTransaction(db, async (transaction) => {
      const existingDoc = await transaction.get(docRef);
      if (existingDoc.exists()) {
        throw new Error(`A member with ID "${rawMemberNumber}" already exists in this gym.`);
      }
      transaction.set(docRef, newMemberData);
    });

    const createdMember = { id: docRef.id, ...newMemberData } as Member;
    await syncMemberRecord(createdMember);
    notifyDataChanged();
    return createdMember;
  },

  async updateMember(gymId: string, memberId: string, updates: Partial<Member>): Promise<Member> {
    if (updates.joinDate !== undefined) {
      const today = getTodayDateStr();
      const cleanJoinDate = String(updates.joinDate).trim().split('T')[0];
      if (!cleanJoinDate) {
        throw new Error('Joining date is required.');
      }
      if (cleanJoinDate > today) {
        throw new Error('Joining date cannot be in the future.');
      }
      updates = { ...updates, joinDate: cleanJoinDate };
    }

    const normalizedUpdates = normalizeMemberPayload(updates, { isUpdate: true });

    if (shouldUseDemoStore() || !db) {
      const updated = demoStore.updateMember(gymId, memberId, normalizedUpdates);
      await syncMemberRecord(updated);
      return updated;
    }

    // Prevent overwriting protected fields
    const safeUpdates = { ...normalizedUpdates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.memberNumber;
    delete safeUpdates.createdAt;

    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    const sanitizedUpdates = sanitizeFirestoreData({
      ...safeUpdates,
      updatedAt: new Date().toISOString(),
    });
    await updateDoc(docRef, sanitizedUpdates);
    const updated = await this.getMember(gymId, memberId);
    if (!updated) throw new Error('Member record not found after update.');
    await syncMemberRecord(updated);
    return updated;
  },

  async deleteMember(gymId: string, memberId: string): Promise<void> {
    if (shouldUseDemoStore() || !db) {
      const existing = demoStore.getMember(gymId, memberId);
      demoStore.deleteMember(gymId, memberId);
      if (existing) {
        await syncMemberRecord(existing, true);
      }
      return;
    }
    const existing = await this.getMember(gymId, memberId);
    const docRef = doc(db, 'gyms', gymId, 'members', memberId);
    await deleteDoc(docRef);
    if (existing) {
      await syncMemberRecord(existing, true);
    }
  },
};
