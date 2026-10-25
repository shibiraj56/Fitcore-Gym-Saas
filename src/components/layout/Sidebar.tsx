import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Tags,
  CreditCard,
  UserCheck,
  Receipt,
  TrendingDown,
  UserCog,
  BarChart3,
  Settings,
  HelpCircle,
  Building2,
  ChevronDown,
  Check,
  Menu,
  X,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DEMO_GYMS } from '../../data/demoData';

interface SidebarProps {
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, setIsMobileOpen }) => {
  const { currentGym, switchDemoTenant, isDemoMode, exitDemoMode, userProfile } = useAuth();
  const navigate = useNavigate();
  const [gymDropdownOpen, setGymDropdownOpen] = useState(false);

  const handleExitDemo = () => {
    exitDemoMode();
    navigate('/login');
  };

  const currentRole = userProfile?.role || 'owner';

  const allNavItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Members', to: '/members', icon: Users, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Workout Plans', to: '/plans', icon: Tags, roles: ['owner', 'manager', 'trainer'] },
    { label: 'Billing', to: '/memberships', icon: CreditCard, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Attendance', to: '/attendance', icon: UserCheck, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Payments', to: '/payments', icon: Receipt, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Subscription Settings', to: '/settings', icon: Settings, roles: ['owner', 'manager', 'trainer'] },
    { label: 'Expenses', to: '/expenses', icon: TrendingDown, roles: ['owner', 'manager', 'trainer'] },
    { label: 'Staff', to: '/staff', icon: UserCog, roles: ['owner', 'trainer'] },
    { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['owner', 'manager', 'trainer'] },
  ];

  const navItems = allNavItems.filter((item) => item.roles.includes(currentRole));

  const handleTenantSwitch = (gymId: string) => {
    switchDemoTenant(gymId);
    setGymDropdownOpen(false);
  };

  const navContent = (
    <div className="flex flex-col h-full bg-navy-900 text-white select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-navy-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-500 flex items-center justify-center font-bold text-white shadow-lg tracking-wider text-sm ring-2 ring-brand-500/20">
              SR
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold tracking-tight text-white text-sm">SR CODE LABS</span>
              </div>
              <span className="text-[11px] text-navy-400 font-medium block">FitCore Gym SaaS</span>
            </div>
          </div>
          {/* Close for mobile */}
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-navy-400 hover:text-white hover:bg-navy-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Gym Identity / Switcher */}
        <div className="relative mt-4">
          <div
            onClick={() => {
              if (isDemoMode) {
                setGymDropdownOpen(!gymDropdownOpen);
              }
            }}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl bg-navy-800/80 border border-navy-700/60 transition-all text-left ${
              isDemoMode ? 'cursor-pointer hover:bg-navy-800 group' : 'cursor-default'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-500 flex-shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-white truncate leading-tight">
                  {currentGym?.name || 'Select Gym'}
                </p>
                <p className="text-[10px] text-navy-400 uppercase tracking-wider font-mono">
                  {currentGym?.code || 'GYM'} • {isDemoMode ? 'Demo Tenant' : 'Authorized Tenant'}
                </p>
              </div>
            </div>
            {isDemoMode && (
              <ChevronDown className="w-4 h-4 text-navy-400 group-hover:text-white transition-colors flex-shrink-0" />
            )}
          </div>

          {/* Tenant Switcher Dropdown (Strictly available in Demo Preview Mode only) */}
          {isDemoMode && gymDropdownOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-navy-800 rounded-xl border border-navy-700 shadow-xl z-30 p-1.5">
              <div className="px-2.5 py-1 text-[10px] font-semibold text-navy-400 uppercase tracking-wider flex items-center justify-between">
                <span>Demo Tenants</span>
                {isDemoMode && (
                  <span className="text-[9px] bg-brand-500/20 text-brand-400 px-1.5 py-0.5 rounded font-mono">
                    LIVE DEMO
                  </span>
                )}
              </div>
              {DEMO_GYMS.map((gym) => (
                <button
                  key={gym.id}
                  onClick={() => handleTenantSwitch(gym.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    currentGym?.id === gym.id
                      ? 'bg-brand-500 text-white'
                      : 'text-navy-300 hover:bg-navy-700/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-mono text-[10px] uppercase font-bold opacity-80">{gym.code}</span>
                    <span className="truncate">{gym.name}</span>
                  </div>
                  {currentGym?.id === gym.id && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Navigation Items */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-navy-400">
          Management
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                  isActive
                    ? 'bg-brand-500 text-white shadow-subtle'
                    : 'text-navy-300 hover:text-white hover:bg-navy-800'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Support & Footer */}
      <div className="p-3 border-t border-navy-800 space-y-2">
        {isDemoMode && (
          <button
            onClick={handleExitDemo}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-brand-400 hover:text-brand-300 border border-navy-700 text-xs font-semibold transition-all shadow-subtle group"
          >
            <LogOut className="w-3.5 h-3.5 text-brand-400 group-hover:translate-x-0.5 transition-transform" />
            <span>Exit Demo Mode</span>
          </button>
        )}

        <div className="p-3 rounded-xl bg-gradient-to-br from-navy-800 to-navy-800/40 border border-navy-700/60">
          <div className="flex items-center gap-2 text-brand-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Tenant Ready</span>
          </div>
          <p className="text-[11px] text-navy-400 mt-1 leading-snug">
            Young Fitness & Young Zone data isolated by strict tenant boundary.
          </p>
        </div>

        <div className="flex items-center justify-between px-3 py-2 text-xs text-navy-400">
          <span className="flex items-center gap-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Support v1.0</span>
          </span>
          <span className="font-mono text-[10px] text-navy-500">SR CL</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col flex-shrink-0 h-screen sticky top-0 border-r border-navy-800 z-20">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-navy-900/70 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
