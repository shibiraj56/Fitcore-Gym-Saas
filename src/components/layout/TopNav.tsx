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
import { GymStackIcon } from '../common/GymStackLogo';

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
      case '/notifications':
        return { title: 'WhatsApp Notifications', subtitle: 'Automated renewal alerts, pending balances & delivery log' };
      case '/settings':
        return { title: 'Subscription Settings', subtitle: 'Facility profile, tax settings & branding' };
      case '/profile':
        return { title: 'My Account', subtitle: 'User credentials and security profile' };
      default:
        return { title: 'GymStack', subtitle: 'Gym Management Platform' };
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
    <header className="sticky top-0 z-10 bg-[#100F17]/90 backdrop-blur-md border-b border-[#302B3C]">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
        {/* Left: Mobile Toggle & Page Title */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-lg text-navy-400 hover:bg-[#201D2B] hover:text-white transition-colors"
            title="Open Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="md:hidden flex-shrink-0">
            <GymStackIcon size="sm" alt="GymStack — Gym Management" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
              {pageInfo.title}
            </h1>
            <p className="hidden sm:block text-xs text-navy-400 mt-0.5">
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#201D2B] hover:bg-[#292536] border border-[#302B3C] text-navy-200 hover:text-white transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-400" />
              <span>Fast Check-in</span>
            </button>
            <button
              onClick={() => navigate('/members')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-brand-500 hover:bg-brand-600 text-white shadow-violet-subtle transition-all active:scale-95"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-colors"
                title="Exit Demo Mode"
              >
                <LogOut className="w-3.5 h-3.5 text-amber-400" />
                <span>Exit Demo</span>
              </button>
            )}
          </div>

          {/* Help Button */}
          <div className="relative">
            <button
              onClick={() => setHelpOpen(!helpOpen)}
              className="p-2 rounded-lg text-navy-400 hover:text-white hover:bg-[#201D2B] transition-colors"
              title="Help & System Info"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {helpOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-[#201D2B] rounded-xl shadow-dropdown border border-[#302B3C] p-4 z-30">
                <div className="flex items-center gap-2 mb-1">
                  <GymStackIcon size="xs" alt="GymStack" />
                  <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                    GymStack Platform Info
                  </h4>
                </div>
                <p className="text-xs text-navy-300 mt-1 leading-relaxed">
                  Your Gym. Everything Connected. Multi-tenant SaaS engineered for commercial gyms and studios. Powered by SR CODE LABS.
                </p>
                <div className="mt-3 pt-3 border-t border-[#302B3C] space-y-1.5 text-xs text-navy-400">
                  <div className="flex justify-between">
                    <span>Active Tenant:</span>
                    <span className="font-semibold text-white">{currentGym?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Currency:</span>
                    <span className="font-semibold text-white">INR (₹)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Architecture:</span>
                    <span className="font-semibold text-brand-400">Multi-Tenant v2.0</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative p-2 rounded-lg text-navy-400 hover:text-white hover:bg-[#201D2B] transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-400 ring-2 ring-[#100F17]" />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-[#201D2B] rounded-xl shadow-dropdown border border-[#302B3C] p-2 z-30">
                <div className="flex items-center justify-between px-3 py-2 border-b border-[#302B3C]">
                  <span className="text-xs font-bold text-white">Notifications</span>
                  <span className="text-[10px] font-semibold text-brand-300 bg-brand-500/20 px-2 py-0.5 rounded-full border border-brand-500/30">
                    1 New
                  </span>
                </div>
                <div className="divide-y divide-[#302B3C]">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-3 text-xs hover:bg-[#292536] transition-colors rounded-lg ${
                        notif.unread ? 'bg-brand-500/10' : ''
                      }`}
                    >
                      <p className="font-medium text-white">{notif.title}</p>
                      <p className="text-[10px] text-navy-400 mt-0.5">{notif.time}</p>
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
              className="flex items-center gap-2.5 p-1 sm:px-2 sm:py-1 rounded-xl hover:bg-[#201D2B] border border-transparent hover:border-[#302B3C] transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-brand-500/20 border border-brand-500/40 text-brand-300 flex items-center justify-center font-bold text-xs shadow-violet-subtle">
                {userProfile?.displayName ? userProfile.displayName.charAt(0) : 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-white leading-tight">
                  {userProfile?.displayName || 'Gym Admin'}
                </p>
                <p className="text-[10px] text-navy-400 capitalize">
                  {userProfile?.role || 'Owner'}
                </p>
              </div>
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-[#201D2B] rounded-xl shadow-dropdown border border-[#302B3C] p-1.5 z-30">
                <div className="px-3 py-2 border-b border-[#302B3C]">
                  <p className="text-xs font-bold text-white">{userProfile?.displayName}</p>
                  <p className="text-[11px] text-navy-400 truncate">{userProfile?.email}</p>
                  <span className="inline-block mt-1 text-[10px] font-medium bg-[#17151F] text-navy-300 px-2 py-0.5 rounded border border-[#302B3C]">
                    {currentGym?.name}
                  </span>
                </div>
                <div className="py-1">
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-navy-300 hover:text-white hover:bg-[#292536] rounded-lg transition-colors"
                  >
                    <User className="w-4 h-4 text-navy-400" />
                    <span>My Profile</span>
                  </button>
                  {['owner', 'manager'].includes(userProfile?.role || 'owner') && (
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-navy-300 hover:text-white hover:bg-[#292536] rounded-lg transition-colors"
                    >
                      <Settings className="w-4 h-4 text-navy-400" />
                      <span>Subscription Settings</span>
                    </button>
                  )}
                </div>
                <div className="pt-1 border-t border-[#302B3C]">
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      signOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-rose-400" />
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
