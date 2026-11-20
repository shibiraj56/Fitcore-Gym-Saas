import React, { useState, useRef, useEffect, useCallback } from 'react';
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
  CheckCheck,
  ExternalLink,
  Mail,
  Phone,
  Building,
  CheckCircle2,
  AlertCircle,
  Clock,
  DollarSign,
  UserCheck,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GymStackIcon, GymStackLogo } from '../common/GymStackLogo';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  appNotificationService,
  AppNotificationItem,
  NOTIFICATION_EVENT,
} from '../../services/appNotificationService';
import { clsx } from 'clsx';

interface TopNavProps {
  onToggleMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onToggleMobileMenu }) => {
  const { userProfile, currentGym, signOut, isDemoMode } = useAuth();
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [allNotificationsModalOpen, setAllNotificationsModalOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'renewal' | 'payment' | 'member' | 'unread'>('all');
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const gymId = (isDemoMode ? currentGym?.id : userProfile?.gymId || currentGym?.id) || '';
  const gymName = currentGym?.name || 'GymStack Facility';

  const loadRealNotifications = useCallback(async () => {
    if (!gymId) return;
    try {
      setLoadingNotifs(true);
      const items = await appNotificationService.getNotifications(gymId, gymName);
      setNotifications(items);
    } catch (err) {
      console.warn('[TopNav] Failed to load real notifications:', err);
    } finally {
      setLoadingNotifs(false);
    }
  }, [gymId, gymName]);

  useEffect(() => {
    loadRealNotifications();

    const handleDataChange = () => {
      loadRealNotifications();
    };

    window.addEventListener(NOTIFICATION_EVENT, handleDataChange);
    return () => window.removeEventListener(NOTIFICATION_EVENT, handleDataChange);
  }, [loadRealNotifications]);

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

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleMarkAllRead = () => {
    appNotificationService.markAllRead(gymId, notifications.map((n) => n.id));
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleClearAll = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const ids = notifications.map((n) => n.id);
    appNotificationService.clearAllNotifications(gymId, ids);
    setNotifications([]);
  };

  const handleClearNotification = (e: React.MouseEvent, notificationId: string) => {
    e.stopPropagation();
    appNotificationService.clearNotification(gymId, notificationId);
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
  };

  const handleNotificationClick = (item: AppNotificationItem) => {
    appNotificationService.markAsRead(gymId, item.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
    );
    setNotificationsOpen(false);
    if (item.link) {
      navigate(item.link);
    }
  };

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
              onClick={() => {
                const nextState = !notificationsOpen;
                setNotificationsOpen(nextState);
                if (nextState) {
                  loadRealNotifications();
                }
              }}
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
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-88 bg-white border border-[#E8EAF1] rounded-2xl shadow-[0_10px_25px_rgba(16,24,40,0.1)] z-50 overflow-hidden animate-fade-in">
                <div className="px-4 py-3 border-b border-[#E8EAF1] flex items-center justify-between bg-[#FAFAFC]">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#171827]">Notifications</h3>
                    {unreadCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F3EEFF] text-[#7C3AED]">
                        {unreadCount} new
                      </span>
                    ) : notifications.length > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[#F1F3F9] text-[#667085]">
                        {notifications.length}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-[#7C3AED] hover:underline flex items-center gap-1 cursor-pointer"
                        title="Mark all as read"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark read</span>
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        onClick={handleClearAll}
                        className="text-xs font-medium text-[#667085] hover:text-[#EF4444] hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                        title="Clear all notifications"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear all</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-96 overflow-y-auto divide-y divide-[#E8EAF1]">
                  {loadingNotifs && notifications.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#667085]">
                      Loading notifications...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center">
                      <Bell className="w-8 h-8 text-[#98A2B3] mx-auto mb-2 opacity-40" />
                      <p className="text-xs font-semibold text-[#171827]">No new notifications</p>
                      <p className="text-[11px] text-[#667085] mt-0.5">
                        All memberships, payments, and facility records are up to date.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notif) => {
                      let CategoryIcon = Bell;
                      let iconColor = 'text-[#7C3AED] bg-[#F3EEFF] border-[#DDD6FE]';
                      if (notif.category === 'renewal') {
                        CategoryIcon = Clock;
                        iconColor = 'text-amber-600 bg-amber-50 border-amber-200';
                      } else if (notif.category === 'member') {
                        CategoryIcon = UserCheck;
                        iconColor = 'text-[#7C3AED] bg-[#F3EEFF] border-[#DDD6FE]';
                      } else if (notif.category === 'payment') {
                        CategoryIcon = CheckCircle2;
                        iconColor = 'text-emerald-600 bg-emerald-50 border-emerald-200';
                      } else if (notif.category === 'expense') {
                        CategoryIcon = DollarSign;
                        iconColor = 'text-rose-600 bg-rose-50 border-rose-200';
                      }

                      return (
                        <div
                          key={notif.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleNotificationClick(notif)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleNotificationClick(notif);
                            }
                          }}
                          className={clsx(
                            'group relative w-full px-4 py-3 text-left hover:bg-[#F8F9FC] transition-colors cursor-pointer block',
                            notif.unread && 'bg-[#F3EEFF]/40'
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={clsx(
                                'w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5',
                                iconColor
                              )}
                            >
                              <CategoryIcon className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <p
                                  className={clsx(
                                    'text-xs leading-tight truncate',
                                    notif.unread ? 'text-[#171827] font-bold' : 'text-[#475467] font-semibold'
                                  )}
                                >
                                  {notif.title}
                                </p>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  {notif.unread && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => handleClearNotification(e, notif.id)}
                                    className="p-1 rounded text-[#98A2B3] hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                                    title="Dismiss notification"
                                    aria-label="Dismiss notification"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-[11px] text-[#667085] mt-0.5 line-clamp-2 leading-relaxed">
                                {notif.description}
                              </p>
                              <p className="text-[10px] text-[#98A2B3] mt-1 font-medium">{notif.time}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="px-4 py-2.5 border-t border-[#E8EAF1] bg-[#FAFAFC]">
                  <button
                    onClick={() => {
                      setNotificationsOpen(false);
                      setAllNotificationsModalOpen(true);
                    }}
                    className="w-full text-xs font-semibold text-[#667085] hover:text-[#7C3AED] transition-colors text-center cursor-pointer py-1"
                  >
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
                'flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all bg-white cursor-pointer',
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
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[#667085]" />
                    <span>Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#667085]" />
                    <span>Settings</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      setHelpModalOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4 text-[#667085]" />
                    <span>Help & Support</span>
                  </button>
                  <button
                    title="GymStack Platform Info"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setAboutModalOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#475467] hover:bg-[#F8F9FC] hover:text-[#171827] transition-colors cursor-pointer"
                  >
                    <Info className="w-4 h-4 text-[#667085]" />
                    <span>About GymStack</span>
                  </button>
                </nav>
                <div className="border-t border-[#E8EAF1] p-1 bg-[#FAFAFC]">
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-[#EF4444] hover:bg-[#FEF2F2] rounded-lg transition-colors font-medium cursor-pointer"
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

      {/* About GymStack Modal */}
      <Modal
        isOpen={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        title="GymStack Platform Info"
        description="Enterprise Gym & Facility Management SaaS"
        size="sm"
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] text-[#667085] font-medium">© 2026 SR CODE LABS</span>
            <Button size="sm" onClick={() => setAboutModalOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF1]">
            <GymStackLogo size="md" alt="GymStack" />
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-[#171827]">GymStack SaaS Engine</h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/20">
                  v2.0.0
                </span>
              </div>
              <p className="text-xs text-[#667085] mt-0.5">Engineered by SR CODE LABS</p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] bg-white">
              <span className="text-[#667085] font-medium flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-[#7C3AED]" /> Active Facility
              </span>
              <span className="font-semibold text-[#171827]">{currentGym?.name || 'Authorized Facility'}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] bg-white">
              <span className="text-[#667085] font-medium">Tenant ID</span>
              <span className="font-mono text-[11px] text-[#475467] font-semibold">{currentGym?.id || 'tenant_live'}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] bg-white">
              <span className="text-[#667085] font-medium">Architecture</span>
              <span className="font-semibold text-[#059669]">Multi-Tenant Isolated</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] bg-white">
              <span className="text-[#667085] font-medium">Session Mode</span>
              <span className="font-semibold text-[#171827]">{isDemoMode ? 'Demo Sandbox' : 'Live Production'}</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        title="Help & Support"
        description="Assistance and documentation for GymStack operations"
        size="sm"
        footer={
          <div className="flex justify-end w-full">
            <Button size="sm" onClick={() => setHelpModalOpen(false)}>
              Understood
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#6D28D9]">
            <p className="font-semibold text-sm">Need Help Managing Your Gym?</p>
            <p className="text-xs text-[#5B21B6] mt-1 leading-relaxed">
              Our support team is available 24/7 to assist with tenant configuration, WhatsApp reminders, and payment gateway setups.
            </p>
          </div>

          <div className="space-y-2">
            <a
              href="mailto:support@gymstack.com"
              className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] hover:border-[#7C3AED]/40 hover:bg-[#F8F9FC] transition-colors text-[#171827]"
            >
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#7C3AED]" />
                <span className="font-medium">Email Support</span>
              </div>
              <span className="text-[#667085] font-mono">info@srcodelab.space</span>
            </a>

            <div className="flex items-center justify-between p-2.5 rounded-lg border border-[#E8EAF1] bg-white text-[#171827]">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#059669]" />
                <span className="font-medium">Direct Line</span>
              </div>
              <span className="text-[#667085] font-mono">+91 9787092977</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Full Facility Notification Center Modal */}
      <Modal
        isOpen={allNotificationsModalOpen}
        onClose={() => setAllNotificationsModalOpen(false)}
        title="Facility Notification Center"
        description={`Real-time operational alerts, member expirations, and payments for ${gymName}`}
        size="lg"
        footer={
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
            <button
              onClick={() => {
                setAllNotificationsModalOpen(false);
                navigate('/notifications');
              }}
              className="text-xs font-semibold text-[#7C3AED] hover:underline flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Go to WhatsApp Alerts & Automation</span>
            </button>
            <Button size="sm" variant="outline" onClick={() => setAllNotificationsModalOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Filter Pills + Mark All Read */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8EAF1]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all', label: `All (${notifications.length})` },
                  {
                    key: 'renewal',
                    label: `Pass Expiring (${notifications.filter((n) => n.category === 'renewal').length})`,
                  },
                  {
                    key: 'payment',
                    label: `Payments (${notifications.filter((n) => n.category === 'payment').length})`,
                  },
                  {
                    key: 'member',
                    label: `New Members (${notifications.filter((n) => n.category === 'member').length})`,
                  },
                  {
                    key: 'unread',
                    label: `Unread (${unreadCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setNotifFilter(tab.key)}
                  className={clsx(
                    'px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer',
                    notifFilter === tab.key
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'bg-[#F8F9FC] text-[#667085] hover:text-[#171827] border border-[#E8EAF1]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-semibold text-[#7C3AED] hover:text-[#6D28D9] flex items-center gap-1 cursor-pointer"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="text-xs font-semibold text-[#667085] hover:text-[#EF4444] flex items-center gap-1 cursor-pointer transition-colors"
                  title="Clear all notifications"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[55vh] overflow-y-auto space-y-2 pr-1">
            {notifications.filter((n) => {
              if (notifFilter === 'unread') return n.unread;
              if (notifFilter === 'renewal') return n.category === 'renewal';
              if (notifFilter === 'payment') return n.category === 'payment';
              if (notifFilter === 'member') return n.category === 'member';
              return true;
            }).length === 0 ? (
              <div className="py-12 text-center text-xs text-[#667085]">
                <Bell className="w-8 h-8 text-[#98A2B3] mx-auto mb-2 opacity-50" />
                <p className="font-semibold text-[#171827]">No notifications in this category</p>
                <p className="text-[11px] text-[#98A2B3] mt-0.5">Everything is up to date.</p>
              </div>
            ) : (
              notifications
                .filter((n) => {
                  if (notifFilter === 'unread') return n.unread;
                  if (notifFilter === 'renewal') return n.category === 'renewal';
                  if (notifFilter === 'payment') return n.category === 'payment';
                  if (notifFilter === 'member') return n.category === 'member';
                  return true;
                })
                .map((notif) => {
                  return (
                    <div
                      key={notif.id}
                      className={clsx(
                        'p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                        notif.unread
                          ? 'bg-[#FAF8FF] border-[#DDD6FE]/60'
                          : 'bg-white border-[#E8EAF1] hover:bg-[#F8F9FC]'
                      )}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {notif.category === 'renewal' ? (
                          <div className="w-8 h-8 rounded-xl border border-amber-200 bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
                            <Clock className="w-4 h-4" />
                          </div>
                        ) : notif.category === 'payment' ? (
                          <div className="w-8 h-8 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                        ) : notif.category === 'member' ? (
                          <div className="w-8 h-8 rounded-xl border border-[#DDD6FE] bg-[#F3EEFF] text-[#7C3AED] flex items-center justify-center flex-shrink-0">
                            <UserCheck className="w-4 h-4" />
                          </div>
                        ) : notif.category === 'expense' ? (
                          <div className="w-8 h-8 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                            <DollarSign className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-xl border border-[#E8EAF1] bg-[#F8F9FC] text-[#667085] flex items-center justify-center flex-shrink-0">
                            <Bell className="w-4 h-4" />
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-[#171827]">{notif.title}</h4>
                            {notif.unread && (
                              <span className="w-2 h-2 rounded-full bg-[#7C3AED]" />
                            )}
                          </div>
                          <p className="text-xs text-[#475467] mt-0.5">{notif.description}</p>
                          <span className="text-[10px] font-semibold text-[#98A2B3] mt-1 inline-block">
                            {notif.time}
                          </span>
                        </div>
                      </div>

                      {/* Action Button */}
                      <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                        {notif.category === 'renewal' && (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              className="text-xs h-7 px-3"
                              onClick={() => {
                                setAllNotificationsModalOpen(false);
                                navigate('/memberships');
                              }}
                            >
                              Renew / Billing
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 px-2.5 text-[#7C3AED]"
                              onClick={() => {
                                setAllNotificationsModalOpen(false);
                                navigate('/notifications');
                              }}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                        {notif.category === 'payment' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-3"
                            onClick={() => {
                              setAllNotificationsModalOpen(false);
                              navigate('/payments');
                            }}
                          >
                            View Receipt
                          </Button>
                        )}
                        {notif.category === 'member' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-3"
                            onClick={() => {
                              setAllNotificationsModalOpen(false);
                              navigate('/members');
                            }}
                          >
                            View Member
                          </Button>
                        )}
                        {notif.category === 'expense' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-7 px-3"
                            onClick={() => {
                              setAllNotificationsModalOpen(false);
                              navigate('/expenses');
                            }}
                          >
                            View Expense
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleClearNotification(e, notif.id)}
                          className="p-1.5 text-[#98A2B3] hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-lg transition-colors cursor-pointer"
                          title="Clear this notification"
                          aria-label="Clear notification"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </Modal>
    </header>
  );
};
