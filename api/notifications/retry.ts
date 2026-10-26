/**
 * GymStack Serverless API Handler
 * POST /api/notifications/retry
 * Retries dispatching an eligible failed WhatsApp notification
 */

import { handleCors } from './corsHelper.js';
import { retryFailedNotification } from '../../server/whatsapp/notificationService.js';
import { getFirebaseAdmin } from '../../server/trainerAuth.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const { gymId, notificationId, operatorRole = 'owner' } = req.body || {};

    if (!gymId) {
      return res.status(400).json({ error: 'gymId is required' });
    }

    if (!notificationId) {
      return res.status(400).json({ error: 'notificationId is required' });
    }

    // Role & Tenant Verification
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

          if (verifiedGymId !== gymId) {
            return res.status(403).json({
              error: 'Forbidden: You cannot retry notifications for another gym tenant.',
            });
          }
        }
      } catch (authErr: any) {
        if (process.env.NODE_ENV === 'production') {
          return res.status(401).json({ error: 'Authentication required or invalid session.' });
        }
      }
    }

    if (!['owner', 'manager', 'trainer'].includes(verifiedRole)) {
      return res.status(403).json({
        error: `Forbidden: role "${verifiedRole}" cannot retry notifications.`,
      });
    }

    let firestoreDb: any = null;
    try {
      firestoreDb = getFirebaseAdmin().firestore();
    } catch {}

    const result = await retryFailedNotification({
      gymId: verifiedGymId,
      notificationId,
      db: firestoreDb,
      operatorRole: verifiedRole,
    });

    return res.status(200).json(result);
  } catch (err: any) {
    console.error('[API Notification Retry Error]:', err);
    return res.status(500).json({ error: err.message || 'Internal retry error' });
  }
}
