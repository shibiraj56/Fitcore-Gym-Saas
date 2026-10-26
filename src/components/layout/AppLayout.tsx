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
    <div className="flex min-h-screen flex-col bg-[#0B0A10] text-[#F5F3FF]">
      {/* Top Demo Notification Banner */}
      {isDemoMode && (
        <div className="bg-[#100F17] text-white border-b border-[#302B3C] px-4 py-2 sm:px-6 z-30 shadow-md">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-500/20 text-brand-300 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase border border-brand-500/30 flex-shrink-0 animate-pulse shadow-violet-subtle">
                <Sparkles className="w-3 h-3 text-brand-400" />
                DEMO ENVIRONMENT — SAMPLE DATA
              </span>
              <span className="hidden sm:inline text-xs text-navy-400 truncate">
                Interactive sandbox preview. All actions run locally and will not affect production records.
              </span>
            </div>
            <button
              onClick={handleExitDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#201D2B] hover:bg-brand-500 text-navy-200 hover:text-white text-xs font-semibold transition-all border border-[#302B3C] hover:border-brand-500 shadow-violet-subtle flex-shrink-0"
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
        <div className="flex-1 flex flex-col min-w-0 bg-[#0B0A10]">
          <TopNav onToggleMobileMenu={() => setIsMobileOpen(true)} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
