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
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DEMO_GYMS } from '../../data/demoData';
import { GymStackIcon, GymStackLogo } from '../common/GymStackLogo';

interface SidebarProps {
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  isCollapsed?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, setIsMobileOpen, isCollapsed = false }) => {
  const { currentGym, switchDemoTenant, isDemoMode, exitDemoMode, userProfile } = useAuth();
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
    { label: 'Subscription Settings', to: '/settings', icon: Settings, roles: ['owner'] },
    { label: 'Expenses', to: '/expenses', icon: TrendingDown, roles: ['owner', 'manager'] },
    { label: 'Staff', to: '/staff', icon: UserCog, roles: ['owner'] },
    { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['owner', 'manager'] },
  ];

  const allowedOperational = operationalNavItems.filter((item) => item.roles.includes(currentRole));
  const allowedCommercial = commercialNavItems.filter((item) => item.roles.includes(currentRole));

  const handleTenantSwitch = (gymId: string) => {
    switchDemoTenant(gymId);
    setGymDropdownOpen(false);
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#100F17] text-white select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#302B3C]">
        <div className="flex items-center justify-between">
          {isCollapsed ? (
            <div className="mx-auto" title="GymStack — Gym Management">
              <GymStackIcon size="lg" className="shadow-violet-subtle" alt="GymStack — Gym Management" />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <GymStackIcon size="lg" className="shadow-violet-subtle" alt="GymStack — Gym Management" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold tracking-tight text-white text-base font-sans">
                    Gym<span className="text-brand-400">Stack</span>
                  </span>
                </div>
                <span className="text-[10px] text-navy-400 font-bold tracking-wider uppercase block">
                  Gym Management
                </span>
              </div>
            </div>
          )}
          {/* Close for mobile */}
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-navy-400 hover:text-white hover:bg-[#201D2B] transition-colors"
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
            className={`w-full flex items-center justify-between p-2.5 rounded-xl bg-[#17151F] border border-[#302B3C] transition-all text-left ${
              isDemoMode ? 'cursor-pointer hover:bg-[#201D2B] hover:border-brand-500/40 group shadow-subtle' : 'cursor-default'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {currentGym?.logoUrl ? (
                <div className="w-8 h-8 rounded-lg bg-[#100F17] border border-[#302B3C] flex items-center justify-center p-1 flex-shrink-0 overflow-hidden shadow-sm">
                  <img
                    src={currentGym.logoUrl}
                    alt={currentGym.name}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-brand-500/15 border border-brand-500/30 flex items-center justify-center text-brand-400 flex-shrink-0 font-bold text-xs">
                  {currentGym?.code || 'GS'}
                </div>
              )}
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
            <div className="absolute top-full left-0 right-0 mt-2 bg-[#201D2B] rounded-xl border border-[#302B3C] shadow-2xl z-30 p-1.5">
              <div className="px-2.5 py-1 text-[10px] font-semibold text-navy-400 uppercase tracking-wider flex items-center justify-between">
                <span>Demo Tenants</span>
                {isDemoMode && (
                  <span className="text-[9px] bg-brand-500/20 text-brand-300 px-1.5 py-0.5 rounded font-mono border border-brand-500/30">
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
                      ? 'bg-brand-500 text-white shadow-violet-subtle'
                      : 'text-navy-300 hover:bg-[#292536] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {gym.logoUrl ? (
                      <div className="w-5 h-5 rounded bg-[#100F17] p-0.5 flex items-center justify-center flex-shrink-0 overflow-hidden">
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
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-navy-400">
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
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                      isActive
                        ? 'bg-brand-500/20 text-white border-l-2 border-brand-400 font-semibold shadow-violet-subtle'
                        : 'text-navy-300 hover:text-white hover:bg-[#201D2B]'
                    }`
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
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-navy-400">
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
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                      isActive
                        ? 'bg-brand-500/20 text-white border-l-2 border-brand-400 font-semibold shadow-violet-subtle'
                        : 'text-navy-300 hover:text-white hover:bg-[#201D2B]'
                    }`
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
      <div className="p-3 border-t border-[#302B3C] space-y-2">
        {isDemoMode && (
          <button
            onClick={handleExitDemo}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#201D2B] hover:bg-[#292536] text-brand-300 border border-[#302B3C] text-xs font-semibold transition-all shadow-subtle group"
          >
            <LogOut className="w-3.5 h-3.5 text-brand-400 group-hover:translate-x-0.5 transition-transform" />
            <span>Exit Demo Mode</span>
          </button>
        )}

        <div className="p-3 rounded-xl bg-[#17151F] border border-[#302B3C]">
          <div className="flex items-center gap-2 text-brand-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Tenant Ready</span>
          </div>
          <p className="text-[11px] text-navy-400 mt-1 leading-snug">
            Young Fitness & Young Zone data isolated by strict tenant boundary.
          </p>
        </div>

        <div className="flex items-center justify-between px-3 py-2 text-[11px] text-navy-400">
          <span className="flex items-center gap-1.5 font-medium text-navy-300">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shadow-violet-subtle" />
            <span>GymStack v2.0</span>
          </span>
          <span className="text-[10px] text-navy-500">
            by <strong className="font-semibold text-navy-400">SR CODE LABS</strong>
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col flex-shrink-0 h-[100dvh] max-h-screen sticky top-0 border-r border-[#302B3C] z-20">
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
