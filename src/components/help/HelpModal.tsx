/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { X, Keyboard, Sparkles, ExternalLink, ShieldCheck } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const shortcuts = [
    { key: 'N', desc: 'Quick Add new lead in 10 seconds' },
    { key: '⌘K or /', desc: 'Open Command Palette & fast search' },
    { key: 'G then L', desc: 'Jump to Leads directory' },
    { key: 'G then C', desc: 'Jump to Clients & Payment Recovery' },
    { key: 'G then F', desc: 'Jump to Follow-ups queue' },
    { key: 'G then P', desc: 'Jump to Deal Pipeline' },
    { key: 'G then A', desc: 'Jump to Analytics & attribution' },
    { key: '?', desc: 'Show this shortcuts & tips dialog' },
    { key: 'Esc', desc: 'Close any active drawer or modal' },
  ];

  return (
    <div
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={e => e.stopPropagation()}
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
        className="w-full sm:max-w-lg bg-surface text-ink rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-border-subtle p-5 sm:p-6 space-y-4 sm:space-y-5 max-h-full sm:max-h-[88dvh] overflow-y-auto ios-scroll-area"
      >
        <div className="sm:hidden flex justify-center -mt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-lime text-[#14161A] flex items-center justify-center font-bold shrink-0">
              <Keyboard size={16} className="text-[#14161A]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-ink">Shortcuts &amp; Tips</h2>
              <p className="hidden sm:block text-xs text-ink-muted">Keyboard &amp; quick actions</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface-subtle flex items-center justify-center text-ink cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Shortcuts list */}
        <div className="space-y-2">
          {shortcuts.map(s => (
            <div
              key={s.key}
              className="flex items-center justify-between p-2.5 rounded-xl bg-surface-subtle text-xs"
            >
              <span className="text-ink-secondary">{s.desc}</span>
              <kbd className="px-2 py-1 rounded bg-surface border border-border-subtle font-mono text-[11px] font-bold text-ink shadow-xs">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        {/* 1-2 click philosophy */}
        <div className="p-3.5 rounded-2xl bg-lime/20 border border-lime/40 text-xs text-ink space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <Sparkles size={14} />
            <span>The 1-or-2 Click Rule</span>
          </p>
          <p className="text-ink-secondary leading-relaxed">
            Message on WhatsApp in 1 click. Schedule next follow-up in 2 clicks. No slow admin templates or endless modal clicks.
          </p>
        </div>

        {/* Attributions */}
        <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-[11px] text-ink-muted">
          <span>LeadDesk v1.0 (Solo Creator Edition)</span>
          <a
            href="https://icons8.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-ink flex items-center gap-1"
          >
            <span>Animated icons by Icons8</span>
            <ExternalLink size={10} />
          </a>
        </div>
      </motion.div>
    </div>
  );
};
