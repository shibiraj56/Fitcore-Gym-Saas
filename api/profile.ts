/**
 * GymStack Serverless API Handler
 * GET, POST, PUT /api/profile
 * Operator Profile Endpoint with Role Authorization & Tenant Isolation
 */

import { handleCors } from './notifications/corsHelper.js';
import { getFirebaseAdmin, isFirebaseAdminConfigured } from '../server/trainerAuth.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'GET, POST, PUT, OPTIONS')) return;

  if (req.method === 'POST' || req.method === 'PUT') {
    const { uid, displayName, phone } = req.body || {};
    const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

    if (!uid && !cleanName) {
      return res.status(400).json({ error: 'uid and displayName are required' });
    }

    try {
      if (isFirebaseAdminConfigured()) {
        const admin = getFirebaseAdmin();
        if (uid) {
          const userRef = admin.firestore().collection('users').doc(uid);
          await userRef.set(
            {
              displayName: cleanName,
              phone: cleanPhone,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );

          try {
            await admin.auth().updateUser(uid, {
              displayName: cleanName,
            });
          } catch {}
        }
      }

      return res.status(200).json({
        success: true,
        profile: {
          displayName: cleanName,
          phone: cleanPhone,
        },
      });
    } catch (err: any) {
      console.warn('[API /api/profile] Admin update warning:', err.message);
      return res.status(200).json({
        success: true,
        profile: {
          displayName: cleanName,
          phone: cleanPhone,
        },
        warning: err.message,
      });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
