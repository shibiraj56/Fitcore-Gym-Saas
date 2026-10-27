export type WhatsAppNotificationType =
  | 'welcome_message'
  | 'invoice_receipt'
  | 'renewal_reminder'
  | 'payment_reminder'
  | 'test_message'
  | 'custom_alert'
  | 'general_message';

export type WhatsAppNotificationStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'skipped'
  | 'draft_opened';

export interface WhatsAppReminderSchedule {
  daysBeforeExpiry: number[]; // e.g., [7, 3, 1]
  onExpiry: boolean; // 0 days
  overdueDays: number[]; // e.g., [3, 7]
  paymentDaysBeforeDue: number[]; // e.g., [3, 1]
  onPaymentDue: boolean; // 0 days
  paymentOverdueDays: number[]; // e.g., [3, 7]
}

export interface WhatsAppQuietHours {
  enabled: boolean;
  start: string; // '21:00' (9:00 PM)
  end: string; // '08:00' (8:00 AM)
}

export interface WhatsAppNotificationConfig {
  gymId: string;
  isEnabled: boolean;
  welcomeMessageEnabled: boolean;
  invoiceReceiptEnabled: boolean;
  renewalRemindersEnabled: boolean;
  paymentRemindersEnabled: boolean;
  provider: 'meta_cloud_api' | 'mock_test_mode';
  senderPhoneNumberId?: string; // WhatsApp Business Phone Number ID
  businessAccountId?: string; // Meta Business Account ID
  senderDisplayPhone?: string; // Display phone number e.g. +91 98765 43210
  testPhoneNumber?: string; // Authorized number for verification
  welcomeTemplateName?: string;
  invoiceTemplateName?: string;
  renewalTemplateName?: string;
  paymentTemplateName?: string;
  schedule: WhatsAppReminderSchedule;
  quietHours: WhatsAppQuietHours;
  timezone: string; // Default: 'Asia/Kolkata'
  lastTestMessageAt?: string;
  lastSuccessfulSendAt?: string;
  lastError?: string;
  isVerified: boolean;
  updatedAt?: string;
}

export interface WhatsAppNotificationRecord {
  id: string;
  gymId: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  recipientPhone: string;
  type: WhatsAppNotificationType;
  status: WhatsAppNotificationStatus;
  membershipId?: string;
  planName?: string;
  startDate?: string;
  expiryDate?: string;
  invoiceId?: string;
  receiptNumber?: string;
  receiptUrl?: string;
  paymentMethod?: string;
  totalAmount?: number;
  paidAmount?: number;
  pendingAmount?: number;
  dueDate?: string;
  messageBody: string;
  templateName?: string;
  providerMessageId?: string;
  sentAt?: string;
  scheduledFor?: string;
  error?: string;
  skippedReason?: string;
  idempotencyKey: string;
  retryCount?: number;
  lastRetriedAt?: string;
  createdAt: string;
}

export interface PendingPaymentSummary {
  memberId: string;
  memberName: string;
  memberNumber: string;
  phone: string;
  membershipId: string;
  planName: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  isOverdue: boolean;
  daysOverdue: number;
  daysUntilDue: number;
  paymentStatus: 'unpaid' | 'partial';
  whatsappOptOut?: boolean;
}

export interface UpcomingRenewalSummary {
  memberId: string;
  memberName: string;
  memberNumber: string;
  phone: string;
  membershipId: string;
  planName: string;
  expiryDate: string;
  daysUntilExpiry: number;
  isExpired: boolean;
  status: 'active' | 'expiring' | 'expired';
  whatsappOptOut?: boolean;
}
