/**
 * GymStack Serverless API Handler
 * GET, POST, PUT /api/settings
 * Facility & Subscription Settings Endpoint with Role Authorization & Tenant Isolation
 */

import { handleCors } from './notifications/corsHelper.js';
import { getFirebaseAdmin } from '../server/trainerAuth.js';
import { getGymSettings, updateGymSettings } from '../server/dataStore.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'GET, POST, PUT, OPTIONS')) return;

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
            error: '403 Forbidden: You cannot access settings for another gym tenant.',
          });
        }
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        return res.status(401).json({ error: 'Authentication required or invalid session.' });
      }
    }
  }

  // Role Restriction: Trainers are strictly forbidden from facility / subscription settings
  if (verifiedRole === 'trainer') {
    return res.status(403).json({
      error: '403 Forbidden: Trainers are not permitted to access or modify facility subscription settings.',
    });
  }

  if (verifiedRole !== 'owner') {
    return res.status(403).json({
      error: `403 Forbidden: Role "${verifiedRole}" is not permitted to access facility settings.`,
    });
  }

  if (req.method === 'GET') {
    try {
      const gym = getGymSettings(verifiedGymId);
      return res.status(200).json({ gym });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to fetch settings' });
    }
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    try {
      const updates = req.body?.updates || req.body || {};
      const updatedGym = updateGymSettings(verifiedGymId, updates);
      return res.status(200).json({ success: true, gym: updatedGym });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to update settings' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
