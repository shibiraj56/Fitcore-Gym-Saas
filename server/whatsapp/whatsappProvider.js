/**
 * SR CODE LABS — GymStack Platform
 * WhatsApp Provider Abstraction & Official Meta Cloud API Integration
 */

import https from 'https';

/**
 * Base mock provider for testing, sandbox environments, and local development.
 * Never executes external HTTP calls; records dispatched messages in-memory.
 */
export class MockWhatsAppProvider {
  constructor() {
    this.name = 'mock_test_mode';
    this.sentMessages = [];
  }

  async sendMessage(options, config = {}) {
    const { toPhone, messageBody, templateName, idempotencyKey } = options;

    if (!toPhone || toPhone.trim().length < 8) {
      return {
        success: false,
        status: 'failed',
        error: 'Invalid recipient phone number',
      };
    }

    const providerMessageId = `mock_wamid_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const record = {
      providerMessageId,
      toPhone: toPhone.trim(),
      messageBody,
      templateName,
      idempotencyKey,
      sentAt: new Date().toISOString(),
      provider: this.name,
      status: 'sent',
    };

    this.sentMessages.push(record);

    return {
      success: true,
      providerMessageId,
      status: 'sent',
      sentAt: record.sentAt,
    };
  }

  getSentMessages() {
    return [...this.sentMessages];
  }

  clear() {
    this.sentMessages = [];
  }
}

/**
 * Official WhatsApp Business Platform Cloud API Provider (Meta Graph API)
 * Requires WHATSAPP_API_TOKEN / META_WHATSAPP_ACCESS_TOKEN and senderPhoneNumberId.
 */
export class MetaCloudApiProvider {
  constructor(apiToken = null) {
    this.name = 'meta_cloud_api';
    this.apiToken = apiToken || process.env.WHATSAPP_API_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN || null;
  }

  async sendMessage(options, config = {}) {
    const { toPhone, messageBody, templateName, templateVariables = {}, templateLanguage = 'en' } = options;
    const phoneNumberId = config.senderPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = this.apiToken || process.env.WHATSAPP_API_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN;

    if (!token) {
      return {
        success: false,
        status: 'failed',
        error: 'WhatsApp API credentials not configured on server (WHATSAPP_API_TOKEN missing)',
      };
    }

    if (!phoneNumberId) {
      return {
        success: false,
        status: 'failed',
        error: 'Sender WhatsApp Phone Number ID is missing in gym configuration',
      };
    }

    // Sanitize recipient phone number (E.164 without '+')
    let sanitizedPhone = toPhone.replace(/\D/g, '');
    // If 10 digits without country code, prefix default India +91
    if (sanitizedPhone.length === 10) {
      sanitizedPhone = `91${sanitizedPhone}`;
    }

    if (sanitizedPhone.length < 10) {
      return {
        success: false,
        status: 'failed',
        error: `Invalid destination phone number: ${toPhone}`,
      };
    }

    // Build payload: use approved template if provided; otherwise fallback to text body
    let payload;
    if (templateName) {
      // Build positional template parameters
      const parameters = Object.values(templateVariables).map((val) => ({
        type: 'text',
        text: String(val),
      }));

      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: sanitizedPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLanguage },
          components: parameters.length > 0 ? [{ type: 'body', parameters }] : [],
        },
      };
    } else {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: sanitizedPhone,
        type: 'text',
        text: { preview_url: false, body: messageBody },
      };
    }

    const postData = JSON.stringify(payload);

    return new Promise((resolve) => {
      const reqOptions = {
        hostname: 'graph.facebook.com',
        port: 443,
        path: `/v21.0/${phoneNumberId}/messages`,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      };

      const req = https.request(reqOptions, (res) => {
        let responseBody = '';
        res.on('data', (chunk) => {
          responseBody += chunk;
        });

        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseBody);
            if (res.statusCode >= 200 && res.statusCode < 300 && parsed.messages?.[0]?.id) {
              resolve({
                success: true,
                providerMessageId: parsed.messages[0].id,
                status: 'sent',
                sentAt: new Date().toISOString(),
              });
            } else {
              const errorMessage =
                parsed.error?.message ||
                parsed.error?.error_user_msg ||
                `Meta Cloud API responded with status ${res.statusCode}`;
              resolve({
                success: false,
                status: 'failed',
                error: errorMessage,
              });
            }
          } catch {
            resolve({
              success: false,
              status: 'failed',
              error: `Non-JSON response from Meta API (HTTP ${res.statusCode})`,
            });
          }
        });
      });

      req.on('error', (err) => {
        resolve({
          success: false,
          status: 'failed',
          error: `Network error connecting to Meta WhatsApp API: ${err.message}`,
        });
      });

      req.write(postData);
      req.end();
    });
  }
}

/**
 * Singleton instance of mock provider for testing and sandbox simulations.
 */
export const defaultMockProvider = new MockWhatsAppProvider();

/**
 * Factory function to retrieve the appropriate WhatsApp provider.
 * Guaranteed to never send external messages when in test mode or without API token.
 */
export function getWhatsAppProvider(config = {}) {
  const isProdConfigured =
    config.provider === 'meta_cloud_api' &&
    Boolean(process.env.WHATSAPP_API_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN);

  if (isProdConfigured) {
    return new MetaCloudApiProvider();
  }

  // If user configured meta_cloud_api, return MetaCloudApiProvider so missing credentials fail honestly
  if (config.provider === 'meta_cloud_api') {
    return new MetaCloudApiProvider();
  }

  return defaultMockProvider;
}
