import { WhatsAppNotificationConfig } from '../../src/types/notification';

export interface SendMessageOptions {
  toPhone: string;
  messageBody: string;
  templateName?: string;
  templateVariables?: Record<string, string | number>;
  templateLanguage?: string;
  idempotencyKey?: string;
}

export interface SendMessageResult {
  success: boolean;
  providerMessageId?: string;
  status: 'sent' | 'delivered' | 'failed' | 'skipped';
  sentAt?: string;
  error?: string;
  skippedReason?: string;
}

export interface IWhatsAppProvider {
  name: string;
  sendMessage(options: SendMessageOptions, config?: Partial<WhatsAppNotificationConfig>): Promise<SendMessageResult>;
}

export class MockWhatsAppProvider implements IWhatsAppProvider {
  name: string;
  sendMessage(options: SendMessageOptions, config?: Partial<WhatsAppNotificationConfig>): Promise<SendMessageResult>;
  getSentMessages(): any[];
  clear(): void;
}

export class MetaCloudApiProvider implements IWhatsAppProvider {
  name: string;
  constructor(apiToken?: string | null);
  sendMessage(options: SendMessageOptions, config?: Partial<WhatsAppNotificationConfig>): Promise<SendMessageResult>;
}

export const defaultMockProvider: MockWhatsAppProvider;

export function getWhatsAppProvider(config?: Partial<WhatsAppNotificationConfig>): IWhatsAppProvider;
