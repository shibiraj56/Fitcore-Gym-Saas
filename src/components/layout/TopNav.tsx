import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  User,
  LogOut,
  ChevronDown,
  Settings,
  Shield,
  HelpCircle,
  Info,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GymStackIcon } from '../common/GymStackLogo';
import { clsx } from 'clsx';

interface TopNavProps {
  onToggleMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onToggleMobileMenu }) => {
  const { userProfile, currentGym, signOut, isDemoMode } = useAuth();
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const handleSignOut = () => {
    signOut();
    navigate('/login');
  };

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const notificationItems = [
    { id: '1', title: 'New member registered', description: 'John Doe joined Young Fitness', time: '2 min ago', unread: true },
    { id: '2', title: 'Payment received', description: '₹5,000 from Jane Smith', time: '15 min ago', unread: true },
    { id: '3', title: 'Membership expiring', description: 'Mike Johnson expires in 3 days', time: '1 hour ago', unread: false },
    { id: '4', title: 'Expense recorded', description: 'Rent payment - ₹25,000', time: '3 hours ago', unread: false },
  ];

  const unreadCount = notificationItems.filter(n => n.unread).length;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8EAF1]">
      <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile menu toggle + Mobile Brand + Page context */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Mobile menu button */}
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-lg text-[#667085] hover:text-[#171827] hover:bg-[#F8F9FC] transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Mobile brand icon */}
          <div className="md:hidden flex items-center gap-2">
            <GymStackIcon size="sm" alt="GymStack" />
            <span className="font-extrabold tracking-tight text-[#171827] text-sm">
              Gym<span className="text-[#7C3AED]">Stack</span>
            </span>
          </div>

          {/* Page title / context */}
          <div className="hidden sm:block">
            <span className="text-xs font-semibold text-[#667085] uppercase tracking-wider">
              {currentGym?.name || 'GymStack'}
            </span>
          </div>
        </div>

        {/* Right: Notifications, User menu */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className={clsx(
                'relative p-2 rounded-xl border transition-all',
                notificationsOpen
                  ? 'border-[#7C3AED] bg-[#F3EEFF] text-[#7C3AED]'
                  : 'border-[#E8EAF1] bg-white text-[#667085] hover:bg-[#F8F9FC] hover:text-[#171827] hover:border-[#7C3AED]/40'
              )}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={notificationsOpen}
              aria-haspopup="true"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center animate-bounce shadow-xs">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#E8EAF1] rounded-2xl shadow-[0_10px_25px_rgba(16,24,40,0.1)] z-50 overflow-hidden animate-fade-in">
                <div className="px-4 py-3 border-b border-[#E8EAF1] flex items-center justify-between bg-[#FAFAFC]">
                  <h3 className="text-sm font-semibold text-[#171827]">Notifications</h3>
                  <button className="text-xs font-medium text-[#7C3AED] hover:underline">Mark all read</button>
                </div>
                <div className="max-h-96 overflow-y-auto divide-y divide-[#E8EAF1]">
                  {notificationItems.map((notif) => (
                    <button
                      key={notif.id}
                      className={clsx(
                        'w-full px-4 py-3 text-left hover:bg-[#F8F9FC] transition-colors',
                        notif.unread && 'bg-[#F3EEFF]/40'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className={clsx(
                          'w-2 h-2 mt-2 flex-shrink-0 rounded-full',
                          notif.unread ? 'bg-[#7C3AED]' : 'bg-transparent border border-[#D0D5DD]'
                        )} />
                        <div className="flex-1 min-w-0">
                          <p className={clsx('text-sm font-medium', notif.unread ? 'text-[#171827] font-semibold' : 'text-[#475467]')}>
                            {notif.title}
                          </p>
                          <p className="text-xs text-[#667085] mt-0.5 truncate">{notif.description}</p>
                          <p className="text-[10px] text-[#98A2B3] mt-1">{notif.time}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="px-4 py-2.5 border-t border-[#E8EAF1] bg-[#FAFAFC]">
                  <button className="w-full text-xs font-medium text-[#667085] hover:text-[#7C3AED] transition-colors text-center">
                    View all notifications
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className={clsx(
                'flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all bg-white',
                userMenuOpen
                  ? 'border-[#7C3AED] bg-[#F3EEFF]'
                  : 'border-[#E8EAF1] hover:border-[#7C3AED]/40 hover:bg-[#F8F9FC]'
              )}
              aria-label="User menu"
              aria-expanded={userMenuOpen}
              aria-haspopup="true"
            >
              {userProfile?.avatarUrl ? (
                <img
                  src={userProfile.avatarUrl}
                  alt={userProfile.displayName}
                  className="w-8 h-8 rounded-full border border-[#E8EAF1] object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#F3EEFF] border border-[#7C3AED]/30 flex items-center justify-center text-[#7C3AED] font-bold text-sm">
                  {userProfile?.displayName?.charAt(0) || 'U'}
                </div>
              )}
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-[#171827] leading-tight truncate max-w-[140px]">
                  {userProfile?.displayName || 'User'}
                </p>
                <p className="text-[10px] text-[#667085] uppercase tracking-wider font-mono">
                  {userProfile?.role || 'staff'}
                </p>
              </div>
              <ChevronDown className={clsx('w-4 h-4 text-[#667085] flex-shrink-0 transition-transform', userMenuOpen && 'rotate-180')} />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E8EAF1] rounded-2xl shadow-[0_10px_25px_rgba(16,24,40,0.1)] z-50 overflow-hidden animate-fade-in">
                <div className="p-3 border-b border-[#E8EAF1] bg-[#FAFAFC]">
                  <p className="text-sm font-semibold text-[#171827]">{userProfile?.displayName || 'User'}</p>
                  <p className="text-xs text-[#667085]">{userProfile?.email || 'user@gymstack.com'}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/30">
                    {userProfile?.role || 'staff'}
                  </span>
                </div>
                <nav className="py-1">
                  <button className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors">
                    <User className="w-4 h-4 text-[#667085]" />
                    <span>Profile</span>
                  </button>
                  <button
                    onClick={() => navigate('/settings')}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[#667085]" />
                    <span>Settings</span>
                  </button>
                  <button className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors">
                    <HelpCircle className="w-4 h-4 text-[#667085]" />
                    <span>Help & Support</span>
                  </button>
                  <button
                    title="GymStack Platform Info"
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors"
                  >
                    <Info className="w-4 h-4 text-[#667085]" />
                    <span>About GymStack</span>
                  </button>
                </nav>
                <div className="border-t border-[#E8EAF1] p-1 bg-[#FAFAFC]">
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#EF4444] hover:bg-[#FEF2F2] rounded-lg transition-colors font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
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