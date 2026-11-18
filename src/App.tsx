import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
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
import { MemberPortalLogin } from './pages/portal/MemberPortalLogin';
import { MemberPortalDashboard } from './pages/portal/MemberPortalDashboard';
import { MemberPortalProvider } from './context/MemberPortalContext';
import { GymStackIcon } from './components/common/GymStackLogo';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { userProfile, currentGym, loading, error, isDemoMode } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-app)] flex flex-col items-center justify-center p-4 selection:bg-[var(--brand-primary)] selection:text-[var(--text-inverse)]">
        <div className="relative mb-6">
          <GymStackIcon size="2xl" className="filter drop-shadow-[0_4px_24px_var(--brand-glow)] animate-pulse" alt="GymStack" />
        </div>
        <div className="w-8 h-8 border-2 border-[var(--brand-primary)]/30 border-t-[var(--brand-primary)] rounded-full animate-spin mb-3 shadow-[0_0_20px_var(--brand-glow)]" />
        <p className="text-xs font-semibold text-[var(--text-secondary)] tracking-wide">Verifying tenant authorization...</p>
        <span className="text-[10px] text-[var(--text-muted)] mt-1 uppercase tracking-widest font-mono">GymStack Platform</span>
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
    <ThemeProvider defaultTheme="light" storageKey="gymstack-theme">
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <MemberPortalProvider>
              <Routes>
                {/* Public Auth Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/access-denied" element={<AccessDenied />} />

                {/* Public Member ID-Only Portal Routes */}
                <Route path="/portal" element={<MemberPortalLogin />} />
                <Route path="/portal/dashboard" element={<MemberPortalDashboard />} />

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
            </MemberPortalProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;