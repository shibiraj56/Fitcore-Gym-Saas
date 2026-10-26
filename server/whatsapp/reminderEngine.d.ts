import {
  WhatsAppNotificationConfig,
  PendingPaymentSummary,
  UpcomingRenewalSummary,
} from '../../src/types/notification';
import { Member } from '../../src/types/member';
import { MemberMembership } from '../../src/types/membership';
import { Payment } from '../../src/types/finance';

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppNotificationConfig;

export function formatWelcomeMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  gymPhone: string;
  planName: string;
  startDate?: string;
  expiryDate?: string;
}): string;

export function formatInvoiceReceiptMessage(params: {
  memberName: string;
  memberNumber?: string;
  gymName: string;
  gymPhone: string;
  receiptNumber: string;
  planName: string;
  paidAmount: number;
  pendingAmount?: number;
  totalAmount?: number;
  date?: string;
  paymentMethod?: string;
  receiptUrl?: string;
  currencySymbol?: string;
}): string;

export function formatRenewalMessage(params: {
  memberName: string;
  gymName: string;
  expiryDate: string;
  planName: string;
  gymPhone: string;
}): string;

export function formatPaymentMessage(params: {
  memberName: string;
  gymName: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  currencySymbol?: string;
}): string;

export function calculateDaysDifference(targetDateStr: string, baseDateStr?: string | null): number;

export function isWithinQuietHours(config?: Partial<WhatsAppNotificationConfig>, date?: Date): boolean;

export function getRenewalScheduleWindow(
  daysUntilExpiry: number,
  config?: WhatsAppNotificationConfig
): string | null;

export function getPaymentScheduleWindow(
  daysUntilDue: number,
  config?: WhatsAppNotificationConfig
): string | null;

export function generateIdempotencyKey(params: {
  gymId: string;
  memberId: string;
  reminderType: string;
  targetDate: string;
  windowKey: string;
  referenceId?: string;
}): string;

export function computePendingBalances(
  members: Member[],
  memberships: MemberMembership[],
  payments: Payment[],
  currentDateStr?: string | null
): PendingPaymentSummary[];

export function computeRenewalSummaries(
  members: Member[],
  memberships: MemberMembership[],
  currentDateStr?: string | null
): UpcomingRenewalSummary[];
