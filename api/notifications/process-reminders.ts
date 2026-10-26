/**
 * GymStack Serverless API Handler
 * POST /api/notifications/process-reminders
 * Executes scheduled daily reminder job for a gym tenant or system cron
 */

import { handleCors } from './corsHelper.js';
import { processDailyRemindersJob } from '../../server/whatsapp/notificationService.js';
import { getFirebaseAdmin } from '../../server/trainerAuth.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const { gymId, currentDateStr } = req.body || {};
    const cronSecretHeader = req.headers?.['x-cron-secret'];
    const authHeader = req.headers?.authorization;

    // Authorization: Must provide valid CRON_SECRET or authenticated user session
    const isCronAuthorized =
      Boolean(process.env.CRON_SECRET) && cronSecretHeader === process.env.CRON_SECRET;

    let targetGymId = gymId;

    if (!isCronAuthorized) {
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        if (process.env.NODE_ENV === 'production') {
          return res.status(401).json({ error: 'Unauthorized: CRON_SECRET or user authorization required' });
        }
      } else {
        const idToken = authHeader.split('Bearer ')[1];
        try {
          const admin = getFirebaseAdmin();
          const decoded = await admin.auth().verifyIdToken(idToken);
          const userDoc = await admin.firestore().collection('users').doc(decoded.uid).get();
          if (userDoc.exists) {
            const userData = userDoc.data();
            targetGymId = userData.gymId || gymId;
            if (targetGymId !== gymId) {
              return res.status(403).json({ error: 'Tenant breach: Cannot run job for another gym.' });
            }
          }
        } catch (err: any) {
          if (process.env.NODE_ENV === 'production') {
            return res.status(401).json({ error: 'Invalid authentication session.' });
          }
        }
      }
    }

    if (!targetGymId) {
      return res.status(400).json({ error: 'gymId is required to process reminders.' });
    }

    let firestoreDb: any = null;
    try {
      firestoreDb = getFirebaseAdmin().firestore();
    } catch {}

    const jobResult = await processDailyRemindersJob({
      gymId: targetGymId,
      db: firestoreDb,
      currentDateStr,
    });

    return res.status(200).json(jobResult);
  } catch (err: any) {
    console.error('[API Process Reminders Error]:', err);
    return res.status(500).json({ error: err.message || 'Internal reminder processor error' });
  }
}
