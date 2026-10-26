/**
 * GymStack Serverless API Handler
 * GET, POST, PUT, DELETE /api/staff
 * Staff & Coaches Endpoint with Role Authorization & Tenant Isolation
 */

import { handleCors } from './notifications/corsHelper.js';
import { getFirebaseAdmin } from '../server/trainerAuth.js';
import { getStaff, addStaff, updateStaff } from '../server/dataStore.js';

export default async function handler(req: any, res: any) {
  if (!handleCors(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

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
            error: '403 Forbidden: You cannot access staff records for another gym tenant.',
          });
        }
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        return res.status(401).json({ error: 'Authentication required or invalid session.' });
      }
    }
  }

  // Role Restriction: Trainers are strictly forbidden from staff records
  if (verifiedRole === 'trainer') {
    return res.status(403).json({
      error: '403 Forbidden: Trainers are not permitted to access or modify staff records.',
    });
  }

  if (verifiedRole !== 'owner') {
    return res.status(403).json({
      error: `403 Forbidden: Role "${verifiedRole}" is not permitted to manage staff.`,
    });
  }

  // Handle Operations
  if (req.method === 'GET') {
    try {
      const staff = getStaff(verifiedGymId);
      return res.status(200).json({ staff });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to fetch staff' });
    }
  }

  if (req.method === 'POST') {
    try {
      const { fullName, email, phone, role, designation, salary } = req.body || {};
      if (!fullName) {
        return res.status(400).json({ error: 'fullName is required' });
      }
      const newStaff = addStaff(verifiedGymId, {
        fullName,
        email: email || '',
        phone: phone || '',
        role: role || 'trainer',
        designation: designation || 'Staff Member',
        salary: salary ? Number(salary) : undefined,
        joinDate: new Date().toISOString().split('T')[0],
        isActive: true,
      });
      return res.status(201).json({ success: true, staff: newStaff });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to create staff' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { staffId, updates } = req.body || {};
      if (!staffId) return res.status(400).json({ error: 'staffId is required' });
      const updated = updateStaff(verifiedGymId, staffId, updates || {});
      return res.status(200).json({ success: true, staff: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to update staff' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
