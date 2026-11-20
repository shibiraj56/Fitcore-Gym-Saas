import { Payment, PaymentMethod } from '../types/finance';
import { demoStore } from '../data/demoStore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { isDemoSessionActive } from '../utils/demoMode';
import { collection, getDocs, addDoc, doc, getDoc } from 'firebase/firestore';
import { sanitizeFirestoreData, normalizePaymentPayload } from '../utils/firestoreSanitizer';
import { calculateEndDate, getTodayDateStr } from '../utils/formatters';
import { memberService } from './memberService';
import { membershipService } from './membershipService';
import { notifyDataChanged } from './appNotificationService';

export const paymentService = {
  async getPayments(gymId: string): Promise<Payment[]> {
    const todayStr = getTodayDateStr();
    let rawList: Payment[] = [];

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      rawList = demoStore.getPayments(gymId);
    } else {
      const colRef = collection(db, 'gyms', gymId, 'payments');
      const snap = await getDocs(colRef);
      rawList = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Payment));
    }

    // Automatically correct payments whose date was mistakenly set in the future during plan renewals
    return rawList.map((p) => {
      if (p.date && p.date > todayStr) {
        const validDate = p.createdAt ? p.createdAt.split('T')[0] : todayStr;
        return {
          ...p,
          date: validDate <= todayStr ? validDate : todayStr,
        };
      }
      return p;
    });
  },

  async recordPayment(
    gymId: string,
    data: Omit<Payment, 'id' | 'gymId' | 'receiptNumber' | 'createdAt'>
  ): Promise<Payment> {
    // 1. Validate tenant ID
    if (!gymId || typeof gymId !== 'string' || !gymId.trim()) {
      throw new Error('Gym tenant ID is required to record a payment.');
    }
    const cleanGymId = gymId.trim();

    // 2. Validate amount
    const numAmount = Number(data.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw new Error(`Invalid payment amount: "${data.amount}". Amount must be a positive number greater than 0.`);
    }

    // 3. Validate payment method
    const validMethods: PaymentMethod[] = ['cash', 'upi', 'card', 'bank_transfer'];
    if (!data.paymentMethod || !validMethods.includes(data.paymentMethod)) {
      throw new Error(`Invalid payment method: "${data.paymentMethod}". Allowed methods are ${validMethods.join(', ')}.`);
    }

    // 4. Validate member ID and required strings
    if (!data.memberId || typeof data.memberId !== 'string' || !data.memberId.trim()) {
      throw new Error('Member ID is required to record a payment.');
    }
    const cleanMemberId = data.memberId.trim();

    // 5. Cross-tenant member verification
    const member = await memberService.getMember(cleanGymId, cleanMemberId);
    if (!member) {
      throw new Error(`Cross-tenant violation: Member "${data.memberId}" does not belong to gym tenant "${cleanGymId}".`);
    }

    // 6. Normalize & sanitize payload to prevent "Unsupported field value: undefined"
    const normalizedData = normalizePaymentPayload({
      ...data,
      amount: numAmount,
      memberId: cleanMemberId,
    });

    // 7. Check for duplicate submission by transactionReference (Idempotency on retries)
    const txRef = normalizedData.transactionReference?.trim().toLowerCase();
    if (txRef) {
      const existingPayments = await this.getPayments(cleanGymId);
      const existing = existingPayments.find(
        (p) =>
          p.transactionReference &&
          p.transactionReference.trim().toLowerCase() === txRef
      );
      if (existing) {
        console.warn(
          `[PaymentService] Duplicate payment submission detected for reference "${normalizedData.transactionReference}". Returning existing transaction ${existing.receiptNumber}.`
        );
        return existing;
      }
    }

    // 8. Membership Linkage & Lifecycle Synchronization
    try {
      const existingMemberships = await membershipService.getMemberships(cleanGymId);
      const memberMemberships = existingMemberships.filter(
        (m) => m.memberId === cleanMemberId && m.status !== 'cancelled'
      );

      if (normalizedData.membershipId) {
        // Explicit membership provided: update paidAmount and paymentStatus directly on the record
        const targetMbr = existingMemberships.find((m) => m.id === normalizedData.membershipId);
        if (targetMbr) {
          const updatedPaid = (targetMbr.paidAmount || 0) + numAmount;
          const updatedStatus = updatedPaid >= targetMbr.price ? 'paid' : (updatedPaid > 0 ? 'partial' : 'unpaid');
          await membershipService.updateMembership(cleanGymId, targetMbr.id, {
            paidAmount: updatedPaid,
            paymentStatus: updatedStatus,
          });
        }
      } else if (memberMemberships.length > 0) {
        // Membership already exists for member: link to the active/pending one, do NOT create duplicate
        const targetMbr =
          memberMemberships.find((m) => m.paymentStatus !== 'paid') ||
          memberMemberships[0];

        normalizedData.membershipId = targetMbr.id;
        if (!normalizedData.planName && targetMbr.planName) {
          normalizedData.planName = targetMbr.planName;
        }

        const updatedPaid = (targetMbr.paidAmount || 0) + numAmount;
        const updatedStatus = updatedPaid >= targetMbr.price ? 'paid' : (updatedPaid > 0 ? 'partial' : 'unpaid');
        await membershipService.updateMembership(cleanGymId, targetMbr.id, {
          paidAmount: updatedPaid,
          paymentStatus: updatedStatus,
        });
      } else if (member.activePlanId || normalizedData.planName) {
        // Member has an assigned plan on profile but no membership record exists yet:
        // Safely activate the plan and create the initial membership record linked to this payment!
        const planName = normalizedData.planName || member.activePlanName || 'Standard Package';
        const planId = member.activePlanId || 'plan-standard';
        const startDate = normalizedData.date || new Date().toISOString().split('T')[0];
        const endDate = member.planExpiryDate || calculateEndDate(startDate, 30);
        const price = numAmount;

        const newMbr = await membershipService.assignMembership(cleanGymId, {
          memberId: cleanMemberId,
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          planId,
          planName,
          startDate,
          endDate,
          price,
          paidAmount: numAmount,
          status: 'active',
          paymentStatus: 'paid',
        });

        normalizedData.membershipId = newMbr.id;
        console.log(`[PaymentService] Activated membership ${newMbr.id} for member ${cleanMemberId} on payment recording.`);
      }
    } catch (membershipSyncErr) {
      console.warn(`[PaymentService Diagnostic] Membership synchronization note: ${membershipSyncErr}`);
    }

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const added = demoStore.addPayment(cleanGymId, normalizedData);
      notifyDataChanged();
      return added;
    }

    // Safe diagnostic log before Firestore write
    console.log(`[PaymentService] Recording payment for gym "${cleanGymId}", member "${normalizedData.memberId}", amount: ${numAmount}, method: ${normalizedData.paymentMethod}`);

    // Load gym metadata for receipt prefix
    let receiptPrefix = 'REC';
    try {
      const gymDoc = await getDoc(doc(db, 'gyms', cleanGymId));
      if (gymDoc.exists()) {
        receiptPrefix = gymDoc.data().receiptPrefix || 'REC';
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[PaymentService Diagnostic] Could not fetch gym receiptPrefix: ${msg}. Using fallback "REC".`);
    }

    const currentPayments = await this.getPayments(cleanGymId);
    const seq = String(currentPayments.length + 1).padStart(4, '0');
    const year = new Date().getFullYear();
    const receiptNumber = `${receiptPrefix}-${year}-${seq}`;

    const newPayment: Omit<Payment, 'id'> = sanitizeFirestoreData({
      ...normalizedData,
      gymId: cleanGymId,
      receiptNumber,
      createdAt: new Date().toISOString(),
    });

    try {
      const colRef = collection(db, 'gyms', cleanGymId, 'payments');
      const docRef = await addDoc(colRef, newPayment);
      console.log(`[PaymentService] Successfully created payment document ${docRef.id} with receipt ${receiptNumber}`);
      notifyDataChanged();
      return { id: docRef.id, ...newPayment };
    } catch (err: unknown) {
      const errCode = (err as any)?.code || 'UNKNOWN';
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[PaymentService Error] Failed to persist payment to Firestore in gym "${cleanGymId}": [${errCode}] ${errMsg}`);
      throw err;
    }
  },
};
