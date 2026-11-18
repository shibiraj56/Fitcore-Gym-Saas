import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { useAuth } from '../../context/AuthContext';
import { Sparkles, LogOut } from 'lucide-react';
import { clsx } from 'clsx';

export const AppLayout: React.FC = () => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { isDemoMode, exitDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleExitDemo = () => {
    exitDemoMode();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Slim Demo Notification Ribbon */}
      {isDemoMode && (
        <div className="bg-[var(--warning-bg)] border-b border-[var(--warning-border)] px-4 py-2 z-30">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--warning-light)] text-[var(--warning-text)] text-[10px] font-bold tracking-wider uppercase border border-[var(--warning-border)] flex-shrink-0 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                <Sparkles className="w-3 h-3" />
                DEMO MODE — Sample Data
              </span>
              <span className="hidden sm:inline text-xs text-[var(--warning-text)] truncate">
                Interactive sandbox preview. All actions run locally and will not affect production records.
              </span>
            </div>
            <button
              onClick={handleExitDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--warning-main)] text-[var(--warning-text)] hover:text-[var(--text-inverse)] text-xs font-semibold transition-all border border-[var(--warning-border)] hover:border-[var(--warning-main)] shadow-sm flex-shrink-0"
              title="Exit interactive demo and return to login"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit Demo</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Sidebar Navigation */}
        <Sidebar isMobileOpen={isMobileOpen} setIsMobileOpen={setIsMobileOpen} />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-app)]">
          <TopNav onToggleMobileMenu={() => setIsMobileOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};