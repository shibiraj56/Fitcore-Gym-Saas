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
  Building2,
  ChevronDown,
  Check,
  Menu,
  X,
  Sparkles,
  LogOut,
  MessageSquare,
  Bell,
  Shield,
  DollarSign,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DEMO_GYMS } from '../../data/demoData';
import { GymStackIcon } from '../common/GymStackLogo';
import { useTheme } from '../../context/ThemeContext';
import { clsx } from 'clsx';

interface SidebarProps {
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  isCollapsed?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, setIsMobileOpen, isCollapsed = false }) => {
  const { currentGym, switchDemoTenant, isDemoMode, exitDemoMode, userProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [gymDropdownOpen, setGymDropdownOpen] = useState(false);

  const handleExitDemo = () => {
    exitDemoMode();
    navigate('/login');
  };

  const currentRole = userProfile?.role || 'owner';

  const operationalNavItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Members', to: '/members', icon: Users, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Workout Plans', to: '/plans', icon: Tags, roles: ['owner', 'manager', 'trainer'] },
    { label: 'Attendance', to: '/attendance', icon: UserCheck, roles: ['owner', 'manager', 'staff', 'trainer'] },
  ];

  const commercialNavItems = [
    { label: 'Billing', to: '/memberships', icon: CreditCard, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'Payments', to: '/payments', icon: Receipt, roles: ['owner', 'manager', 'staff', 'trainer'] },
    { label: 'WhatsApp Alerts', to: '/notifications', icon: MessageSquare, roles: ['owner', 'manager', 'trainer'] },
    { label: 'Expenses', to: '/expenses', icon: TrendingDown, roles: ['owner', 'manager'] },
    { label: 'Staff', to: '/staff', icon: UserCog, roles: ['owner'] },
    { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['owner', 'manager'] },
    { label: 'Subscription Settings', to: '/settings', icon: Settings, roles: ['owner'] },
  ];

  const allowedOperational = operationalNavItems.filter((item) => item.roles.includes(currentRole));
  const allowedCommercial = commercialNavItems.filter((item) => item.roles.includes(currentRole));

  const handleTenantSwitch = (gymId: string) => {
    switchDemoTenant(gymId);
    setGymDropdownOpen(false);
  };

  const themeLabels: Record<string, string> = {
    light: 'Light',
    dark: 'Dark',
    premium: 'Premium',
  };

  const themeIcons: Record<string, React.ReactNode> = {
    light: <span className="w-4 h-4 rounded-full bg-amber-400" />,
    dark: <span className="w-4 h-4 rounded-full bg-slate-800 border border-slate-600" />,
    premium: <span className="w-4 h-4 rounded-full bg-gradient-to-r from-violet-500 to-violet-300" />,
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white text-[#171827] select-none border-r border-[#E8EAF1]">
      {/* Brand Header */}
      <div className="p-4 border-b border-[#E8EAF1]">
        <div className="flex items-center justify-between">
          {isCollapsed ? (
            <div className="mx-auto" title="GymStack — Gym Management">
              <GymStackIcon size="lg" className="shadow-[0_2px_8px_rgba(124,58,237,0.15)]" alt="GymStack" />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <GymStackIcon size="lg" className="shadow-[0_2px_8px_rgba(124,58,237,0.15)]" alt="GymStack" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold tracking-tight text-[#171827] text-base font-sans">
                    Gym<span className="text-[#7C3AED]">Stack</span>
                  </span>
                </div>
                <span className="text-[10px] text-[#667085] font-bold tracking-wider uppercase block">
                  Gym Management
                </span>
              </div>
            </div>
          )}
          {/* Close for mobile */}
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-[#667085] hover:text-[#171827] hover:bg-[#F8F9FC] transition-colors"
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
            className={clsx(
              'w-full flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FC] border transition-all text-left',
              isDemoMode
                ? 'border-[#E8EAF1] cursor-pointer hover:bg-white hover:border-[#7C3AED]/40 hover:shadow-xs group'
                : 'border-[#E8EAF1] cursor-default'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {currentGym?.logoUrl ? (
                <div className="w-8 h-8 rounded-lg bg-white border border-[#E8EAF1] flex items-center justify-center p-1 flex-shrink-0 overflow-hidden shadow-xs">
                  <img
                    src={currentGym.logoUrl}
                    alt={currentGym.name}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#F3EEFF] border border-[#7C3AED]/30 flex items-center justify-center text-[#7C3AED] flex-shrink-0 font-bold text-xs">
                  {currentGym?.code || 'GS'}
                </div>
              )}
              <div className="truncate">
                <p className="text-xs font-semibold text-[#171827] truncate leading-tight">
                  {currentGym?.name || 'Select Gym'}
                </p>
                <p className="text-[10px] text-[#667085] uppercase tracking-wider font-mono">
                  {currentGym?.code || 'GYM'} • {isDemoMode ? 'Demo Tenant' : 'Authorized Tenant'}
                </p>
              </div>
            </div>
            {isDemoMode && (
              <ChevronDown className="w-4 h-4 text-[#667085] group-hover:text-[#171827] transition-colors flex-shrink-0" />
            )}
          </div>

          {/* Tenant Switcher Dropdown (Strictly available in Demo Preview Mode only) */}
          {isDemoMode && gymDropdownOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-[#E8EAF1] shadow-[0_10px_25px_rgba(16,24,40,0.1)] z-30 p-1.5 animate-fade-in">
              <div className="px-2.5 py-1 text-[10px] font-semibold text-[#667085] uppercase tracking-wider flex items-center justify-between">
                <span>Demo Tenants</span>
                {isDemoMode && (
                  <span className="text-[9px] bg-[#F3EEFF] text-[#7C3AED] px-1.5 py-0.5 rounded font-mono border border-[#7C3AED]/20 font-semibold">
                    LIVE DEMO
                  </span>
                )}
              </div>
              {DEMO_GYMS.map((gym) => (
                <button
                  key={gym.id}
                  onClick={() => handleTenantSwitch(gym.id)}
                  className={clsx(
                    'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all',
                    currentGym?.id === gym.id
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827]'
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    {gym.logoUrl ? (
                      <div className="w-5 h-5 rounded bg-white p-0.5 flex items-center justify-center flex-shrink-0 overflow-hidden border border-[#E8EAF1]">
                        <img src={gym.logoUrl} alt={gym.name} className="max-w-full max-h-full object-contain" />
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] uppercase font-bold opacity-80">{gym.code}</span>
                    )}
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
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {/* Operations Section */}
        {allowedOperational.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
              Operations
            </div>
            {allowedOperational.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setIsMobileOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all group',
                      isActive
                        ? 'bg-[#F3EEFF] text-[#7C3AED] font-semibold border-l-2 border-[#7C3AED] shadow-xs'
                        : 'text-[#475467] hover:text-[#171827] hover:bg-[#F8F9FC]'
                    )
                  }
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}

        {/* Commercial & Governance Section */}
        {allowedCommercial.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
              Commercial & Finance
            </div>
            {allowedCommercial.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setIsMobileOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all group',
                      isActive
                        ? 'bg-[#F3EEFF] text-[#7C3AED] font-semibold border-l-2 border-[#7C3AED] shadow-xs'
                        : 'text-[#475467] hover:text-[#171827] hover:bg-[#F8F9FC]'
                    )
                  }
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}
      </div>

      {/* Support & Footer */}
      <div className="p-3 border-t border-[#E8EAF1] space-y-3 bg-[#FAFAFC]">
        {isDemoMode && (
          <button
            onClick={handleExitDemo}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-[#F3EEFF] text-[#7C3AED] border border-[#E8EAF1] hover:border-[#7C3AED]/40 text-xs font-semibold transition-all shadow-xs group"
          >
            <LogOut className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            <span>Exit Demo Mode</span>
          </button>
        )}

        <div className="flex items-center justify-between px-3 py-2 text-[11px] text-[#667085]">
          <span className="flex items-center gap-1.5 font-medium text-[#475467]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
            <span>GymStack v2.0</span>
          </span>
          <span className="text-[10px] text-[#667085]">
            by <strong className="font-semibold text-[#171827]">SR CODE LABS</strong>
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col flex-shrink-0 h-[100dvh] max-h-screen sticky top-0 border-r border-[#E8EAF1] z-20 bg-white">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-[0_20px_40px_rgba(16,24,40,0.15)] z-10 bg-white">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};