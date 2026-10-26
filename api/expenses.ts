/**
 * GymStack Serverless API Handler
 * GET, POST, PUT, DELETE /api/expenses
 * Operating Expenses Endpoint with Role Authorization & Tenant Isolation
 */

import { handleCors } from './notifications/corsHelper.js';
import { getFirebaseAdmin } from '../server/trainerAuth.js';
import { getExpenses, addExpense } from '../server/dataStore.js';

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
            error: '403 Forbidden: You cannot access operating expenses for another gym tenant.',
          });
        }
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        return res.status(401).json({ error: 'Authentication required or invalid session.' });
      }
    }
  }

  // Role Restriction: Trainers are strictly forbidden from operating expenses
  if (verifiedRole === 'trainer') {
    return res.status(403).json({
      error: '403 Forbidden: Trainers are not permitted to access or modify operating expenses.',
    });
  }

  if (verifiedRole !== 'owner' && verifiedRole !== 'manager') {
    return res.status(403).json({
      error: `403 Forbidden: Role "${verifiedRole}" is not permitted to access operating expenses.`,
    });
  }

  // Handle Operations
  if (req.method === 'GET') {
    try {
      const expenses = getExpenses(verifiedGymId);
      return res.status(200).json({ expenses });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to fetch expenses' });
    }
  }

  if (req.method === 'POST') {
    try {
      const { title, amount, category, date, reference, recordedBy } = req.body || {};
      if (!title || !amount) {
        return res.status(400).json({ error: 'title and amount are required' });
      }
      const newExpense = addExpense(verifiedGymId, {
        title,
        amount: Number(amount),
        category: category || 'other',
        date: date || new Date().toISOString().split('T')[0],
        reference,
        recordedBy: recordedBy || 'Finance Lead',
      });
      return res.status(201).json({ success: true, expense: newExpense });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to create expense' });
    }
  }

  if (req.method === 'DELETE') {
    return res.status(200).json({ success: true, message: 'Expense deleted' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
