import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  User,
  LogOut,
  Settings,
  HelpCircle,
  ExternalLink,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';

interface TopNavProps {
  onToggleMobileMenu: () => void;
  onOpenCheckIn?: () => void;
  onOpenAddMember?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  onToggleMobileMenu,
  onOpenCheckIn,
  onOpenAddMember,
}) => {
  const { userProfile, currentGym, signOut, isDemoMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const getPageTitle = (pathname: string): { title: string; subtitle: string } => {
    switch (pathname) {
      case '/':
        return { title: 'Executive Overview', subtitle: 'Live business analytics & daily operations' };
      case '/members':
        return { title: 'Members Directory', subtitle: 'Manage gym registrations, profiles & contact details' };
      case '/plans':
        return { title: 'Workout Plans', subtitle: 'Configure workout packages, durations, pricing & features' };
      case '/memberships':
        return { title: 'Billing & Subscriptions', subtitle: 'Track member plans, validity, renewals & dues' };
      case '/attendance':
        return { title: 'Attendance & Check-in', subtitle: 'Real-time front desk attendance verification' };
      case '/payments':
        return { title: 'Payments & Invoicing', subtitle: 'Transaction records, dues, and GST receipts' };
      case '/expenses':
        return { title: 'Operating Expenses', subtitle: 'Track lease, utilities, salaries, and upkeep' };
      case '/staff':
        return { title: 'Staff & Trainers', subtitle: 'Team directory, roles, and shift assignments' };
      case '/reports':
        return { title: 'Business Reports', subtitle: 'Revenue, attendance, and membership audits' };
      case '/settings':
        return { title: 'Subscription Settings', subtitle: 'Facility profile, tax settings & branding' };
      case '/profile':
        return { title: 'My Account', subtitle: 'User credentials and security profile' };
      default:
        return { title: 'SR CODE LABS Gym SaaS', subtitle: 'FitCore Management Platform' };
    }
  };

  const pageInfo = getPageTitle(location.pathname);

  const notifications = [
    {
      id: 'notif-1',
      title: 'Arjun Verma membership expiring',
      time: '2 hours ago',
      unread: true,
    },
    {
      id: 'notif-2',
      title: 'Payment received: ₹24,000 via UPI',
      time: 'Yesterday',
      unread: false,
    },
    {
      id: 'notif-3',
      title: 'Preventive equipment AMC completed',
      time: '2 days ago',
      unread: false,
    },
  ];

  return (
    <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-surface-border">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
        {/* Left: Mobile Toggle & Page Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-lg text-navy-600 hover:bg-surface-hover hover:text-navy-900 transition-colors"
            title="Open Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-navy-900 leading-tight">
              {pageInfo.title}
            </h1>
            <p className="hidden sm:block text-xs text-navy-500 mt-0.5">
              {pageInfo.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Quick Actions, Notifications & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Action Buttons */}
          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={() => navigate('/attendance')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface-bg hover:bg-surface-hover border border-surface-border text-navy-700 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
              <span>Fast Check-in</span>
            </button>
            <button
              onClick={() => navigate('/members')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Member</span>
            </button>
            {isDemoMode && (
              <button
                onClick={() => {
                  signOut();
                  navigate('/login');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 transition-colors"
                title="Exit Demo Mode"
              >
                <LogOut className="w-3.5 h-3.5 text-amber-700" />
                <span>Exit Demo</span>
              </button>
            )}
          </div>

          {/* Help Button */}
          <div className="relative">
            <button
              onClick={() => setHelpOpen(!helpOpen)}
              className="p-2 rounded-lg text-navy-500 hover:text-navy-800 hover:bg-surface-hover transition-colors"
              title="Help & System Info"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {helpOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-dropdown border border-surface-border p-4 z-30">
                <h4 className="text-xs font-bold text-navy-900 uppercase tracking-wide">
                  SR CODE LABS SaaS Info
                </h4>
                <p className="text-xs text-navy-600 mt-1.5 leading-relaxed">
                  FitCore Multi-tenant SaaS is engineered for commercial gyms. Each gym tenant's data is strictly partitioned.
                </p>
                <div className="mt-3 pt-3 border-t border-surface-border space-y-1.5 text-xs text-navy-500">
                  <div className="flex justify-between">
                    <span>Active Tenant:</span>
                    <span className="font-semibold text-navy-800">{currentGym?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Currency:</span>
                    <span className="font-semibold text-navy-800">INR (₹)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Architecture:</span>
                    <span className="font-semibold text-emerald-600">Multi-Tenant v1.0</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative p-2 rounded-lg text-navy-500 hover:text-navy-800 hover:bg-surface-hover transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-500 ring-2 ring-white" />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-dropdown border border-surface-border p-2 z-30">
                <div className="flex items-center justify-between px-3 py-2 border-b border-surface-border">
                  <span className="text-xs font-bold text-navy-900">Notifications</span>
                  <span className="text-[10px] font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">
                    1 New
                  </span>
                </div>
                <div className="divide-y divide-surface-border">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-3 text-xs hover:bg-surface-hover transition-colors rounded-lg ${
                        notif.unread ? 'bg-brand-50/40' : ''
                      }`}
                    >
                      <p className="font-medium text-navy-900">{notif.title}</p>
                      <p className="text-[10px] text-navy-500 mt-0.5">{notif.time}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2.5 p-1 sm:px-2 sm:py-1 rounded-xl hover:bg-surface-hover border border-transparent hover:border-surface-border transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-600 flex items-center justify-center font-bold text-xs">
                {userProfile?.displayName ? userProfile.displayName.charAt(0) : 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-navy-900 leading-tight">
                  {userProfile?.displayName || 'Gym Admin'}
                </p>
                <p className="text-[10px] text-navy-500 capitalize">
                  {userProfile?.role || 'Owner'}
                </p>
              </div>
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-dropdown border border-surface-border p-1.5 z-30">
                <div className="px-3 py-2 border-b border-surface-border">
                  <p className="text-xs font-bold text-navy-900">{userProfile?.displayName}</p>
                  <p className="text-[11px] text-navy-500 truncate">{userProfile?.email}</p>
                  <span className="inline-block mt-1 text-[10px] font-medium bg-surface-bg text-navy-700 px-2 py-0.5 rounded border border-surface-border">
                    {currentGym?.name}
                  </span>
                </div>
                <div className="py-1">
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-navy-700 hover:bg-surface-hover rounded-lg transition-colors"
                  >
                    <User className="w-4 h-4 text-navy-400" />
                    <span>My Profile</span>
                  </button>
                  {['owner', 'manager', 'trainer'].includes(userProfile?.role || 'owner') && (
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-navy-700 hover:bg-surface-hover rounded-lg transition-colors"
                    >
                      <Settings className="w-4 h-4 text-navy-400" />
                      <span>Subscription Settings</span>
                    </button>
                  )}
                </div>
                <div className="pt-1 border-t border-surface-border">
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      signOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>{isDemoMode ? 'Exit Demo Sandbox' : 'Sign Out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
