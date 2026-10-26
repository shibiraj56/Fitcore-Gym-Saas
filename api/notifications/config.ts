/**
 * GymStack Serverless API Handler
 * GET, POST /api/notifications/config
 * Manages gym WhatsApp configuration without exposing secret server credentials
 */

import { handleCors } from './corsHelper.js';
import { getGymWhatsAppConfig, saveGymWhatsAppConfig } from '../../server/whatsapp/notificationService.js';
import { getFirebaseAdmin } from '../../server/trainerAuth.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'GET, POST, OPTIONS')) return;

  let firestoreDb: any = null;
  try {
    firestoreDb = getFirebaseAdmin().firestore();
  } catch {}

  const gymId = (req.query?.gymId as string) || req.body?.gymId;

  if (!gymId) {
    return res.status(400).json({ error: 'gymId is required' });
  }

  // Caller Verification & Role Authorization
  let verifiedRole = (req.headers?.['x-user-role'] as string) || req.query?.operatorRole || req.body?.operatorRole || 'owner';
  let verifiedGymId = gymId;

  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.split('Bearer ')[1];
    try {
      const admin = getFirebaseAdmin();
      const decoded = await admin.auth().verifyIdToken(idToken);
      const userDoc = await admin.firestore().collection('users').doc(decoded.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        verifiedGymId = userData.gymId || gymId;
        verifiedRole = userData.role || verifiedRole;

        if (verifiedGymId !== gymId) {
          return res.status(403).json({
            error: '403 Forbidden: You cannot access configuration for another gym tenant.',
          });
        }
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        return res.status(401).json({ error: 'Authentication required or invalid session.' });
      }
    }
  }

  // Trainers are strictly forbidden from facility / subscription settings
  if (verifiedRole === 'trainer') {
    return res.status(403).json({
      error: '403 Forbidden: Trainers are not permitted to access or modify facility subscription settings or notification configurations.',
    });
  }

  // GET: Fetch configuration
  if (req.method === 'GET') {
    try {
      const config = await getGymWhatsAppConfig(gymId, firestoreDb);
      return res.status(200).json({ config });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to fetch config' });
    }
  }

  // POST: Update configuration
  if (req.method === 'POST') {
    try {
      const updates = req.body?.updates || {};
      const updated = await saveGymWhatsAppConfig(gymId, updates, firestoreDb);
      return res.status(200).json({ success: true, config: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to update config' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
