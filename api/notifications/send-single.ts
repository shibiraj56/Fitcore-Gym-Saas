/**
 * GymStack Serverless API Handler
 * POST /api/notifications/send-single
 * Dispatches a manual or test WhatsApp notification for an authorized gym user
 */

import { handleCors } from './corsHelper.js';
import { sendSingleWhatsAppReminder } from '../../server/whatsapp/notificationService.js';
import { getFirebaseAdmin } from '../../server/trainerAuth.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const {
      gymId,
      memberId,
      type,
      membershipId,
      testPhoneNumber,
      receiptNumber,
      paidAmountNumber,
      paymentMethod,
      receiptUrl,
      operatorRole = 'owner',
    } = req.body || {};

    if (!gymId) {
      return res.status(400).json({ error: 'gymId is required' });
    }

    const validTypes = [
      'welcome_message',
      'invoice_receipt',
      'renewal_reminder',
      'payment_reminder',
      'test_message',
    ];

    if (!type || !validTypes.includes(type)) {
      return res.status(400).json({ error: 'Valid notification type is required' });
    }

    // Optional caller verification via Firebase Admin SDK if token is present
    const authHeader = req.headers?.authorization;
    let verifiedRole = operatorRole;
    let verifiedGymId = gymId;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.split('Bearer ')[1];
      try {
        const admin = getFirebaseAdmin();
        const decoded = await admin.auth().verifyIdToken(idToken);
        const userDoc = await admin.firestore().collection('users').doc(decoded.uid).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          verifiedGymId = userData.gymId || gymId;
          verifiedRole = userData.role || operatorRole;

          // Cross-tenant verification: caller cannot dispatch messages for another gym
          if (verifiedGymId !== gymId) {
            return res.status(403).json({
              error: 'Forbidden: You are not authorized to dispatch notifications for this gym tenant.',
            });
          }
        }
      } catch (authErr: any) {
        // If not in local demo mode, reject invalid token
        if (process.env.NODE_ENV === 'production') {
          return res.status(401).json({ error: 'Authentication required or invalid session.' });
        }
      }
    }

    // Role verification
    if (!['owner', 'manager', 'trainer'].includes(verifiedRole)) {
      return res.status(403).json({
        error: `Forbidden: role "${verifiedRole}" cannot dispatch WhatsApp reminders.`,
      });
    }

    // Attempt to pass Firestore instance if Firebase Admin is configured
    let firestoreDb: any = null;
    try {
      firestoreDb = getFirebaseAdmin().firestore();
    } catch {
      // In-memory fallback
    }

    const result = await sendSingleWhatsAppReminder({
      gymId: verifiedGymId,
      memberId,
      type,
      membershipId,
      testPhoneNumber,
      receiptNumber,
      paidAmountNumber,
      paymentMethod,
      receiptUrl,
      db: firestoreDb,
      operatorRole: verifiedRole,
    });

    return res.status(200).json(result);
  } catch (err: any) {
    console.error('[API Notification Send Error]:', err);
    return res.status(500).json({ error: err.message || 'Internal notification dispatch error' });
  }
}
