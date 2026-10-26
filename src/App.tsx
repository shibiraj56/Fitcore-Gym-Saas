import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { UserRole } from './types/gym';

import { Login } from './pages/auth/Login';
import { AccessDenied } from './pages/auth/AccessDenied';
import { Dashboard } from './pages/dashboard/Dashboard';
import { MemberList } from './pages/members/MemberList';
import { PlansList } from './pages/plans/PlansList';
import { MembershipList } from './pages/memberships/MembershipList';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { PaymentsList } from './pages/payments/PaymentsList';
import { ExpensesList } from './pages/expenses/ExpensesList';
import { StaffList } from './pages/staff/StaffList';
import { ReportsPage } from './pages/reports/ReportsPage';
import { GymSettings } from './pages/settings/GymSettings';
import { UserProfilePage } from './pages/profile/UserProfile';
import { NotificationDashboard } from './pages/notifications/NotificationDashboard';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { userProfile, currentGym, loading, error, isDemoMode } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-bg flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-3 border-brand-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-semibold text-navy-700">Verifying tenant authorization...</p>
      </div>
    );
  }

  // If there's an explicit profile error or missing gym assignment in live mode
  if (error && !isDemoMode) {
    return <Navigate to="/access-denied" replace />;
  }

  // If no user profile or gym is assigned
  if (!userProfile || !currentGym) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RoleRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { userProfile, loading } = useAuth();

  if (loading) {
    return null;
  }

  const role = (userProfile?.role || 'staff') as UserRole;

  if (!allowedRoles.includes(role)) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/access-denied" element={<AccessDenied />} />

            {/* Authenticated Gym SaaS Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="members" element={<MemberList />} />
              <Route
                path="plans"
                element={
                  <RoleRoute allowedRoles={['owner', 'manager', 'trainer']}>
                    <PlansList />
                  </RoleRoute>
                }
              />
              <Route path="memberships" element={<MembershipList />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="payments" element={<PaymentsList />} />
              <Route
                path="expenses"
                element={
                  <RoleRoute allowedRoles={['owner', 'manager']}>
                    <ExpensesList />
                  </RoleRoute>
                }
              />
              <Route
                path="staff"
                element={
                  <RoleRoute allowedRoles={['owner']}>
                    <StaffList />
                  </RoleRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <RoleRoute allowedRoles={['owner', 'manager']}>
                    <ReportsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="notifications"
                element={
                  <RoleRoute allowedRoles={['owner', 'manager', 'trainer']}>
                    <NotificationDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <RoleRoute allowedRoles={['owner']}>
                    <GymSettings />
                  </RoleRoute>
                }
              />
              <Route path="profile" element={<UserProfilePage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
