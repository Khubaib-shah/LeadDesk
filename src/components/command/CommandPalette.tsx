/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Search, Plus, Home, Users, Kanban, Clock, BarChart3, ArrowRight, Wallet } from 'lucide-react';
import { Lead, Client, ViewTab } from '../../types';
import { Avatar } from '../common/Avatar';
import { getLeadDisplayName } from '../../utils/leads';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  leads: Lead[];
  clients?: Client[];
  onOpenLead: (lead: Lead) => void;
  onOpenClient?: (client: Client) => void;
  onNavigateTab: (tab: ViewTab) => void;
  onOpenQuickAdd: () => void;
  onOpenNewClient?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  leads,
  clients = [],
  onOpenLead,
  onOpenClient,
  onNavigateTab,
  onOpenQuickAdd,
  onOpenNewClient,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();

  const filteredLeads = q
    ? leads
        .filter(l => {
          return (
            (l.fullName || '').toLowerCase().includes(q) ||
            l.whatsappNumber.includes(q) ||
            (l.purpose || '').toLowerCase().includes(q) ||
            (l.company || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 4)
    : [];

  const filteredClients = q
    ? clients
        .filter(c => {
          return (
            (c.fullName || '').toLowerCase().includes(q) ||
            c.phoneNumber.includes(q) ||
            (c.softwareName || '').toLowerCase().includes(q) ||
            (c.softwarePurpose || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 4)
    : [];

  return (
    <div
      className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-start justify-center p-0 pt-[calc(env(safe-area-inset-top,0px)+16px)] sm:pt-24 sm:p-4 overscroll-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={e => e.stopPropagation()}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="w-full sm:max-w-xl bg-surface text-ink rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-border-subtle overflow-hidden flex flex-col max-h-full"
      >
        {/* Mobile Sheet Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-surface">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        {/* Search Input Bar */}
        <div className="px-4 py-3.5 sm:p-4 border-b border-border-subtle flex items-center gap-3">
          <Search size={18} className="text-ink-muted shrink-0" />
          <input
            autoFocus
            type="text"
            dir="auto"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search leads, clients, or commands..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-disabled focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden px-2 py-1 rounded-lg bg-surface-subtle text-xs font-semibold text-ink-secondary cursor-pointer shrink-0"
          >
            Close
          </button>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-surface-subtle text-[10px] font-mono border border-border-subtle text-ink-muted shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results / Commands */}
        <div className="p-2 max-h-[65dvh] sm:max-h-80 overflow-y-auto ios-scroll-area space-y-1 text-xs">
          {/* Quick Clients Match */}
          {filteredClients.length > 0 && onOpenClient && (
            <div className="mb-2">
              <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                Matching Clients
              </span>
              {filteredClients.map(client => (
                <div
                  key={client.id}
                  onClick={() => {
                    onClose();
                    onOpenClient(client);
                  }}
                  className="px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <Avatar
                      name={client.fullName}
                      phone={client.phoneNumber}
                      avatarColor={client.avatarColor}
                      size={28}
                    />
                    <div className="overflow-hidden">
                      <span className="font-bold text-ink block truncate">
                        {client.fullName}
                      </span>
                      <span className="text-[10px] text-ink-muted block truncate font-mono">
                        {client.phoneNumber} · {client.softwareName || 'Client'}
                      </span>
                    </div>
                  </div>

                  <ArrowRight size={14} className="text-ink-disabled group-hover:text-ink shrink-0 ml-2" />
                </div>
              ))}
            </div>
          )}

          {/* Quick Leads Match */}
          {filteredLeads.length > 0 && (
            <div className="mb-2">
              <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                Matching Leads
              </span>
              {filteredLeads.map(lead => (
                <div
                  key={lead.id}
                  onClick={() => {
                    onClose();
                    onOpenLead(lead);
                  }}
                  className="px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <Avatar
                      name={lead.fullName}
                      phone={lead.whatsappNumber}
                      avatarColor={lead.avatarColor}
                      size={28}
                    />
                    <div className="overflow-hidden">
                      <span className="font-bold text-ink block truncate">
                        {getLeadDisplayName(lead)}
                      </span>
                      <span className="text-[10px] text-ink-muted block truncate font-mono">
                        {lead.whatsappNumber} · {lead.purpose}
                      </span>
                    </div>
                  </div>

                  <ArrowRight size={14} className="text-ink-disabled group-hover:text-ink shrink-0 ml-2" />
                </div>
              ))}
            </div>
          )}

          {/* Core Navigation Commands */}
          <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
            Navigation & Actions
          </span>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenQuickAdd();
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Plus size={16} className="text-lime" />
              <span className="font-semibold">Quick Add New Lead</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">N</kbd>
          </button>

          {onOpenNewClient && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewClient();
              }}
              className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 text-ink">
                <Wallet size={16} className="text-lime" />
                <span className="font-semibold">Add Client</span>
              </div>
              <kbd className="text-[10px] text-ink-muted font-mono">C</kbd>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('HOME');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Home size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Dashboard</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G H</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('LEADS');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Users size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Leads Directory</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G L</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('CLIENTS');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Wallet size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Clients & Payment Recovery</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G C</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('FOLLOW-UPS');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Clock size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Follow-ups Queue</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G F</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('PIPELINE');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <Kanban size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Deal Pipeline</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G P</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('ANALYTICS');
            }}
            className="w-full px-3 py-2 rounded-xl hover:bg-surface-subtle flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <BarChart3 size={16} className="text-ink-secondary" />
              <span className="font-semibold">Jump to Analytics & Content Attribution</span>
            </div>
            <kbd className="text-[10px] text-ink-muted font-mono">G A</kbd>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
