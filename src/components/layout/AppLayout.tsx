import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { useAuth } from '../../context/AuthContext';
import { Sparkles, LogOut } from 'lucide-react';

export const AppLayout: React.FC = () => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { isDemoMode, exitDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleExitDemo = () => {
    exitDemoMode();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-bg text-navy-900">
      {/* Top Demo Notification Banner */}
      {isDemoMode && (
        <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-navy-950 text-white border-b border-navy-800 px-4 py-2 sm:px-6 z-30 shadow-md">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-500/20 text-brand-400 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase border border-brand-500/30 flex-shrink-0 animate-pulse">
                <Sparkles className="w-3 h-3 text-brand-400" />
                DEMO ENVIRONMENT — SAMPLE DATA
              </span>
              <span className="hidden sm:inline text-xs text-navy-300 truncate">
                Interactive sandbox preview. All actions run locally and will not affect production records.
              </span>
            </div>
            <button
              onClick={handleExitDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-white text-white hover:text-navy-900 text-xs font-semibold transition-all border border-white/20 hover:border-white shadow-subtle flex-shrink-0"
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
        <div className="flex-1 flex flex-col min-w-0">
          <TopNav onToggleMobileMenu={() => setIsMobileOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
