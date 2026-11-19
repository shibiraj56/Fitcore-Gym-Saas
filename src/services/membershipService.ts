import { MemberMembership } from '../types/membership';
import { PaymentMethod, Payment } from '../types/finance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, addDoc, getDocs, doc, updateDoc } from 'firebase/firestore';
import { sanitizeFirestoreData, normalizeMembershipPayload } from '../utils/firestoreSanitizer';
import { calculateEndDate, getNextDayDateStr, getTodayDateStr } from '../utils/formatters';
import { memberService } from './memberService';
import { paymentService } from './paymentService';
import { notificationService } from './notificationService';
import { notifyDataChanged } from './appNotificationService';

export const membershipService = {
  async getMemberships(gymId: string): Promise<MemberMembership[]> {
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      return [];
    }
    const cleanGymId = gymId.trim();

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getMemberships(cleanGymId);
    }
    try {
      const colRef = collection(db, 'gyms', cleanGymId, 'memberships');
      const snap = await getDocs(colRef);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MemberMembership));
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to fetch memberships for gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },

  async assignMembership(
    gymId: string,
    data: Omit<MemberMembership, 'id' | 'gymId' | 'createdAt'>
  ): Promise<MemberMembership> {
    // 1. Validate tenant ID
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to assign a membership.');
    }
    const cleanGymId = gymId.trim();

    // 2. Validate member ID
    if (!data.memberId || typeof data.memberId !== 'string' || !data.memberId.trim()) {
      throw new Error('Member ID is required to assign a membership.');
    }
    const cleanMemberId = data.memberId.trim();

    // 3. Cross-tenant member verification
    const member = await memberService.getMember(cleanGymId, cleanMemberId);
    if (!member) {
      throw new Error(`Cross-tenant violation: Member "${cleanMemberId}" does not belong to gym tenant "${cleanGymId}".`);
    }

    // 4. Duplicate prevention & Idempotency check:
    const existingMemberships = await this.getMemberships(cleanGymId);
    const duplicate = existingMemberships.find(
      (m) =>
        m.memberId === cleanMemberId &&
        m.planId === data.planId &&
        m.startDate === data.startDate &&
        m.status !== 'cancelled'
    );
    if (duplicate) {
      console.warn(`[MembershipService] Returning existing membership "${duplicate.id}" for member "${cleanMemberId}" on plan "${data.planId}".`);
      return duplicate;
    }

    // 5. Carry Forward / Extend Logic:
    // Check if the member already has active subscription(s) in this gym
    const todayStr = getTodayDateStr();
    const activeMemberships = existingMemberships.filter(
      (m) => m.memberId === cleanMemberId && m.status === 'active'
    );
    const currentActive = activeMemberships.sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''))[0];

    let effectiveStartDate = data.startDate;
    let effectiveEndDate = data.endDate;

    if (currentActive && currentActive.endDate && currentActive.endDate >= todayStr) {
      // Current active plan has remaining days! Carry forward by setting new plan start date to day after expiry
      const nextDayStr = getNextDayDateStr(currentActive.endDate);
      if (!data.startDate || data.startDate <= currentActive.endDate) {
        effectiveStartDate = nextDayStr;
        let durationDays = 30;
        try {
          const startParts = (data.startDate || '').split('-').map(Number);
          const endParts = (data.endDate || '').split('-').map(Number);
          if (startParts.length === 3 && endParts.length === 3) {
            const s = new Date(Date.UTC(startParts[0], startParts[1] - 1, startParts[2]));
            const e = new Date(Date.UTC(endParts[0], endParts[1] - 1, endParts[2]));
            const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
            if (diff > 0) durationDays = diff;
          }
        } catch {}
        effectiveEndDate = calculateEndDate(effectiveStartDate, durationDays);
      }
    }

    // 6. Transition/Archive prior active plan(s) so only ONE active subscription row exists per member
    if (activeMemberships.length > 0) {
      const transitionStatus = currentActive?.planId === data.planId ? 'renewed' : 'superseded';
      for (const oldMbr of activeMemberships) {
        try {
          await this.updateMembership(cleanGymId, oldMbr.id, {
            status: transitionStatus,
          });
        } catch (archiveErr) {
          console.warn(`[MembershipService] Failed to archive prior membership ${oldMbr.id}:`, archiveErr);
        }
      }
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const assigned = demoStore.assignMembership(cleanGymId, {
        ...data,
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
        memberId: cleanMemberId,
        memberName: data.memberName || member.fullName,
        memberNumber: data.memberNumber || member.memberNumber,
      });
      notifyDataChanged();
      return assigned;
    }

    // 7. Normalize & sanitize payload to prevent "Unsupported field value: undefined"
    const normalizedData = normalizeMembershipPayload({
      ...data,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
      status: 'active',
      memberId: cleanMemberId,
      memberName: data.memberName || member.fullName,
      memberNumber: data.memberNumber || member.memberNumber,
    });

    const mbrData = sanitizeFirestoreData({
      ...normalizedData,
      gymId: cleanGymId,
      createdAt: new Date().toISOString(),
    });

    try {
      const colRef = collection(db, 'gyms', cleanGymId, 'memberships');
      const docRef = await addDoc(colRef, mbrData);
      console.log(`[MembershipService] Successfully created membership ${docRef.id} for member ${cleanMemberId} in gym ${cleanGymId}`);

      // Synchronize member document active plan and expiration date
      try {
        await memberService.updateMember(cleanGymId, cleanMemberId, {
          activePlanId: data.planId,
          activePlanName: data.planName,
          planExpiryDate: effectiveEndDate,
          status: 'active',
        });
      } catch (syncErr) {
        console.warn(`[MembershipService Diagnostic] Could not update member document plan fields: ${syncErr}`);
      }

      notifyDataChanged();
      return { id: docRef.id, ...mbrData } as MemberMembership;
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to persist membership in gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },

  async collectPayment(
    gymId: string,
    params: {
      membershipId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      date?: string;
      transactionReference?: string;
      notes?: string;
      recordedBy?: string;
    }
  ): Promise<{ membership: MemberMembership; payment: Payment }> {
    if (!gymId || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to collect payment.');
    }
    const cleanGymId = gymId.trim();

    if (!params.membershipId || !params.membershipId.trim()) {
      throw new Error('Membership ID is required.');
    }
    const cleanMembershipId = params.membershipId.trim();

    const numAmount = Number(params.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error('Valid payment amount greater than 0 is required.');
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const res = demoStore.collectPayment(cleanGymId, params);
      notifyDataChanged();
      return res;
    }

    const memberships = await this.getMemberships(cleanGymId);
    const targetMbr = memberships.find((m) => m.id === cleanMembershipId);
    if (!targetMbr) {
      throw new Error(`Membership "${cleanMembershipId}" not found in gym "${cleanGymId}".`);
    }

    const currentPaid = targetMbr.paidAmount || 0;
    const newPaid = currentPaid + numAmount;
    const isFullyPaid = newPaid >= targetMbr.price;
    const newPaymentStatus: 'paid' | 'partial' | 'unpaid' = isFullyPaid
      ? 'paid'
      : newPaid > 0
      ? 'partial'
      : 'unpaid';

    // 1. Record the payment transaction in the Payments history (immutable accounting entry)
    const payment = await paymentService.recordPayment(cleanGymId, {
      memberId: targetMbr.memberId,
      memberName: targetMbr.memberName,
      memberNumber: targetMbr.memberNumber,
      membershipId: targetMbr.id,
      planName: targetMbr.planName,
      amount: numAmount,
      paymentMethod: params.paymentMethod || 'upi',
      status: 'paid',
      date: params.date || getTodayDateStr(),
      transactionReference:
        params.transactionReference ||
        `${(params.paymentMethod || 'UPI').toUpperCase()}-COLLECT-${Date.now().toString().slice(-6)}`,
      recordedBy: params.recordedBy || 'Front Desk',
      notes: params.notes || `Bill collection for ${targetMbr.planName}`,
    });

    // 2. Explicitly update the existing membership record
    const updatedMbr = await this.updateMembership(cleanGymId, targetMbr.id, {
      paidAmount: newPaid,
      paymentStatus: newPaymentStatus,
    });

    // 3. Trigger WhatsApp verified receipt notification
    try {
      notificationService.triggerInvoiceReceipt({
        gymId: cleanGymId,
        memberId: targetMbr.memberId,
        receiptNumber: payment.receiptNumber,
        amount: numAmount,
        paymentMethod: params.paymentMethod || 'upi',
        planName: targetMbr.planName,
      });
    } catch (e) {
      console.warn('[MembershipService] WhatsApp invoice notification deferred:', e);
    }

    notifyDataChanged();
    return { membership: updatedMbr, payment };
  },

  async updateMembership(
    gymId: string,
    membershipId: string,
    updates: Partial<MemberMembership>
  ): Promise<MemberMembership> {
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to update a membership.');
    }
    const cleanGymId = gymId.trim();

    if (!membershipId || typeof membershipId !== 'string' || !membershipId.trim()) {
      throw new Error('Membership ID is required.');
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.updateMembership(cleanGymId, membershipId, updates);
    }

    // Protect immutable keys per Firestore rules
    const safeUpdates: Record<string, any> = { ...updates };
    delete safeUpdates.id;
    delete safeUpdates.gymId;
    delete safeUpdates.createdAt;

    const sanitizedUpdates = sanitizeFirestoreData({
      ...safeUpdates,
      updatedAt: new Date().toISOString(),
    });

    try {
      const docRef = doc(db, 'gyms', cleanGymId, 'memberships', membershipId);
      await updateDoc(docRef, sanitizedUpdates);
      const allMemberships = await this.getMemberships(cleanGymId);
      const updated = allMemberships.find((m) => m.id === membershipId);
      if (!updated) {
        throw new Error(`Membership "${membershipId}" not found after update.`);
      }
      return updated;
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[MembershipService Error] Failed to update membership "${membershipId}" in gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },
};
