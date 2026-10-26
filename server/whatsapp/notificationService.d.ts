import {
  WhatsAppNotificationConfig,
  WhatsAppNotificationRecord,
  WhatsAppNotificationType,
} from '../../src/types/notification';

export function getGymWhatsAppConfig(gymId: string, db?: any): Promise<WhatsAppNotificationConfig>;

export function saveGymWhatsAppConfig(
  gymId: string,
  updates: Partial<WhatsAppNotificationConfig>,
  db?: any
): Promise<WhatsAppNotificationConfig>;

export function sendSingleWhatsAppReminder(params: {
  gymId: string;
  memberId?: string;
  type: WhatsAppNotificationType;
  membershipId?: string | null;
  testPhoneNumber?: string | null;
  receiptNumber?: string | null;
  paidAmountNumber?: number | null;
  paymentMethod?: string | null;
  receiptUrl?: string | null;
  db?: any;
  operatorRole?: string;
  currentDateStr?: string | null;
}): Promise<{
  success: boolean;
  status: string;
  providerMessageId?: string | null;
  error?: string | null;
  skippedReason?: string;
  record?: WhatsAppNotificationRecord;
}>;

export function retryFailedNotification(params: {
  gymId: string;
  notificationId: string;
  db?: any;
  operatorRole?: string;
}): Promise<{
  success: boolean;
  status: string;
  record?: WhatsAppNotificationRecord;
}>;

export function processDailyRemindersJob(params: {
  gymId: string;
  db?: any;
  currentDateStr?: string | null;
}): Promise<{
  status: string;
  reason?: string;
  totalEvaluated: number;
  totalSent: number;
  totalSkipped: number;
  totalFailed: number;
  records: WhatsAppNotificationRecord[];
}>;

export function getGymNotificationRecords(
  gymId: string,
  db?: any
): Promise<WhatsAppNotificationRecord[]>;
