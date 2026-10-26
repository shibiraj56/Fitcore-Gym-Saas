/**
 * SR CODE LABS — GymStack Platform
 * Server-Side Notification Service & Scheduled Reminders Processor
 */

import {
  DEFAULT_WHATSAPP_CONFIG,
  formatRenewalMessage,
  formatPaymentMessage,
  formatWelcomeMessage,
  formatInvoiceReceiptMessage,
  calculateDaysDifference,
  isWithinQuietHours,
  getRenewalScheduleWindow,
  getPaymentScheduleWindow,
  generateIdempotencyKey,
  computePendingBalances,
  computeRenewalSummaries,
} from './reminderEngine.js';

import { getWhatsAppProvider, defaultMockProvider } from './whatsappProvider.js';

// In-memory fallback notification store for demo/test mode
const inMemoryConfigs = new Map();
const inMemoryNotifications = new Map();

/**
 * Loads a gym tenant's WhatsApp configuration.
 */
export async function getGymWhatsAppConfig(gymId, db = null) {
  if (!gymId) throw new Error('gymId is required');

  if (db) {
    try {
      const docRef = db.collection('gyms').doc(gymId).collection('whatsapp_settings').doc('config');
      const snap = await docRef.get();
      if (snap.exists) {
        return { ...DEFAULT_WHATSAPP_CONFIG, gymId, ...snap.data() };
      }
    } catch (err) {
      console.warn(`[WhatsApp] Failed to read config from Firestore for ${gymId}:`, err.message);
    }
  }

  // Fallback to in-memory store
  if (inMemoryConfigs.has(gymId)) {
    return inMemoryConfigs.get(gymId);
  }

  const freshConfig = { ...DEFAULT_WHATSAPP_CONFIG, gymId };
  inMemoryConfigs.set(gymId, freshConfig);
  return freshConfig;
}

/**
 * Saves a gym tenant's WhatsApp configuration.
 */
export async function saveGymWhatsAppConfig(gymId, updates, db = null) {
  if (!gymId) throw new Error('gymId is required');

  const existing = await getGymWhatsAppConfig(gymId, db);
  const updated = {
    ...existing,
    ...updates,
    gymId,
    updatedAt: new Date().toISOString(),
  };

  if (db) {
    const docRef = db.collection('gyms').doc(gymId).collection('whatsapp_settings').doc('config');
    await docRef.set(updated, { merge: true });
  }

  inMemoryConfigs.set(gymId, updated);
  return updated;
}

/**
 * Dispatches a single manual or test WhatsApp notification for an authenticated gym user.
 */
export async function sendSingleWhatsAppReminder({
  gymId,
  memberId,
  type, // 'welcome_message' | 'invoice_receipt' | 'renewal_reminder' | 'payment_reminder' | 'test_message'
  membershipId = null,
  testPhoneNumber = null,
  receiptNumber = null,
  paidAmountNumber = null,
  paymentMethod = null,
  receiptUrl = null,
  db = null,
  operatorRole = 'owner',
  currentDateStr = null,
}) {
  if (!gymId) throw new Error('gymId is required');
  if (!['owner', 'manager', 'trainer'].includes(operatorRole)) {
    throw new Error(`Unauthorized: role ${operatorRole} is not permitted to trigger notifications`);
  }

  const config = await getGymWhatsAppConfig(gymId, db);

  // Retrieve gym facility details
  let gymName = 'GymStack Facility';
  let gymPhone = '+91 98765 43210';
  if (db) {
    try {
      const gymSnap = await db.collection('gyms').doc(gymId).get();
      if (gymSnap.exists) {
        const gymData = gymSnap.data();
        gymName = gymData.name || gymName;
        gymPhone = gymData.phone || gymPhone;
      }
    } catch {}
  }

  // 1. Handling Test Message
  if (type === 'test_message') {
    const targetPhone = testPhoneNumber || config.testPhoneNumber || gymPhone;
    if (!targetPhone) {
      throw new Error('Test phone number is required to send verification message');
    }

    const testBody =
      `*GymStack Test Alert* 🚀\n\n` +
      `This is a verified test message for *${gymName}*.\n\n` +
      `Your WhatsApp notification integration is active and operating properly.\n\n` +
      `Time: ${new Date().toLocaleString('en-IN', { timeZone: config.timezone || 'Asia/Kolkata' })}\n` +
      `Powered by SR CODE LABS.`;

    const provider = getWhatsAppProvider(config);
    const sendResult = await provider.sendMessage(
      {
        toPhone: targetPhone,
        messageBody: testBody,
        idempotencyKey: `test_${gymId}_${Date.now()}`,
      },
      config
    );

    // Update config with last test timestamp
    if (sendResult.success) {
      await saveGymWhatsAppConfig(
        gymId,
        {
          lastTestMessageAt: new Date().toISOString(),
          lastSuccessfulSendAt: new Date().toISOString(),
          isVerified: true,
          lastError: null,
        },
        db
      );
    } else {
      await saveGymWhatsAppConfig(
        gymId,
        {
          lastError: sendResult.error || 'Test send failed',
        },
        db
      );
    }

    const auditRecord = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      gymId,
      memberId: 'system_test',
      memberName: 'Test Recipient',
      memberNumber: 'TEST',
      recipientPhone: targetPhone,
      type: 'test_message',
      status: sendResult.status,
      messageBody: testBody,
      providerMessageId: sendResult.providerMessageId || null,
      sentAt: sendResult.sentAt || null,
      error: sendResult.error || null,
      idempotencyKey: `test_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    await recordNotificationAudit(gymId, auditRecord, db);
    return { ...sendResult, record: auditRecord };
  }

  // 2. Fetch Member Profile
  let member = null;
  if (db && memberId) {
    const memberSnap = await db.collection('gyms').doc(gymId).collection('members').doc(memberId).get();
    if (memberSnap.exists) {
      member = { id: memberSnap.id, ...memberSnap.data() };
    }
  }

  if (!member) {
    throw new Error(`Member with ID "${memberId}" not found in gym ${gymId}`);
  }

  // Opt-out check
  if (member.whatsappOptOut) {
    const skipRecord = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      gymId,
      memberId: member.id,
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      recipientPhone: member.phone,
      type,
      status: 'skipped',
      messageBody: 'Notification skipped: Member has opted out of WhatsApp alerts.',
      skippedReason: 'Member has opted out of WhatsApp reminders.',
      idempotencyKey: `opt_out_${member.id}_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await recordNotificationAudit(gymId, skipRecord, db);
    return { success: false, status: 'skipped', skippedReason: skipRecord.skippedReason, record: skipRecord };
  }

  // Fetch Member Memberships and Payments for verification
  let memberships = [];
  let payments = [];
  if (db) {
    try {
      const mbrSnap = await db.collection('gyms').doc(gymId).collection('memberships').get();
      memberships = mbrSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const paySnap = await db.collection('gyms').doc(gymId).collection('payments').get();
      payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {}
  }

  let messageBody = '';
  let templateVariables = {};
  let templateName = null;
  let idempotencyKey = '';
  let targetDate = '';
  let pendingAmount = 0;
  let totalAmount = 0;
  let paidAmount = 0;
  let dueDate = '';
  let expiryDate = '';
  let planName = '';

  if (type === 'renewal_reminder') {
    // Find active or expiring membership
    const targetMbr = membershipId
      ? memberships.find((m) => m.id === membershipId)
      : memberships.find((m) => m.memberId === member.id && m.status !== 'cancelled');

    expiryDate = targetMbr?.endDate || member.planExpiryDate || '';
    planName = targetMbr?.planName || member.activePlanName || 'Fitness Pass';

    if (!expiryDate) {
      throw new Error(`Member ${member.fullName} has no active plan expiry date.`);
    }

    // Skip if status is cancelled
    if (targetMbr && targetMbr.status === 'cancelled') {
      throw new Error(`Cannot send renewal reminder for cancelled membership.`);
    }

    targetDate = expiryDate;
    idempotencyKey = generateIdempotencyKey({
      gymId,
      memberId: member.id,
      reminderType: 'renewal_reminder',
      targetDate: expiryDate,
      windowKey: 'manual_send',
      referenceId: targetMbr?.id || 'active',
    });

    messageBody = formatRenewalMessage({
      memberName: member.fullName,
      gymName,
      expiryDate,
      planName,
      gymPhone,
    });

    templateName = config.renewalTemplateName || 'membership_expiry_reminder';
    templateVariables = {
      1: member.fullName,
      2: gymName,
      3: expiryDate,
      4: planName,
      5: gymPhone,
    };
  } else if (type === 'payment_reminder') {
    // Compute verified pending balance
    const pendingList = computePendingBalances([member], memberships, payments, currentDateStr);
    const targetPending = membershipId
      ? pendingList.find((p) => p.membershipId === membershipId)
      : pendingList.find((p) => p.memberId === member.id);

    if (!targetPending || targetPending.pendingAmount <= 0) {
      throw new Error(`Member ${member.fullName} has no outstanding pending balance. Reminder blocked.`);
    }

    pendingAmount = targetPending.pendingAmount;
    totalAmount = targetPending.totalAmount;
    paidAmount = targetPending.paidAmount;
    dueDate = targetPending.dueDate || 'Upon Receipt';
    planName = targetPending.planName;
    targetDate = dueDate;

    idempotencyKey = generateIdempotencyKey({
      gymId,
      memberId: member.id,
      reminderType: 'payment_reminder',
      targetDate: dueDate,
      windowKey: 'manual_send',
      referenceId: targetPending.membershipId,
    });

    messageBody = formatPaymentMessage({
      memberName: member.fullName,
      gymName,
      totalAmount,
      paidAmount,
      pendingAmount,
      dueDate,
    });

    templateName = config.paymentTemplateName || 'payment_due_reminder';
    templateVariables = {
      1: member.fullName,
      2: gymName,
      3: `₹${totalAmount.toLocaleString('en-IN')}`,
      4: `₹${paidAmount.toLocaleString('en-IN')}`,
      5: `₹${pendingAmount.toLocaleString('en-IN')}`,
      6: dueDate,
    };
  } else if (type === 'welcome_message') {
    const targetMbr = membershipId
      ? memberships.find((m) => m.id === membershipId)
      : memberships.find((m) => m.memberId === member.id && m.status !== 'cancelled') ||
        memberships.find((m) => m.memberId === member.id);

    planName = targetMbr?.planName || member.activePlanName || 'General Fitness Pass';
    const startDate = targetMbr?.startDate || member.joinDate || new Date().toISOString().split('T')[0];
    expiryDate = targetMbr?.endDate || member.planExpiryDate || 'Ongoing';

    targetDate = startDate;
    idempotencyKey = generateIdempotencyKey({
      gymId,
      memberId: member.id,
      reminderType: 'welcome_message',
      targetDate: startDate,
      windowKey: 'welcome',
      referenceId: targetMbr?.id || 'new_member',
    });

    messageBody = formatWelcomeMessage({
      memberName: member.fullName,
      memberNumber: member.memberNumber,
      gymName,
      gymPhone,
      planName,
      startDate,
      expiryDate,
    });

    templateName = config.welcomeTemplateName || 'welcome_member';
    templateVariables = {
      1: member.fullName,
      2: gymName,
      3: planName,
      4: startDate,
      5: expiryDate,
      6: gymPhone,
    };
  } else if (type === 'invoice_receipt') {
    const receiptNum = receiptNumber || `REC-${Date.now().toString().slice(-6)}`;
    const pendingList = computePendingBalances([member], memberships, payments, currentDateStr);
    const targetPending = membershipId
      ? pendingList.find((p) => p.membershipId === membershipId)
      : pendingList.find((p) => p.memberId === member.id);

    paidAmount = typeof paidAmountNumber === 'number' ? paidAmountNumber : Number(payments.find(p => p.memberId === member.id)?.amount || 0);
    pendingAmount = targetPending?.pendingAmount || 0;
    totalAmount = targetPending?.totalAmount || paidAmount + pendingAmount;
    planName = targetPending?.planName || member.activePlanName || 'Gym Service';

    targetDate = new Date().toISOString().split('T')[0];
    idempotencyKey = generateIdempotencyKey({
      gymId,
      memberId: member.id,
      reminderType: 'invoice_receipt',
      targetDate,
      windowKey: receiptNum,
      referenceId: receiptNum,
    });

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
      date: targetDate,
      paymentMethod: paymentMethod || 'UPI',
      receiptUrl: receiptUrl || null,
    });

    templateName = config.invoiceTemplateName || 'invoice_receipt';
    templateVariables = {
      1: member.fullName,
      2: gymName,
      3: receiptNum,
      4: `₹${paidAmount.toLocaleString('en-IN')}`,
      5: `₹${pendingAmount.toLocaleString('en-IN')}`,
      6: gymPhone,
    };
  } else {
    throw new Error(`Unsupported reminder type: ${type}`);
  }

  // Check duplicate idempotency key in audit log if db available
  if (db) {
    const existingLog = await db
      .collection('gyms')
      .doc(gymId)
      .collection('notifications')
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();

    if (!existingLog.empty) {
      const existingDoc = existingLog.docs[0].data();
      return {
        success: false,
        status: 'skipped',
        skippedReason: `Duplicate reminder prevented. Already sent to ${member.fullName} on ${existingDoc.sentAt || existingDoc.createdAt}.`,
        record: existingDoc,
      };
    }
  }

  // Dispatch via configured provider
  const provider = getWhatsAppProvider(config);
  const sendResult = await provider.sendMessage(
    {
      toPhone: member.phone,
      messageBody,
      templateName,
      templateVariables,
      idempotencyKey,
    },
    config
  );

  const auditRecord = {
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    gymId,
    memberId: member.id,
    memberName: member.fullName,
    memberNumber: member.memberNumber,
    recipientPhone: member.phone,
    type,
    status: sendResult.status,
    membershipId,
    planName,
    expiryDate: expiryDate || null,
    totalAmount: totalAmount || null,
    paidAmount: paidAmount || null,
    pendingAmount: pendingAmount || null,
    dueDate: dueDate || null,
    receiptNumber: receiptNumber || null,
    receiptUrl: receiptUrl || null,
    paymentMethod: paymentMethod || null,
    messageBody,
    templateName,
    providerMessageId: sendResult.providerMessageId || null,
    sentAt: sendResult.sentAt || null,
    error: sendResult.error || null,
    idempotencyKey,
    createdAt: new Date().toISOString(),
  };

  await recordNotificationAudit(gymId, auditRecord, db);

  // In live production, if mock provider was used because Cloud API is unconfigured, fail honestly
  if (provider.name === 'mock_test_mode' && process.env.NODE_ENV === 'production') {
    return {
      success: false,
      status: 'unconfigured',
      error: 'WhatsApp Business Cloud API credentials not configured on server (WHATSAPP_API_TOKEN missing). Use direct WhatsApp draft.',
      isMock: true,
      messageBody,
      recipientPhone: member.phone,
      record: auditRecord,
    };
  }

  if (sendResult.success) {
    await saveGymWhatsAppConfig(
      gymId,
      {
        lastSuccessfulSendAt: new Date().toISOString(),
        lastError: null,
      },
      db
    );
  }

  return { ...sendResult, record: auditRecord };
}

/**
 * Executes the automated daily reminder evaluation and dispatch job for a gym tenant.
 */
export async function processDailyRemindersJob({ gymId, db = null, currentDateStr = null }) {
  if (!gymId) throw new Error('gymId is required');

  const config = await getGymWhatsAppConfig(gymId, db);

  // Safeguard: Do not run automated reminders if disabled by gym owner
  if (!config.isEnabled) {
    return {
      status: 'skipped',
      reason: 'WhatsApp notifications are currently disabled by the gym owner in Facility Settings.',
      totalEvaluated: 0,
      totalSent: 0,
      totalSkipped: 0,
      totalFailed: 0,
      records: [],
    };
  }

  // Quiet Hours Safeguard
  if (isWithinQuietHours(config)) {
    return {
      status: 'skipped',
      reason: `Quiet hours in effect (${config.quietHours.start} - ${config.quietHours.end} ${config.timezone}). No automated reminders dispatched.`,
      totalEvaluated: 0,
      totalSent: 0,
      totalSkipped: 0,
      totalFailed: 0,
      records: [],
    };
  }

  // Fetch gym metadata
  let gymName = 'GymStack Facility';
  let gymPhone = '+91 98765 43210';
  if (db) {
    try {
      const gymSnap = await db.collection('gyms').doc(gymId).get();
      if (gymSnap.exists) {
        const gymData = gymSnap.data();
        gymName = gymData.name || gymName;
        gymPhone = gymData.phone || gymPhone;
      }
    } catch {}
  }

  // Fetch tenant members, memberships, and payments
  let members = [];
  let memberships = [];
  let payments = [];

  if (db) {
    const [memSnap, mbrSnap, paySnap] = await Promise.all([
      db.collection('gyms').doc(gymId).collection('members').get(),
      db.collection('gyms').doc(gymId).collection('memberships').get(),
      db.collection('gyms').doc(gymId).collection('payments').get(),
    ]);

    members = memSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    memberships = mbrSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  let totalSent = 0;
  let totalSkipped = 0;
  let totalFailed = 0;
  const dispatchedRecords = [];
  const provider = getWhatsAppProvider(config);

  // 1. Process Renewal Reminders (if enabled)
  if (config.renewalRemindersEnabled) {
    const renewals = computeRenewalSummaries(members, memberships, currentDateStr);

    for (const r of renewals) {
      if (r.whatsappOptOut) {
        totalSkipped++;
        continue;
      }

      const scheduleWindow = getRenewalScheduleWindow(r.daysUntilExpiry, config);
      if (!scheduleWindow) continue; // Not matching any configured reminder schedule point

      const idempotencyKey = generateIdempotencyKey({
        gymId,
        memberId: r.memberId,
        reminderType: 'renewal_reminder',
        targetDate: r.expiryDate,
        windowKey: scheduleWindow,
        referenceId: r.membershipId,
      });

      // Check if already sent
      if (await hasNotificationAlreadyBeenSent(gymId, idempotencyKey, db)) {
        totalSkipped++;
        continue;
      }

      const messageBody = formatRenewalMessage({
        memberName: r.memberName,
        gymName,
        expiryDate: r.expiryDate,
        planName: r.planName,
        gymPhone,
      });

      const templateVariables = {
        1: r.memberName,
        2: gymName,
        3: r.expiryDate,
        4: r.planName,
        5: gymPhone,
      };

      const sendResult = await provider.sendMessage(
        {
          toPhone: r.phone,
          messageBody,
          templateName: config.renewalTemplateName || 'membership_expiry_reminder',
          templateVariables,
          idempotencyKey,
        },
        config
      );

      const record = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        gymId,
        memberId: r.memberId,
        memberName: r.memberName,
        memberNumber: r.memberNumber,
        recipientPhone: r.phone,
        type: 'renewal_reminder',
        status: sendResult.status,
        membershipId: r.membershipId,
        planName: r.planName,
        expiryDate: r.expiryDate,
        messageBody,
        templateName: config.renewalTemplateName || 'membership_expiry_reminder',
        providerMessageId: sendResult.providerMessageId || null,
        sentAt: sendResult.sentAt || null,
        error: sendResult.error || null,
        idempotencyKey,
        createdAt: new Date().toISOString(),
      };

      await recordNotificationAudit(gymId, record, db);
      dispatchedRecords.push(record);

      if (sendResult.success) totalSent++;
      else totalFailed++;
    }
  }

  // 2. Process Pending Payment Reminders (if enabled)
  if (config.paymentRemindersEnabled) {
    const pendingList = computePendingBalances(members, memberships, payments, currentDateStr);

    for (const p of pendingList) {
      if (p.whatsappOptOut) {
        totalSkipped++;
        continue;
      }

      // Re-verify pending amount > 0
      if (p.pendingAmount <= 0) continue;

      const scheduleWindow = getPaymentScheduleWindow(p.daysUntilDue, config);
      if (!scheduleWindow) continue; // Not matching any configured payment reminder point

      const idempotencyKey = generateIdempotencyKey({
        gymId,
        memberId: p.memberId,
        reminderType: 'payment_reminder',
        targetDate: p.dueDate,
        windowKey: scheduleWindow,
        referenceId: p.membershipId,
      });

      // Check if already sent
      if (await hasNotificationAlreadyBeenSent(gymId, idempotencyKey, db)) {
        totalSkipped++;
        continue;
      }

      const messageBody = formatPaymentMessage({
        memberName: p.memberName,
        gymName,
        totalAmount: p.totalAmount,
        paidAmount: p.paidAmount,
        pendingAmount: p.pendingAmount,
        dueDate: p.dueDate,
      });

      const templateVariables = {
        1: p.memberName,
        2: gymName,
        3: `₹${p.totalAmount.toLocaleString('en-IN')}`,
        4: `₹${p.paidAmount.toLocaleString('en-IN')}`,
        5: `₹${p.pendingAmount.toLocaleString('en-IN')}`,
        6: p.dueDate,
      };

      const sendResult = await provider.sendMessage(
        {
          toPhone: p.phone,
          messageBody,
          templateName: config.paymentTemplateName || 'payment_due_reminder',
          templateVariables,
          idempotencyKey,
        },
        config
      );

      const record = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        gymId,
        memberId: p.memberId,
        memberName: p.memberName,
        memberNumber: p.memberNumber,
        recipientPhone: p.phone,
        type: 'payment_reminder',
        status: sendResult.status,
        membershipId: p.membershipId,
        planName: p.planName,
        totalAmount: p.totalAmount,
        paidAmount: p.paidAmount,
        pendingAmount: p.pendingAmount,
        dueDate: p.dueDate,
        messageBody,
        templateName: config.paymentTemplateName || 'payment_due_reminder',
        providerMessageId: sendResult.providerMessageId || null,
        sentAt: sendResult.sentAt || null,
        error: sendResult.error || null,
        idempotencyKey,
        createdAt: new Date().toISOString(),
      };

      await recordNotificationAudit(gymId, record, db);
      dispatchedRecords.push(record);

      if (sendResult.success) totalSent++;
      else totalFailed++;
    }
  }

  return {
    status: 'completed',
    totalEvaluated: dispatchedRecords.length + totalSkipped,
    totalSent,
    totalSkipped,
    totalFailed,
    records: dispatchedRecords,
  };
}

/**
 * Checks if a notification with the given idempotency key was already recorded.
 */
async function hasNotificationAlreadyBeenSent(gymId, idempotencyKey, db = null) {
  if (!idempotencyKey) return false;

  if (db) {
    try {
      const snap = await db
        .collection('gyms')
        .doc(gymId)
        .collection('notifications')
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      return !snap.empty;
    } catch {
      return false;
    }
  }

  const existing = inMemoryNotifications.get(gymId) || [];
  return existing.some((n) => n.idempotencyKey === idempotencyKey && n.status === 'sent');
}

/**
 * Records an audit record into Firestore or in-memory fallback.
 */
async function recordNotificationAudit(gymId, record, db = null) {
  if (db) {
    try {
      await db.collection('gyms').doc(gymId).collection('notifications').doc(record.id).set(record);
      return;
    } catch (err) {
      console.warn(`[WhatsApp] Failed to save audit record in Firestore:`, err.message);
    }
  }

  const list = inMemoryNotifications.get(gymId) || [];
  list.unshift(record);
  inMemoryNotifications.set(gymId, list);
}

/**
 * Retrieves audit history records for a gym tenant.
 */
export async function getGymNotificationRecords(gymId, db = null) {
  if (!gymId) return [];

  if (db) {
    try {
      const snap = await db.collection('gyms').doc(gymId).collection('notifications').orderBy('createdAt', 'desc').get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {}
  }

  return inMemoryNotifications.get(gymId) || [];
}

/**
 * Retries dispatching an eligible failed WhatsApp notification.
 * Enforces role authorization and strict tenant isolation.
 */
export async function retryFailedNotification({
  gymId,
  notificationId,
  db = null,
  operatorRole = 'owner',
}) {
  if (!gymId) throw new Error('gymId is required');
  if (!notificationId) throw new Error('notificationId is required');
  if (!['owner', 'manager', 'trainer'].includes(operatorRole)) {
    throw new Error(`Unauthorized: role ${operatorRole} is not permitted to retry notifications`);
  }

  let record = null;
  if (db) {
    const notifRef = db.collection('gyms').doc(gymId).collection('notifications').doc(notificationId);
    const snap = await notifRef.get();
    if (snap.exists) {
      record = { id: snap.id, ...snap.data() };
    }
  } else {
    const list = inMemoryNotifications.get(gymId) || [];
    record = list.find((n) => n.id === notificationId);
  }

  if (!record) {
    throw new Error(`Notification record "${notificationId}" not found for gym ${gymId}`);
  }

  // Strict Tenant Isolation Verification
  if (record.gymId !== gymId) {
    throw new Error('Tenant security violation: notification does not belong to this gym');
  }

  // Check if member has opted out in the meantime
  if (db && record.memberId && record.memberId !== 'system_test') {
    try {
      const memberSnap = await db.collection('gyms').doc(gymId).collection('members').doc(record.memberId).get();
      if (memberSnap.exists && memberSnap.data().whatsappOptOut) {
        const skippedRecord = {
          ...record,
          status: 'skipped',
          skippedReason: 'Member has opted out of WhatsApp alerts.',
          error: null,
          lastRetriedAt: new Date().toISOString(),
        };
        await recordNotificationAudit(gymId, skippedRecord, db);
        return { success: false, status: 'skipped', skippedReason: skippedRecord.skippedReason, record: skippedRecord };
      }
    } catch {}
  }

  const config = await getGymWhatsAppConfig(gymId, db);
  const provider = getWhatsAppProvider(config);

  const retryIdempotency = `${record.idempotencyKey}_retry_${Date.now()}`;
  const sendResult = await provider.sendMessage(
    {
      toPhone: record.recipientPhone,
      messageBody: record.messageBody,
      templateName: record.templateName,
      idempotencyKey: retryIdempotency,
    },
    config
  );

  const updatedRecord = {
    ...record,
    status: sendResult.status,
    providerMessageId: sendResult.providerMessageId || record.providerMessageId,
    sentAt: sendResult.sentAt || record.sentAt || new Date().toISOString(),
    error: sendResult.error || null,
    retryCount: (record.retryCount || 0) + 1,
    lastRetriedAt: new Date().toISOString(),
  };

  await recordNotificationAudit(gymId, updatedRecord, db);

  if (sendResult.success) {
    await saveGymWhatsAppConfig(
      gymId,
      {
        lastSuccessfulSendAt: new Date().toISOString(),
        lastError: null,
      },
      db
    );
  }

  return { success: sendResult.success, status: sendResult.status, record: updatedRecord };
}
