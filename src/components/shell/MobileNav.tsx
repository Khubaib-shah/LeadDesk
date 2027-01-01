/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ViewTab, RailFilter } from '../../types';
import {
  Menu,
  X,
  Home,
  Users,
  Plus,
  Clock,
  Kanban,
  BarChart3,
  FileText,
  Settings,
  HelpCircle,
  Sun,
  Moon,
  Flame,
  Trophy,
  RotateCcw,
  Wallet,
  LogIn,
  LogOut,
  Cloud,
} from 'lucide-react';
import { FaWhatsapp, FaInstagram, FaTiktok } from 'react-icons/fa6';
import { useFirebase } from '../../contexts/FirebaseContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface MobileNavProps {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  activeFilter: RailFilter;
  onFilterChange: (filter: RailFilter) => void;
  followUpsCount: number;
  clientsDueCount?: number;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onOpenTemplates: () => void;
  onOpenHelp: () => void;
  onClearDemoData: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: ViewTab; label: string }> = [
  { id: 'HOME', label: 'HOME' },
  { id: 'LEADS', label: 'LEADS' },
  { id: 'CLIENTS', label: 'CLIENTS' },
  { id: 'PIPELINE', label: 'PIPELINE' },
  { id: 'FOLLOW-UPS', label: 'FOLLOW-UPS' },
  { id: 'ANALYTICS', label: 'ANALYTICS' },
];

export const MobileNav: React.FC<MobileNavProps> = ({
  activeTab,
  onTabChange,
  activeFilter,
  onFilterChange,
  followUpsCount,
  clientsDueCount = 0,
  onOpenQuickAdd,
  onOpenSettings,
  onOpenTemplates,
  onOpenHelp,
  onClearDemoData,
  isDark,
  onToggleTheme,
}) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { user, isSigningIn, signIn, signOut } = useFirebase();

  useBodyScrollLock(isDrawerOpen);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDrawerOpen(false);
      }
    };
    if (isDrawerOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen]);

  const handleNavClick = (tab: ViewTab) => {
    onTabChange(tab);
    setIsDrawerOpen(false);
  };

  return (
    <>
      {/* 1. Mobile & Tablet Top Header: Safe-area aware so Logo, [+] & [☰] never hide under iPhone notch */}
      <header
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
        className="fixed inset-x-3 sm:inset-x-6 z-40 xl:hidden flex items-center justify-between pointer-events-none"
      >
        {/* Logo Tile Button */}
        <motion.button
          type="button"
          onClick={() => onTabChange('HOME')}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          aria-label="LeadDesk Home"
          className="pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-[16px] bg-surface border border-border-subtle/80 flex items-center justify-center text-ink shadow-[0_1px_2px_rgba(20,22,26,0.04),0_8px_20px_rgba(20,22,26,0.06)] cursor-pointer transition-colors"
        >
          <img
            src="/logo.webp"
            alt="LeadDesk Logo"
            className="w-6 h-6 object-contain dark:invert select-none pointer-events-none"
          />
        </motion.button>

        {/* Right Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
          {/* Circular + Button (Quick Add) */}
          <motion.button
            type="button"
            onClick={onOpenQuickAdd}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            aria-label="Quick Add"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-surface border border-border-subtle/80 flex items-center justify-center text-ink shadow-[0_1px_2px_rgba(20,22,26,0.04),0_8px_20px_rgba(20,22,26,0.06)] cursor-pointer hover:border-ink/20 transition-colors"
          >
            <Plus size={21} strokeWidth={2.4} />
          </motion.button>

          {/* Circular Hamburger Button (Opens Sidebar) */}
          <motion.button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            aria-label="Open Navigation Menu"
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-surface border border-border-subtle/80 flex items-center justify-center text-ink shadow-[0_1px_2px_rgba(20,22,26,0.04),0_8px_20px_rgba(20,22,26,0.06)] cursor-pointer hover:border-ink/20 transition-colors"
          >
            <Menu size={20} strokeWidth={2.3} />
          </motion.button>
        </div>
      </header>

      {/* 2. Floating Bottom Tab Bar: Includes direct Menu button to open Sidebar */}
      <nav
        aria-label="Mobile Navigation"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
        className="fixed inset-x-0 mx-auto z-40 xl:hidden w-[min(94%,400px)] h-14 bg-surface/95 backdrop-blur-md border border-border-subtle/80 rounded-full shadow-[0_8px_32px_rgba(20,22,26,0.12)] px-2.5 flex items-center justify-between"
      >
        <button
          type="button"
          onClick={() => onTabChange('HOME')}
          className={`flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-colors ${
            activeTab === 'HOME' ? 'text-ink bg-surface-subtle font-bold' : 'text-ink-secondary hover:text-ink'
          }`}
          aria-label="Home"
        >
          <Home size={20} strokeWidth={activeTab === 'HOME' ? 2.4 : 1.8} />
        </button>

        <button
          type="button"
          onClick={() => onTabChange('LEADS')}
          className={`flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-colors ${
            activeTab === 'LEADS' ? 'text-ink bg-surface-subtle font-bold' : 'text-ink-secondary hover:text-ink'
          }`}
          aria-label="Leads"
        >
          <Users size={20} strokeWidth={activeTab === 'LEADS' ? 2.4 : 1.8} />
        </button>

        {/* Center Lime + Button */}
        <motion.button
          type="button"
          onClick={onOpenQuickAdd}
          whileTap={{ scale: 0.92 }}
          className="w-11 h-11 rounded-full bg-lime text-[#14161A] flex items-center justify-center shadow-md cursor-pointer font-bold shrink-0"
          aria-label="Quick Add"
        >
          <Plus size={22} strokeWidth={3} className="text-[#14161A]" />
        </motion.button>

        <button
          type="button"
          onClick={() => onTabChange('CLIENTS')}
          className={`relative flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-colors ${
            activeTab === 'CLIENTS' ? 'text-ink bg-surface-subtle font-bold' : 'text-ink-secondary hover:text-ink'
          }`}
          aria-label="Clients"
        >
          <Wallet size={20} strokeWidth={activeTab === 'CLIENTS' ? 2.4 : 1.8} />
          {clientsDueCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E5484D] text-white font-bold text-[9px] flex items-center justify-center shadow-xs">
              {clientsDueCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('FOLLOW-UPS')}
          className={`relative flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-colors ${
            activeTab === 'FOLLOW-UPS' ? 'text-ink bg-surface-subtle font-bold' : 'text-ink-secondary hover:text-ink'
          }`}
          aria-label="Follow-ups"
        >
          <Clock size={20} strokeWidth={activeTab === 'FOLLOW-UPS' ? 2.4 : 1.8} />
          {followUpsCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-lime text-[#14161A] font-bold text-[9px] flex items-center justify-center shadow-xs">
              {followUpsCount}
            </span>
          )}
        </button>

        {/* Direct Sidebar / Menu Button in Bottom Bar */}
        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className={`flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-colors ${
            isDrawerOpen ? 'text-ink bg-surface-subtle font-bold' : 'text-ink-secondary hover:text-ink'
          }`}
          aria-label="Open Sidebar Menu"
        >
          <Menu size={20} strokeWidth={2.2} />
        </button>
      </nav>

      {/* 3. Slide-over Sidebar Drawer */}
      <AnimatePresence>
        {isDrawerOpen && (
          <div className="fixed inset-0 z-[60] xl:hidden overscroll-none">
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsDrawerOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs cursor-pointer touch-none"
              aria-hidden="true"
            />

            {/* Drawer Panel: Safe-area padded for iPhone notch & home bar */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              style={{
                paddingTop: 'calc(env(safe-area-inset-top, 0px) + 20px)',
                paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
              }}
              className="fixed top-0 left-0 bottom-0 h-[100dvh] w-[82%] sm:w-[50%] md:w-[40%] max-w-[360px] bg-surface border-r border-border-subtle shadow-2xl flex flex-col justify-between px-6 sm:px-7 overflow-y-auto ios-scroll-area z-10"
              aria-label="Sidebar Navigation"
            >
              {/* Top Section: Header & Nav Links */}
              <div>
                {/* Header row: Logo & Close Button */}
                <div className="flex items-center justify-between pb-5 border-b border-border-subtle/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[14px] bg-surface-subtle border border-border-subtle flex items-center justify-center text-ink font-bold shadow-xs">
                      <img
                        src="/logo.webp"
                        alt="LeadDesk Logo"
                        className="w-6 h-6 object-contain dark:invert select-none pointer-events-none"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ink">LeadDesk</p>
                      <p className="text-[11px] text-ink-muted">Personal CRM</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="w-9 h-9 rounded-full bg-surface-subtle flex items-center justify-center text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                    aria-label="Close navigation menu"
                  >
                    <X size={18} strokeWidth={2.2} />
                  </button>
                </div>

                {/* Uppercase Navigation links matching image_657d0ac3.png */}
                <nav className="mt-6 space-y-4" aria-label="Main Pages">
                  {NAV_ITEMS.map(item => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full flex items-center justify-between text-left py-2 px-1 text-sm font-bold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                          isActive
                            ? 'text-ink font-extrabold'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {isActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-lime ring-2 ring-lime/20" />
                          )}
                          {item.label}
                        </span>
                        {item.id === 'FOLLOW-UPS' && followUpsCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-lime text-[#14161A] text-[11px] font-bold">
                            {followUpsCount}
                          </span>
                        )}
                        {item.id === 'CLIENTS' && clientsDueCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#E5484D] text-white text-[11px] font-bold">
                            {clientsDueCount}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Templates Nav Link */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawerOpen(false);
                      onOpenTemplates();
                    }}
                    className="w-full flex items-center justify-between text-left py-2 px-1 text-sm font-bold tracking-[0.12em] uppercase text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                  >
                    <span>TEMPLATES</span>
                  </button>
                </nav>
              </div>

              {/* Bottom Section: Account & Action Pills */}
              <div className="pt-6 border-t border-border-subtle/80 space-y-2.5">
                {!user ? (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => {
                      setIsDrawerOpen(false);
                      signIn();
                    }}
                    className="w-full h-11 rounded-full bg-lime text-[#14161A] flex items-center justify-center gap-2 text-xs font-bold tracking-[0.06em] uppercase cursor-pointer disabled:opacity-50"
                  >
                    <LogIn size={15} />
                    <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-surface-subtle border border-border-subtle">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-ink truncate flex items-center gap-1.5">
                        <Cloud size={12} className="text-emerald-600 shrink-0" />
                        <span className="truncate">{user.displayName || 'Synced'}</span>
                      </p>
                      <p className="text-[10px] text-ink-muted truncate">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        signOut();
                      }}
                      className="p-2 text-ink-muted hover:text-ink cursor-pointer shrink-0"
                      aria-label="Sign out"
                    >
                      <LogOut size={15} />
                    </button>
                  </div>
                )}

                {/* Pill 1: Settings */}
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full h-11 rounded-full border border-border-subtle flex items-center justify-center gap-2 text-xs font-bold tracking-[0.08em] uppercase text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <Settings size={15} className="text-ink-secondary" />
                  <span>SETTINGS</span>
                </button>

                {/* Pill 2: Help & Shortcuts */}
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    onOpenHelp();
                  }}
                  className="w-full h-11 rounded-full border border-border-subtle flex items-center justify-center gap-2 text-xs font-bold tracking-[0.08em] uppercase text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <HelpCircle size={15} className="text-ink-secondary" />
                  <span>HELP & SHORTCUTS</span>
                </button>

                {/* Pill 3: Theme Toggle Pill with centered Sun/Moon icon */}
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="w-full h-11 rounded-full border border-border-subtle flex items-center justify-center text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  {isDark ? (
                    <div className="flex items-center gap-2 text-xs font-bold tracking-[0.08em] uppercase">
                      <Sun size={17} strokeWidth={2} />
                      <span>LIGHT MODE</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs font-bold tracking-[0.08em] uppercase">
                      <Moon size={17} strokeWidth={2} />
                      <span>DARK MODE</span>
                    </div>
                  )}
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
