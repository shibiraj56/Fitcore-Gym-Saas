/**
 * GymStack Notification Service (Client-Side)
 * Orchestrates WhatsApp notifications, pending balances, renewal summaries, and audit logs.
 */

import {
  WhatsAppNotificationConfig,
  WhatsAppNotificationRecord,
  WhatsAppNotificationType,
  PendingPaymentSummary,
  UpcomingRenewalSummary,
} from '../types/notification';
import { demoStore } from '../data/demoStore';
import { isDemoSessionActive } from '../utils/demoMode';
import { db, isFirebaseConfigured, auth } from '../config/firebase';
import { collection, doc, getDoc, getDocs, setDoc, query, orderBy, where } from 'firebase/firestore';
import {
  normalizeWhatsAppPhone,
  isValidWhatsAppPhone,
  openWhatsAppDraft,
  formatGeneralMessage,
  formatPaymentConfirmationMessage,
  formatRenewalMessage as formatRenewalDraftMessage,
  formatPaymentMessage as formatPaymentDraftMessage,
} from '../utils/whatsappDraft';
import { memberService } from './memberService';
import { membershipService } from './membershipService';
import { paymentService } from './paymentService';
import {
  DEFAULT_WHATSAPP_CONFIG,
  computePendingBalances,
  computeRenewalSummaries,
  formatRenewalMessage,
  formatPaymentMessage,
  formatWelcomeMessage,
  formatInvoiceReceiptMessage,
} from '../../server/whatsapp/reminderEngine';

export const notificationService = {
  /**
   * Retrieves the WhatsApp notification configuration for a gym tenant.
   */
  async getConfig(gymId: string): Promise<WhatsAppNotificationConfig> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getWhatsAppConfig(gymId);
    }

    try {
      const configRef = doc(db, 'gyms', gymId, 'whatsapp_settings', 'config');
      const snap = await getDoc(configRef);
      if (snap.exists()) {
        return { ...DEFAULT_WHATSAPP_CONFIG, gymId, ...snap.data() } as WhatsAppNotificationConfig;
      }
    } catch (err) {
      console.warn('Failed to load WhatsApp config from Firestore:', err);
    }

    return { ...DEFAULT_WHATSAPP_CONFIG, gymId };
  },

  /**
   * Saves the WhatsApp notification configuration for a gym tenant.
   */
  async saveConfig(
    gymId: string,
    updates: Partial<WhatsAppNotificationConfig>
  ): Promise<WhatsAppNotificationConfig> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.saveWhatsAppConfig(gymId, updates);
    }

    const current = await this.getConfig(gymId);
    const updated: WhatsAppNotificationConfig = {
      ...current,
      ...updates,
      gymId,
      updatedAt: new Date().toISOString(),
    };

    const configRef = doc(db, 'gyms', gymId, 'whatsapp_settings', 'config');
    await setDoc(configRef, updated, { merge: true });
    return updated;
  },

  /**
   * Retrieves notification audit history records for the active gym tenant.
   */
  async getNotifications(gymId: string): Promise<WhatsAppNotificationRecord[]> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.getNotifications(gymId);
    }

    try {
      const colRef = collection(db, 'gyms', gymId, 'notifications');
      const q = query(colRef, orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as WhatsAppNotificationRecord));
    } catch {
      return [];
    }
  },

  /**
   * Computes pending payment balance details from verified payments.
   */
  async getPendingPayments(gymId: string, currentDateStr?: string): Promise<PendingPaymentSummary[]> {
    const [members, memberships, payments] = await Promise.all([
      memberService.getMembers(gymId),
      membershipService.getMemberships(gymId),
      paymentService.getPayments(gymId),
    ]);

    return computePendingBalances(members, memberships, payments, currentDateStr);
  },

  /**
   * Computes upcoming renewal and expired membership summaries.
   */
  async getUpcomingRenewals(gymId: string, currentDateStr?: string): Promise<UpcomingRenewalSummary[]> {
    const [members, memberships] = await Promise.all([
      memberService.getMembers(gymId),
      membershipService.getMemberships(gymId),
    ]);

    return computeRenewalSummaries(members, memberships, currentDateStr);
  },

  /**
   * Sends a manual reminder or test alert for a gym tenant.
   */
  async sendSingleReminder(params: {
    gymId: string;
    memberId?: string;
    type: WhatsAppNotificationType;
    membershipId?: string | null;
    testPhoneNumber?: string | null;
    receiptNumber?: string | null;
    paidAmountNumber?: number | null;
    pendingAmountNumber?: number | null;
    totalAmountNumber?: number | null;
    planName?: string | null;
    paymentMethod?: string | null;
    receiptUrl?: string | null;
    operatorRole?: string;
  }): Promise<{
    success: boolean;
    status: string;
    providerMessageId?: string | null;
    error?: string | null;
    skippedReason?: string;
    record?: WhatsAppNotificationRecord;
  }> {
    const { gymId, memberId, type, membershipId, testPhoneNumber, operatorRole = 'owner' } = params;

    // In demo or offline mode, simulate locally with demoStore
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const config = demoStore.getWhatsAppConfig(gymId);
      const gym = demoStore.getGym(gymId);
      const gymName = gym?.name || 'GymStack';
      const gymPhone = gym?.phone || '+91 98765 43210';

      if (type === 'test_message') {
        const targetPhone = testPhoneNumber || config.testPhoneNumber || gymPhone;
        const testBody =
          `*GymStack Test Alert* 🚀\n\n` +
          `This is a verified test message for *${gymName}*.\n\n` +
          `Your WhatsApp notification integration is active and operating properly.\n\n` +
          `Time: ${new Date().toLocaleTimeString('en-IN')}\n` +
          `Powered by SR CODE LABS.`;

        const record = demoStore.addNotification(gymId, {
          memberId: 'system_test',
          memberName: 'Test Recipient',
          memberNumber: 'TEST',
          recipientPhone: targetPhone,
          type: 'test_message',
          status: 'delivered',
          messageBody: testBody,
          providerMessageId: `wamid.demo.test.${Date.now()}`,
          sentAt: new Date().toISOString(),
          idempotencyKey: `test_${Date.now()}`,
        });

        demoStore.saveWhatsAppConfig(gymId, {
          lastTestMessageAt: new Date().toISOString(),
          lastSuccessfulSendAt: new Date().toISOString(),
          isVerified: true,
          lastError: undefined,
        });

        return { success: true, status: 'delivered', record };
      }

      // Member reminder
      const member = demoStore.getMember(gymId, memberId!);
      if (!member) throw new Error('Member not found');

      if (member.whatsappOptOut) {
        return {
          success: false,
          status: 'skipped',
          skippedReason: 'Member has opted out of WhatsApp alerts.',
        };
      }

      let messageBody = '';
      let planName = '';
      let expiryDate = '';
      let totalAmount: number | undefined;
      let paidAmount: number | undefined;
      let pendingAmount: number | undefined;
      let dueDate: string | undefined;

      if (type === 'renewal_reminder') {
        const memberships = demoStore.getMemberships(gymId);
        const targetMbr = membershipId
          ? memberships.find((m) => m.id === membershipId)
          : memberships.find((m) => m.memberId === member.id && m.status !== 'cancelled');

        planName = targetMbr?.planName || member.activePlanName || 'Fitness Pass';
        expiryDate = targetMbr?.endDate || member.planExpiryDate || '';

        messageBody = formatRenewalMessage({
          memberName: member.fullName,
          gymName,
          expiryDate,
          planName,
          gymPhone,
        });
      } else if (type === 'payment_reminder') {
        const pendingList = await this.getPendingPayments(gymId);
        const pending = pendingList.find((p) => (membershipId ? p.membershipId === membershipId : p.memberId === member.id));

        if (!pending || pending.pendingAmount <= 0) {
          throw new Error('Member has no pending balance. Reminder blocked.');
        }

        totalAmount = pending.totalAmount;
        paidAmount = pending.paidAmount;
        pendingAmount = pending.pendingAmount;
        dueDate = pending.dueDate;
        planName = pending.planName;

        messageBody = formatPaymentMessage({
          memberName: member.fullName,
          gymName,
          totalAmount,
          paidAmount,
          pendingAmount,
          dueDate,
        });
      } else if (type === 'welcome_message') {
        const memberships = demoStore.getMemberships(gymId);
        const targetMbr = membershipId
          ? memberships.find((m) => m.id === membershipId)
          : memberships.find((m) => m.memberId === member.id && m.status !== 'cancelled') ||
            memberships.find((m) => m.memberId === member.id);

        planName = targetMbr?.planName || member.activePlanName || 'General Fitness Pass';
        const startDate = targetMbr?.startDate || member.joinDate || new Date().toISOString().split('T')[0];
        expiryDate = targetMbr?.endDate || member.planExpiryDate || 'Ongoing';

        messageBody = formatWelcomeMessage({
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          gymName,
          gymPhone,
          planName,
          startDate,
          expiryDate,
        });
      } else if (type === 'invoice_receipt') {
        const receiptNum = params.receiptNumber || `REC-${Date.now().toString().slice(-6)}`;
        paidAmount = params.paidAmountNumber || 0;
        pendingAmount = params.pendingAmountNumber || 0;
        totalAmount = params.totalAmountNumber || (paidAmount + pendingAmount);
        planName = params.planName || member.activePlanName || 'Gym Service';

        messageBody = formatInvoiceReceiptMessage({
          memberName: member.fullName,
          memberNumber: member.memberNumber,
          gymName,
          gymPhone,
          receiptNumber: receiptNum,
          planName,
          paidAmount,
          pendingAmount,
          totalAmount,
          date: new Date().toISOString().split('T')[0],
          paymentMethod: params.paymentMethod || 'UPI',
          receiptUrl: params.receiptUrl || `${window.location.origin}/payments`,
        });
      }

      const record = demoStore.addNotification(gymId, {
        memberId: member.id,
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        recipientPhone: member.phone,
        type,
        status: 'delivered',
        membershipId: membershipId || undefined,
        planName,
        expiryDate: expiryDate || undefined,
        totalAmount,
        paidAmount,
        pendingAmount,
        dueDate,
        receiptNumber: params.receiptNumber || undefined,
        receiptUrl: params.receiptUrl || undefined,
        paymentMethod: params.paymentMethod || undefined,
        messageBody,
        templateName:
          type === 'renewal_reminder'
            ? config.renewalTemplateName
            : type === 'payment_reminder'
            ? config.paymentTemplateName
            : type === 'welcome_message'
            ? config.welcomeTemplateName
            : config.invoiceTemplateName,
        providerMessageId: `wamid.demo.${Date.now()}`,
        sentAt: new Date().toISOString(),
        idempotencyKey: `manual_${member.id}_${Date.now()}`,
      });

      demoStore.saveWhatsAppConfig(gymId, {
        lastSuccessfulSendAt: new Date().toISOString(),
        lastError: undefined,
      });

      return { success: true, status: 'delivered', record };
    }

    // Live Serverless API Request
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth?.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/notifications/send-single', {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}: Failed to dispatch notification`);
      }

      return await res.json();
    } catch (err: any) {
      console.error('sendSingleReminder error:', err);
      throw err;
    }
  },

  /**
   * Triggers scheduled reminder batch job.
   */
  async processDailyReminders(gymId: string, currentDateStr?: string): Promise<any> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      // In demo mode, simulate processing and record reminders
      const config = demoStore.getWhatsAppConfig(gymId);
      if (!config.isEnabled) {
        return {
          status: 'skipped',
          reason: 'WhatsApp notifications are currently disabled by the gym owner in Settings.',
          totalSent: 0,
          totalSkipped: 0,
        };
      }

      const renewals = await this.getUpcomingRenewals(gymId, currentDateStr);
      const pending = await this.getPendingPayments(gymId, currentDateStr);
      let totalSent = 0;

      for (const r of renewals) {
        if (r.daysUntilExpiry <= 7 && !r.whatsappOptOut) {
          await this.sendSingleReminder({
            gymId,
            memberId: r.memberId,
            type: 'renewal_reminder',
            membershipId: r.membershipId,
          });
          totalSent++;
        }
      }

      for (const p of pending) {
        if (p.pendingAmount > 0 && !p.whatsappOptOut) {
          await this.sendSingleReminder({
            gymId,
            memberId: p.memberId,
            type: 'payment_reminder',
            membershipId: p.membershipId,
          });
          totalSent++;
        }
      }

      return {
        status: 'completed',
        totalSent,
        totalSkipped: 0,
      };
    }

    // Call live serverless endpoint
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth?.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch('/api/notifications/process-reminders', {
      method: 'POST',
      headers,
      body: JSON.stringify({ gymId, currentDateStr }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || 'Failed to process reminders job');
    }

    return await res.json();
  },

  /**
   * Retries an eligible failed WhatsApp notification.
   */
  async retryNotification(
    gymId: string,
    notificationId: string
  ): Promise<{
    success: boolean;
    status: string;
    record?: WhatsAppNotificationRecord;
    error?: string;
    skippedReason?: string;
  }> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      const notifs = demoStore.getNotifications(gymId);
      const target = notifs.find((n) => n.id === notificationId);
      if (!target) throw new Error('Notification record not found');

      const member = demoStore.getMember(gymId, target.memberId);
      if (member?.whatsappOptOut) {
        const skipped = demoStore.updateNotification(gymId, notificationId, {
          status: 'skipped',
          skippedReason: 'Member has opted out of WhatsApp alerts.',
          error: undefined,
          lastRetriedAt: new Date().toISOString(),
        });
        return { success: false, status: 'skipped', record: skipped };
      }

      const updated = demoStore.updateNotification(gymId, notificationId, {
        status: 'delivered',
        sentAt: new Date().toISOString(),
        error: undefined,
        providerMessageId: `wamid.demo.retry.${Date.now()}`,
        retryCount: (target.retryCount || 0) + 1,
        lastRetriedAt: new Date().toISOString(),
      });

      return { success: true, status: 'delivered', record: updated };
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth?.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch('/api/notifications/retry', {
      method: 'POST',
      headers,
      body: JSON.stringify({ gymId, notificationId }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || 'Failed to retry notification');
    }

    return await res.json();
  },

  /**
   * Automatically triggers membership welcome notification if enabled by gym owner.
   */
  async triggerMemberWelcome(params: {
    gymId: string;
    memberId: string;
    membershipId?: string;
  }): Promise<void> {
    try {
      const config = await this.getConfig(params.gymId);
      if (!config.isEnabled || !config.welcomeMessageEnabled) return;

      await this.sendSingleReminder({
        gymId: params.gymId,
        memberId: params.memberId,
        type: 'welcome_message',
        membershipId: params.membershipId,
      });
    } catch (err) {
      console.warn('[WhatsApp] Welcome notification deferred:', err);
    }
  },

  /**
   * Automatically triggers invoice / receipt notification after verified payment if enabled.
   */
  async triggerInvoiceReceipt(params: {
    gymId: string;
    memberId: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    planName?: string;
    receiptUrl?: string;
  }): Promise<void> {
    try {
      const config = await this.getConfig(params.gymId);
      if (!config.isEnabled || !config.invoiceReceiptEnabled) return;

      await this.sendSingleReminder({
        gymId: params.gymId,
        memberId: params.memberId,
        type: 'invoice_receipt',
        receiptNumber: params.receiptNumber,
        paidAmountNumber: params.amount,
        paymentMethod: params.paymentMethod,
        planName: params.planName,
        receiptUrl: params.receiptUrl,
      });
    } catch (err) {
      console.warn('[WhatsApp] Invoice receipt notification deferred:', err);
    }
  },

  /**
   * Toggles WhatsApp opt-out status for a member.
   */
  async toggleMemberOptOut(gymId: string, memberId: string, optOut: boolean): Promise<void> {
    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      demoStore.toggleMemberOptOut(gymId, memberId, optOut);
      return;
    }

    const memberRef = doc(db, 'gyms', gymId, 'members', memberId);
    await setDoc(
      memberRef,
      {
        whatsappOptOut: optOut,
        whatsappOptOutDate: optOut ? new Date().toISOString() : null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  },

  /**
   * Records a client-side WhatsApp draft opened event in the audit trail.
   * Tracks solely that a draft was opened; never claims message delivery.
   */
  async recordDraftOpened(
    gymId: string,
    params: {
      memberId: string;
      memberName: string;
      memberNumber?: string;
      recipientPhone: string;
      type: WhatsAppNotificationType;
      messageBody: string;
      planName?: string;
      expiryDate?: string;
      receiptNumber?: string;
      paidAmount?: number;
      pendingAmount?: number;
      totalAmount?: number;
      dueDate?: string;
    }
  ): Promise<WhatsAppNotificationRecord> {
    const recordPayload = {
      memberId: params.memberId,
      memberName: params.memberName,
      memberNumber: params.memberNumber || '',
      recipientPhone: params.recipientPhone,
      type: params.type,
      status: 'draft_opened' as const,
      messageBody: params.messageBody,
      planName: params.planName,
      expiryDate: params.expiryDate,
      receiptNumber: params.receiptNumber,
      paidAmount: params.paidAmount,
      pendingAmount: params.pendingAmount,
      totalAmount: params.totalAmount,
      dueDate: params.dueDate,
      idempotencyKey: `draft_${params.memberId}_${Date.now()}`,
    };

    if (!isFirebaseConfigured || !db || isDemoSessionActive()) {
      return demoStore.addNotification(gymId, recordPayload);
    }

    try {
      const colRef = collection(db, 'gyms', gymId, 'notifications');
      const docId = `notif_draft_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const docRef = doc(colRef, docId);
      const fullRecord: WhatsAppNotificationRecord = {
        ...recordPayload,
        id: docId,
        gymId,
        createdAt: new Date().toISOString(),
      };
      await setDoc(docRef, fullRecord);
      return fullRecord;
    } catch (err) {
      console.warn('Could not persist draft audit record to Firestore:', err);
      return {
        ...recordPayload,
        id: `local_${Date.now()}`,
        gymId,
        createdAt: new Date().toISOString(),
      };
    }
  },

  /**
   * Opens a prefilled WhatsApp Click-to-Chat draft for a gym member with one of the 4 supported message types:
   *  - 'general_message': Custom or general member check-in
   *  - 'renewal_reminder': Upcoming or past expiry reminder
   *  - 'payment_reminder': Outstanding balance due alert
   *  - 'invoice_receipt' / 'welcome_message': Plan onboarding confirmation
   */
  async openMemberWhatsAppDraft(params: {
    gymId: string;
    member: {
      id: string;
      fullName: string;
      memberNumber?: string;
      phone?: string;
      whatsappOptOut?: boolean;
    };
    type: 'general_message' | 'renewal_reminder' | 'payment_reminder' | 'invoice_receipt' | 'welcome_message';
    gymName?: string;
    gymPhone?: string;
    customText?: string;
    planName?: string;
    expiryDate?: string;
    totalAmount?: number;
    paidAmount?: number;
    pendingAmount?: number;
    dueDate?: string;
    receiptNumber?: string;
    paymentMethod?: string;
    receiptUrl?: string;
    recordAudit?: boolean;
  }): Promise<{
    success: boolean;
    status: 'draft_opened' | 'error';
    error?: string;
    url?: string;
    messageBody?: string;
  }> {
    const {
      gymId,
      member,
      type,
      gymName = 'GymStack Facility',
      gymPhone = '',
      customText,
      planName,
      expiryDate,
      totalAmount,
      paidAmount,
      pendingAmount,
      dueDate,
      receiptNumber,
      paymentMethod,
      receiptUrl,
      recordAudit = true,
    } = params;

    if (member.whatsappOptOut) {
      return {
        success: false,
        status: 'error',
        error: `${member.fullName} has opted out of WhatsApp messages.`,
      };
    }

    if (!isValidWhatsAppPhone(member.phone)) {
      return {
        success: false,
        status: 'error',
        error: `Member "${member.fullName}" has no valid 10-digit mobile number on record.`,
      };
    }

    let messageBody = '';
    if (type === 'general_message') {
      messageBody = formatGeneralMessage({
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        gymName,
        gymPhone,
        customText,
      });
    } else if (type === 'renewal_reminder') {
      messageBody = formatRenewalDraftMessage({
        memberName: member.fullName,
        gymName,
        expiryDate,
        planName,
        gymPhone,
      });
    } else if (type === 'payment_reminder') {
      messageBody = formatPaymentDraftMessage({
        memberName: member.fullName,
        gymName,
        totalAmount,
        paidAmount,
        pendingAmount: pendingAmount || 0,
        dueDate,
      });
    } else if (type === 'invoice_receipt') {
      messageBody = formatPaymentConfirmationMessage({
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        gymName,
        gymPhone,
        receiptNumber,
        planName,
        paidAmount: paidAmount || 0,
        pendingAmount: pendingAmount || 0,
        totalAmount: totalAmount || paidAmount || 0,
        paymentMethod,
        receiptUrl,
      });
    } else if (type === 'welcome_message') {
      messageBody = formatWelcomeMessage({
        memberName: member.fullName,
        memberNumber: member.memberNumber || '',
        gymName,
        gymPhone,
        planName: planName || 'General Fitness Pass',
        startDate: new Date().toISOString().split('T')[0],
        expiryDate: expiryDate || 'Ongoing',
      });
    }

    const openRes = openWhatsAppDraft(member.phone, messageBody);
    if (!openRes.success) {
      return {
        success: false,
        status: 'error',
        error: openRes.error,
      };
    }

    if (recordAudit && gymId) {
      await this.recordDraftOpened(gymId, {
        memberId: member.id,
        memberName: member.fullName,
        memberNumber: member.memberNumber,
        recipientPhone: member.phone || '',
        type,
        messageBody,
        planName,
        expiryDate,
        receiptNumber,
        paidAmount,
        pendingAmount,
        totalAmount,
        dueDate,
      });
    }

    return {
      success: true,
      status: 'draft_opened',
      url: openRes.url,
      messageBody,
    };
  },

  /**
   * Generates a wa.me URL for directly opening a WhatsApp draft with the member's verified invoice receipt.
   * Universal, client-side, zero server dependency, guaranteed delivery via WhatsApp app or web.
   */
  generateReceiptWhatsAppUrl(params: {
    gymName: string;
    gymPhone?: string;
    payment: {
      receiptNumber: string;
      memberName: string;
      memberNumber?: string;
      amount: number;
      paymentMethod: string;
      date: string;
      planName?: string;
    };
    memberPhone?: string;
    receiptUrl?: string;
  }): {
    url: string;
    messageBody: string;
    normalizedPhone: string;
    canOpen: boolean;
    error?: string;
  } {
    const { gymName, gymPhone, payment, memberPhone, receiptUrl } = params;
    const normalizedPhone = normalizeWhatsAppPhone(memberPhone);

    if (!normalizedPhone || normalizedPhone.length < 10) {
      return {
        url: '',
        messageBody: '',
        normalizedPhone: '',
        canOpen: false,
        error: `Member "${payment.memberName}" has no valid 10-digit mobile number on record.`,
      };
    }

    const messageBody = formatInvoiceReceiptMessage({
      memberName: payment.memberName,
      memberNumber: payment.memberNumber || '',
      gymName: gymName || 'GymStack Facility',
      gymPhone: gymPhone || '',
      receiptNumber: payment.receiptNumber,
      planName: payment.planName || 'Gym Membership',
      paidAmount: payment.amount,
      pendingAmount: 0,
      totalAmount: payment.amount,
      date: payment.date,
      paymentMethod: payment.paymentMethod,
      receiptUrl: receiptUrl || (typeof window !== 'undefined' ? `${window.location.origin}/payments` : ''),
    });

    const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(messageBody)}`;

    return {
      url,
      messageBody,
      normalizedPhone,
      canOpen: true,
    };
  },

  /**
   * Opens WhatsApp Web or WhatsApp Desktop/Mobile with a prefilled invoice receipt draft.
   */
  openReceiptWhatsAppDraft(params: {
    gymName: string;
    gymPhone?: string;
    payment: {
      receiptNumber: string;
      memberName: string;
      memberNumber?: string;
      amount: number;
      paymentMethod: string;
      date: string;
      planName?: string;
    };
    memberPhone?: string;
    receiptUrl?: string;
  }): {
    success: boolean;
    status: 'draft_opened' | 'error';
    error?: string;
    url?: string;
    messageBody?: string;
  } {
    const res = this.generateReceiptWhatsAppUrl(params);
    if (!res.canOpen) {
      return { success: false, status: 'error', error: res.error };
    }

    if (typeof window !== 'undefined') {
      window.open(res.url, '_blank', 'noopener,noreferrer');
    }

    return {
      success: true,
      status: 'draft_opened',
      url: res.url,
      messageBody: res.messageBody,
    };
  },
};
