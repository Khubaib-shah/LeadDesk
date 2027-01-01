/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Toaster, toast } from 'sonner';
import {
  Lead,
  Client,
  ClientPayment,
  RecurringService,
  ClientWorkItem,
  PaymentMethod,
  ViewTab,
  RailFilter,
  AppSettings,
  InteractionType,
} from './types';
import * as leadsApi from './api/leads';
import * as clientsApi from './api/clients';
import * as settingsApi from './api/settings';
import { calculateDashboardMetrics } from './utils/analytics';
import { calculateClientsSummary } from './utils/clients';
import { AppShell } from './components/shell/AppShell';
import { HomeView } from './components/home/HomeView';
import { LeadsView } from './components/leads/LeadsView';
import { ClientsView } from './components/clients/ClientsView';
import { ClientFormModal } from './components/clients/ClientFormModal';
import { ClientDetailDrawer } from './components/clients/ClientDetailDrawer';
import { PipelineView } from './components/pipeline/PipelineView';
import { FollowUpsView } from './components/followups/FollowUpsView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { QuickAddModal } from './components/leads/QuickAddModal';
import { LeadDrawer } from './components/leads/LeadDrawer';
import { SettingsModal } from './components/settings/SettingsModal';
import { TemplatesModal } from './components/templates/TemplatesModal';
import { HelpModal } from './components/help/HelpModal';
import { CommandPalette } from './components/command/CommandPalette';
import { FocusModeModal } from './components/followups/FocusModeModal';
import { isFollowUpDueToday, isFollowUpOverdue } from './utils/leads';
import {
  checkAndDispatchLeadReminders,
  checkAndDispatchClientReminders,
  syncExistingPushSubscription,
} from './utils/notifications';
import { useFirebase } from './contexts/FirebaseContext';
import {
  fetchUserDataFromFirestore,
  saveLeadToFirestore,
  deleteLeadFromFirestore,
  saveClientToFirestore,
  deleteClientFromFirestore,
  syncSettingsToFirestore,
} from './lib/firebase';

const CLIENTS_CACHE_KEY = 'leaddesk_clients_cache_v1';
const DELETED_CLIENTS_KEY = 'leaddesk_deleted_clients_v1';
const LEADS_CACHE_KEY = 'leaddesk_leads_cache_v1';
const DELETED_LEADS_KEY = 'leaddesk_deleted_leads_v1';
const SETTINGS_CACHE_KEY = 'leaddesk_settings_cache_v1';

function readJsonCache<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function readTombstones(key: string): Set<string> {
  const arr = readJsonCache<string[]>(key, []);
  return new Set(Array.isArray(arr) ? arr : []);
}

function addTombstone(key: string, id: string): void {
  const set = readTombstones(key);
  set.add(id);
  writeJsonCache(key, Array.from(set).slice(-300));
}

function removeTombstone(key: string, id: string): void {
  const set = readTombstones(key);
  if (set.delete(id)) {
    writeJsonCache(key, Array.from(set));
  }
}

function mergeRecordsById<T extends { id: string; updatedAt?: string }>(
  lists: T[][],
  deletedIds: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item?.id || deletedIds.has(item.id)) continue;
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
      } else {
        const existingTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
        const nextTs = item.updatedAt ? new Date(item.updatedAt).getTime() : 0;
        if (nextTs >= existingTs) {
          map.set(item.id, item);
        }
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return tb - ta;
  });
}

function advanceCycleDate(
  isoDate: string,
  cycle: RecurringService['billingCycle'],
  cycles = 1
): string {
  const d = new Date(isoDate);
  const safe = isNaN(d.getTime()) ? new Date() : d;
  const count = Math.max(1, Math.min(60, Math.round(cycles || 1)));
  if (cycle === 'Yearly') safe.setFullYear(safe.getFullYear() + count);
  else if (cycle === 'Quarterly') safe.setMonth(safe.getMonth() + 3 * count);
  else safe.setMonth(safe.getMonth() + count);
  return safe.toISOString();
}

export default function App() {
  const [leads, setLeads] = useState<Lead[]>(() => readJsonCache<Lead[]>(LEADS_CACHE_KEY, []));
  const [clients, setClients] = useState<Client[]>(() =>
    readJsonCache<Client[]>(CLIENTS_CACHE_KEY, [])
  );
  const [settings, setSettings] = useState<AppSettings>(() => {
    const cached = readJsonCache<Partial<AppSettings>>(SETTINGS_CACHE_KEY, {});
    return {
      userName: 'Zubair',
      userSignature: 'Best regards,\nZubair',
      defaultCountryCode: 'PK',
      defaultCurrency: 'PKR',
      defaultFollowUpTime: '10:00',
      cadenceDays: [2, 5, 10],
      goingColdDays: 7,
      theme: 'light',
      reducedMotion: false,
      defaultReminderLanguage: 'english',
      ...cached,
    };
  });

  const [activeTab, setActiveTab] = useState<ViewTab>('HOME');
  const [activeFilter, setActiveFilter] = useState<RailFilter>('ALL');

  // Modals / Drawers
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [isClientFormOpen, setIsClientFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [convertingLead, setConvertingLead] = useState<Lead | null>(null);
  const [convertingWonValue, setConvertingWonValue] = useState<number | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isFocusModeOpen, setIsFocusModeOpen] = useState(false);

  // Persist caches automatically so data never vanishes on refresh or serverless cold start
  useEffect(() => {
    writeJsonCache(CLIENTS_CACHE_KEY, clients);
  }, [clients]);

  useEffect(() => {
    writeJsonCache(LEADS_CACHE_KEY, leads);
  }, [leads]);

  useEffect(() => {
    writeJsonCache(SETTINGS_CACHE_KEY, settings);
  }, [settings]);

  // Theme
  const [isDark, setIsDark] = useState<boolean>(() => {
    return (
      localStorage.getItem('leaddesk_theme') === 'dark' ||
      (!('leaddesk_theme' in localStorage) &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  // Apply theme to document element
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('leaddesk_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('leaddesk_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark(prev => !prev);

  // Load leads, clients, and settings — merge by ID instead of blindly overwriting
  const refreshData = useCallback(async () => {
    try {
      const [allLeads, allClients, s] = await Promise.all([
        leadsApi.fetchLeads(),
        clientsApi.fetchClients(),
        settingsApi.fetchSettings(),
      ]);
      const deletedLeadIds = readTombstones(DELETED_LEADS_KEY);
      const deletedClientIds = readTombstones(DELETED_CLIENTS_KEY);

      setLeads(prev => mergeRecordsById([prev, allLeads], deletedLeadIds));
      setClients(prev => mergeRecordsById([prev, allClients], deletedClientIds));
      setSettings(prev => ({
        ...prev,
        ...s,
        // Preserve locally customized templates if backend returned defaults/empty
        reminderTemplateEnglish: s.reminderTemplateEnglish || prev.reminderTemplateEnglish,
        reminderTemplateRomanUrdu: s.reminderTemplateRomanUrdu || prev.reminderTemplateRomanUrdu,
        defaultReminderLanguage: s.defaultReminderLanguage || prev.defaultReminderLanguage || 'english',
      }));
    } catch (err) {
      console.error('Failed to load workspace data from API:', err);
      toast.error(`API Error: ${(err as Error).message}`);
    }
  }, []);

  const { user: firebaseUser, authReady } = useFirebase();
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    refreshData();
    syncExistingPushSubscription();
  }, [refreshData]);

  // Hydrate and merge user's private Leads, Clients, and Settings with Firestore once signed in
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !firebaseUser.emailVerified) {
      if (!firebaseUser) syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === firebaseUser.uid) return;
    syncedUidRef.current = firebaseUser.uid;

    const uid = firebaseUser.uid;
    (async () => {
      try {
        const cloud = await fetchUserDataFromFirestore(uid);
        const deletedLeadIds = readTombstones(DELETED_LEADS_KEY);
        const deletedClientIds = readTombstones(DELETED_CLIENTS_KEY);

        const cachedClients = readJsonCache<Client[]>(CLIENTS_CACHE_KEY, []);
        const cloudClientIds = new Set(cloud.clients.map(c => c.id));

        if (cloud.leads.length > 0) {
          setLeads(prev => mergeRecordsById([prev, cloud.leads], deletedLeadIds));
        }

        setClients(prev => {
          const merged = mergeRecordsById([prev, cachedClients, cloud.clients], deletedClientIds);
          // Backfill any locally present clients that failed to reach Firestore earlier
          const missingInCloud = merged.filter(c => !cloudClientIds.has(c.id));
          if (missingInCloud.length > 0) {
            Promise.allSettled(
              missingInCloud.map(c => saveClientToFirestore(uid, c))
            ).catch(() => {});
          }
          return merged;
        });

        if (cloud.settings) {
          setSettings(prev => ({ ...prev, ...cloud.settings }));
        }
      } catch (err) {
        console.warn('[App] Firestore initial load notice:', err);
      }
    })();
  }, [authReady, firebaseUser]);

  // Hash route sync
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('settings')) {
        setIsSettingsOpen(true);
      } else if (hash.includes('clients')) {
        setActiveTab('CLIENTS');
      } else if (hash.includes('leads')) {
        setActiveTab('LEADS');
      } else if (hash.includes('pipeline')) {
        setActiveTab('PIPELINE');
      } else if (hash.includes('follow-ups') || hash.includes('followups')) {
        setActiveTab('FOLLOW-UPS');
      } else if (hash.includes('analytics')) {
        setActiveTab('ANALYTICS');
      } else if (hash === '' || hash === '#' || hash.includes('home')) {
        setActiveTab('HOME');
      }

      // Check lead ID in hash: #lead/lead-01
      const leadMatch = window.location.hash.match(/#lead\/([a-zA-Z0-9-_]+)/);
      if (leadMatch && leadMatch[1]) {
        const found = leads.find(l => l.id === leadMatch[1]);
        if (found) setSelectedLead(found);
      }

      // Check client ID in hash: #client/client-01
      const clientMatch = window.location.hash.match(/#client\/([a-zA-Z0-9-_]+)/);
      if (clientMatch && clientMatch[1]) {
        const foundClient = clients.find(c => c.id === clientMatch[1]);
        if (foundClient) setSelectedClient(foundClient);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [leads, clients]);

  const handleTabChange = (tab: ViewTab) => {
    setActiveTab(tab);
    window.location.hash = tab.toLowerCase();
  };

  const handleOpenLead = (lead: Lead) => {
    setSelectedLead(lead);
    window.location.hash = `lead/${lead.id}`;
  };

  const handleCloseLead = () => {
    setSelectedLead(null);
    window.location.hash = activeTab.toLowerCase();
  };

  const handleOpenClient = (client: Client) => {
    setSelectedClient(client);
    window.location.hash = `client/${client.id}`;
  };

  const handleCloseClient = () => {
    setSelectedClient(null);
    window.location.hash = activeTab.toLowerCase();
  };

  const handleOpenNewClientModal = () => {
    setEditingClient(null);
    setConvertingLead(null);
    setConvertingWonValue(undefined);
    setIsClientFormOpen(true);
  };

  const handleOpenEditClientModal = (client: Client) => {
    setEditingClient(client);
    setConvertingLead(null);
    setConvertingWonValue(undefined);
    setIsClientFormOpen(true);
  };

  const handleConvertLeadToClient = (lead: Lead, wonValue?: number) => {
    setSelectedLead(null);
    setEditingClient(null);
    setConvertingLead(lead);
    setConvertingWonValue(wonValue);
    setIsClientFormOpen(true);
  };

  const handleOpenSettings = () => {
    setIsSettingsOpen(true);
    window.location.hash = 'settings';
  };

  const handleCloseSettings = () => {
    setIsSettingsOpen(false);
    if (window.location.hash.toLowerCase().includes('settings')) {
      window.location.hash = activeTab.toLowerCase();
    }
  };

  // Continuous multi-stage follow-up reminder check
  useEffect(() => {
    if (leads.length === 0) return;

    checkAndDispatchLeadReminders(leads, settings, handleOpenLead);

    const interval = setInterval(() => {
      checkAndDispatchLeadReminders(leads, settings, handleOpenLead);
    }, 25000);

    return () => clearInterval(interval);
  }, [leads, settings]);

  // Daily client payment / subscription expiry reminder check
  useEffect(() => {
    if (clients.length === 0) return;

    checkAndDispatchClientReminders(clients, settings, handleOpenClient);

    const interval = setInterval(() => {
      checkAndDispatchClientReminders(clients, settings, handleOpenClient);
    }, 60000);

    return () => clearInterval(interval);
  }, [clients, settings]);

  // Keyboard shortcut listener
  useEffect(() => {
    let gKeyTimeout: ReturnType<typeof setTimeout> | null = null;
    let gPressed = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if (e.key === 'Escape') {
        setIsQuickAddOpen(false);
        setIsClientFormOpen(false);
        setIsSettingsOpen(false);
        setIsTemplatesOpen(false);
        setIsHelpOpen(false);
        setIsCommandPaletteOpen(false);
        setIsFocusModeOpen(false);
        if (selectedLead) handleCloseLead();
        if (selectedClient) handleCloseClient();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      if (!isInput) {
        if (e.key === '/') {
          e.preventDefault();
          setIsCommandPaletteOpen(true);
          return;
        }
        if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setIsQuickAddOpen(true);
          return;
        }
        if (e.key === '?') {
          e.preventDefault();
          setIsHelpOpen(true);
          return;
        }

        // Two-key chord G + L, C, P, F, A, H
        if (e.key.toLowerCase() === 'g') {
          gPressed = true;
          if (gKeyTimeout) clearTimeout(gKeyTimeout);
          gKeyTimeout = setTimeout(() => {
            gPressed = false;
          }, 1000);
          return;
        }

        if (gPressed) {
          gPressed = false;
          if (gKeyTimeout) clearTimeout(gKeyTimeout);
          const k = e.key.toLowerCase();
          if (k === 'l') handleTabChange('LEADS');
          else if (k === 'c') handleTabChange('CLIENTS');
          else if (k === 'p') handleTabChange('PIPELINE');
          else if (k === 'f') handleTabChange('FOLLOW-UPS');
          else if (k === 'a') handleTabChange('ANALYTICS');
          else if (k === 'h') handleTabChange('HOME');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (gKeyTimeout) clearTimeout(gKeyTimeout);
    };
  }, [selectedLead, selectedClient, activeTab]);

  // =============================================
  // Lead CRUD & Interaction Handlers
  // =============================================
  const handleSaveNewLead = async (leadData: Partial<Lead>, _andAddAnother = false) => {
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const optimisticLead: Lead = {
      id: tempId,
      fullName: leadData.fullName || 'New Lead',
      whatsappNumber: leadData.whatsappNumber || '',
      altPhone: leadData.altPhone,
      email: leadData.email,
      company: leadData.company,
      city: leadData.city,
      country: leadData.country,
      source: leadData.source || 'WhatsApp',
      sourceDetail: leadData.sourceDetail,
      referredBy: leadData.referredBy,
      firstContactAt: leadData.firstContactAt || now,
      purpose: leadData.purpose || 'Software project',
      interestedIn: leadData.interestedIn,
      estimatedValue: leadData.estimatedValue || 0,
      currency: 'PKR',
      summary: leadData.summary || '',
      interactions: leadData.interactions || [],
      stage: leadData.stage || 'New',
      temperature: leadData.temperature || 'Warm',
      nextFollowUpAt: leadData.nextFollowUpAt,
      followUpChannel: leadData.followUpChannel || 'WhatsApp',
      followUpNote: leadData.followUpNote,
      reminder: leadData.reminder || 'at_time',
      lastContactedAt: now,
      followUpCount: 0,
      tags: leadData.tags || [],
      createdAt: now,
      updatedAt: now,
      archived: false,
      avatarColor: 'mint',
      ...leadData,
    };

    setLeads(prev => [optimisticLead, ...prev]);

    try {
      const saved = await leadsApi.createLead(leadData);
      setLeads(prev => prev.map(l => (l.id === tempId ? saved : l)));
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        saveLeadToFirestore(firebaseUser.uid, saved).catch(() => {});
      }

      toast.success(`Lead "${saved.fullName || saved.whatsappNumber}" saved successfully!`, {
        action: {
          label: 'Open',
          onClick: () => handleOpenLead(saved),
        },
      });
      return saved;
    } catch (err: any) {
      setLeads(prev => prev.filter(l => l.id !== tempId));
      const preciseError = err?.message || 'Server connection error. Please try again.';
      toast.error(`Unable to create lead: ${preciseError}`);
      throw err;
    }
  };

  const handleUpdateLead = async (id: string, updates: Partial<Lead>) => {
    const previous = leads.find(l => l.id === id);
    if (!previous) return;

    const optimisticUpdated: Lead = {
      ...previous,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    setLeads(prev => prev.map(l => (l.id === id ? optimisticUpdated : l)));
    if (selectedLead && selectedLead.id === id) {
      setSelectedLead(optimisticUpdated);
    }

    try {
      const serverUpdated = await leadsApi.updateLead(id, updates);
      setLeads(prev => prev.map(l => (l.id === id ? serverUpdated : l)));
      if (selectedLead && selectedLead.id === id) {
        setSelectedLead(serverUpdated);
      }
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        saveLeadToFirestore(firebaseUser.uid, serverUpdated).catch(() => {});
      }
    } catch (err: any) {
      setLeads(prev => prev.map(l => (l.id === id ? previous : l)));
      if (selectedLead && selectedLead.id === id) {
        setSelectedLead(previous);
      }
      const preciseError = err?.message || 'Failed to sync with server. Please try again.';
      toast.error(`Unable to update lead: ${preciseError}`);
    }
  };

  const handleDeleteLead = async (id: string) => {
    const previous = leads.find(l => l.id === id);
    if (!previous) return;

    addTombstone(DELETED_LEADS_KEY, id);
    setLeads(prev => prev.filter(l => l.id !== id));
    if (selectedLead && selectedLead.id === id) {
      handleCloseLead();
    }

    try {
      await leadsApi.deleteLead(id).catch(() => {});
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        await deleteLeadFromFirestore(firebaseUser.uid, id);
      }
      toast('Lead removed', {
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              removeTombstone(DELETED_LEADS_KEY, id);
              const restored = await leadsApi.createLead(previous);
              setLeads(prev => [restored, ...prev]);
              if (firebaseUser?.uid && firebaseUser.emailVerified) {
                saveLeadToFirestore(firebaseUser.uid, restored).catch(() => {});
              }
              toast.success('Lead restored successfully');
            } catch (err: any) {
              toast.error(`Could not restore lead: ${err?.message || 'Server error'}`);
            }
          },
        },
      });
    } catch (err: any) {
      removeTombstone(DELETED_LEADS_KEY, id);
      setLeads(prev => [previous, ...prev]);
      const preciseError = err?.message || 'Failed to remove from database.';
      toast.error(`Unable to delete lead: ${preciseError}`);
    }
  };

  const handleLogInteraction = async (
    leadId: string,
    interaction: { type: InteractionType; text: string; timestamp: string },
    nextDate?: string
  ) => {
    const previous = leads.find(l => l.id === leadId);
    if (previous) {
      const newInt = {
        id: `temp-int-${Date.now()}`,
        ...interaction,
      };
      const optimisticUpdated: Lead = {
        ...previous,
        interactions: [...previous.interactions, newInt],
        lastContactedAt: interaction.timestamp,
        followUpCount: (previous.followUpCount || 0) + 1,
        ...(nextDate !== undefined ? { nextFollowUpAt: nextDate } : {}),
      };
      setLeads(prev => prev.map(l => (l.id === leadId ? optimisticUpdated : l)));
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead(optimisticUpdated);
      }
    }

    try {
      const updated = await leadsApi.logInteraction(leadId, interaction, nextDate);
      setLeads(prev => prev.map(l => (l.id === leadId ? updated : l)));
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead(updated);
      }
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        saveLeadToFirestore(firebaseUser.uid, updated).catch(() => {});
      }
    } catch (err: any) {
      if (previous) {
        setLeads(prev => prev.map(l => (l.id === leadId ? previous : l)));
        if (selectedLead && selectedLead.id === leadId) {
          setSelectedLead(previous);
        }
      }
      toast.error(`Could not log follow-up: ${err?.message || 'Server error'}`);
    }
  };

  const handleUpdateInteraction = async (
    leadId: string,
    interactionId: string,
    updates: { type?: InteractionType; text?: string }
  ) => {
    const previous = leads.find(l => l.id === leadId);
    if (!previous) return;

    const optimistic: Lead = {
      ...previous,
      interactions: previous.interactions.map(i =>
        i.id === interactionId ? { ...i, ...updates } : i
      ),
    };
    setLeads(prev => prev.map(l => (l.id === leadId ? optimistic : l)));
    if (selectedLead?.id === leadId) setSelectedLead(optimistic);

    try {
      const updated = await leadsApi.updateInteraction(leadId, interactionId, updates);
      setLeads(prev => prev.map(l => (l.id === leadId ? updated : l)));
      if (selectedLead?.id === leadId) setSelectedLead(updated);
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        saveLeadToFirestore(firebaseUser.uid, updated).catch(() => {});
      }
    } catch (err: any) {
      setLeads(prev => prev.map(l => (l.id === leadId ? previous : l)));
      if (selectedLead?.id === leadId) setSelectedLead(previous);
      toast.error(`Could not update interaction: ${err?.message || 'Server error'}`);
    }
  };

  const handleDeleteInteraction = async (leadId: string, interactionId: string) => {
    const previous = leads.find(l => l.id === leadId);
    if (!previous) return;

    const optimistic: Lead = {
      ...previous,
      interactions: previous.interactions.filter(i => i.id !== interactionId),
    };
    setLeads(prev => prev.map(l => (l.id === leadId ? optimistic : l)));
    if (selectedLead?.id === leadId) setSelectedLead(optimistic);

    try {
      const updated = await leadsApi.deleteInteraction(leadId, interactionId);
      setLeads(prev => prev.map(l => (l.id === leadId ? updated : l)));
      if (selectedLead?.id === leadId) setSelectedLead(updated);
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        saveLeadToFirestore(firebaseUser.uid, updated).catch(() => {});
      }
    } catch (err: any) {
      setLeads(prev => prev.map(l => (l.id === leadId ? previous : l)));
      if (selectedLead?.id === leadId) setSelectedLead(previous);
      toast.error(`Could not delete interaction: ${err?.message || 'Server error'}`);
    }
  };

  // =============================================
  // Software Clients, Payments, Extra Work & Recurring Handlers
  // =============================================
  const persistClientToCloud = async (client: Client) => {
    if (!firebaseUser?.uid || !firebaseUser.emailVerified) return;
    try {
      await saveClientToFirestore(firebaseUser.uid, client);
    } catch (err) {
      console.error('[App] Firestore client sync failed:', err);
      toast.error('Saved locally, but cloud sync failed. Please check your connection.');
    }
  };

  const syncClientInState = (updated: Client, persistToCloud = true) => {
    setClients(prev => {
      const exists = prev.some(c => c.id === updated.id);
      return exists ? prev.map(c => (c.id === updated.id ? updated : c)) : [updated, ...prev];
    });
    if (selectedClient?.id === updated.id) {
      setSelectedClient(updated);
    }
    if (persistToCloud) {
      persistClientToCloud(updated);
    }
  };

  const handleCreateClient = async (payload: Partial<Client>): Promise<Client> => {
    const now = new Date().toISOString();
    const fallbackClient: Client = {
      id: `client-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      leadId: payload.leadId,
      fullName: payload.fullName?.trim() || 'New Client',
      phoneNumber: payload.phoneNumber?.trim() || '',
      email: payload.email?.trim() || undefined,
      company: payload.company?.trim() || undefined,
      softwareName: payload.softwareName?.trim() || 'Custom Software',
      softwarePurpose: payload.softwarePurpose?.trim() || '',
      notes: payload.notes?.trim() || '',
      deliveryStatus: payload.deliveryStatus || 'In Progress',
      deliveredAt: payload.deliveredAt,
      currency: 'PKR',
      hasProjectCredit: payload.hasProjectCredit ?? true,
      totalProjectAmount: Number(payload.totalProjectAmount) || 0,
      creditDueDate: payload.creditDueDate,
      payments: Array.isArray(payload.payments) ? payload.payments : [],
      recurringServices: Array.isArray(payload.recurringServices) ? payload.recurringServices : [],
      extraWork: Array.isArray(payload.extraWork) ? payload.extraWork : [],
      avatarColor: payload.avatarColor || 'mint',
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    let created = fallbackClient;
    try {
      created = await clientsApi.createClient(payload);
    } catch (apiErr) {
      console.warn('[App] /api/clients create failed; persisting via local + Firestore:', apiErr);
    }

    removeTombstone(DELETED_CLIENTS_KEY, created.id);
    setClients(prev => [created, ...prev.filter(c => c.id !== created.id)]);
    await persistClientToCloud(created);

    toast.success(`Client "${created.fullName}" saved!`, {
      action: {
        label: 'Open',
        onClick: () => {
          handleTabChange('CLIENTS');
          handleOpenClient(created);
        },
      },
    });
    if (convertingLead) {
      handleTabChange('CLIENTS');
    }
    return created;
  };

  const handleUpdateClient = async (id: string, updates: Partial<Client>) => {
    const previous = clients.find(c => c.id === id);
    if (!previous) return;

    const optimistic: Client = { ...previous, ...updates, updatedAt: new Date().toISOString() };
    syncClientInState(optimistic, false);

    let finalClient = optimistic;
    try {
      finalClient = await clientsApi.updateClient(id, updates);
    } catch (err) {
      console.warn('[App] /api/clients update failed; persisting via local + Firestore:', err);
    }
    syncClientInState(finalClient, true);
  };

  const handleDeleteClient = async (id: string) => {
    const previous = clients.find(c => c.id === id);
    if (!previous) return;

    addTombstone(DELETED_CLIENTS_KEY, id);
    setClients(prev => prev.filter(c => c.id !== id));
    if (selectedClient?.id === id) {
      handleCloseClient();
    }

    try {
      await clientsApi.deleteClient(id).catch(() => {});
      if (firebaseUser?.uid && firebaseUser.emailVerified) {
        await deleteClientFromFirestore(firebaseUser.uid, id);
      }
      toast('Client deleted', {
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              removeTombstone(DELETED_CLIENTS_KEY, previous.id);
              const restored = await clientsApi.createClient(previous).catch(() => previous);
              setClients(prev => [restored, ...prev.filter(c => c.id !== restored.id)]);
              await persistClientToCloud(restored);
              toast.success('Client restored');
            } catch (err: any) {
              toast.error(`Could not restore client: ${err?.message || 'Server error'}`);
            }
          },
        },
      });
    } catch (err: any) {
      removeTombstone(DELETED_CLIENTS_KEY, id);
      setClients(prev => [previous, ...prev]);
      toast.error(`Unable to delete client: ${err?.message || 'Server error'}`);
    }
  };

  const handleAddPayment = async (
    clientId: string,
    payment: Omit<ClientPayment, 'id'>
  ) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          payments: [
            {
              ...payment,
              id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            },
            ...(current.payments || []),
          ],
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.addClientPayment(clientId, payment);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not record payment: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleUpdatePayment = async (
    clientId: string,
    paymentId: string,
    updates: Partial<ClientPayment>
  ) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          payments: (current.payments || []).map(p =>
            p.id === paymentId ? { ...p, ...updates } : p
          ),
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.updateClientPayment(clientId, paymentId, updates);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not update payment: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleDeletePayment = async (clientId: string, paymentId: string) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          payments: (current.payments || []).filter(p => p.id !== paymentId),
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.deleteClientPayment(clientId, paymentId);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not delete payment: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleAddService = async (
    clientId: string,
    service: Omit<RecurringService, 'id'>
  ) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          recurringServices: [
            ...(current.recurringServices || []),
            {
              ...service,
              id: `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            },
          ],
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.addRecurringService(clientId, service);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not add recurring plan: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleUpdateService = async (
    clientId: string,
    serviceId: string,
    updates: Partial<RecurringService>
  ) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          recurringServices: (current.recurringServices || []).map(s =>
            s.id === serviceId ? { ...s, ...updates } : s
          ),
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.updateRecurringService(clientId, serviceId, updates);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not update recurring plan: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleDeleteService = async (clientId: string, serviceId: string) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          recurringServices: (current.recurringServices || []).filter(s => s.id !== serviceId),
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.deleteRecurringService(clientId, serviceId);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not delete recurring plan: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleCollectService = async (
    clientId: string,
    serviceId: string,
    options?: { amount?: number; method?: PaymentMethod; note?: string; cycles?: number }
  ) => {
    const current = clients.find(c => c.id === clientId);
    let localNext: Client | null = null;
    if (current) {
      const srv = (current.recurringServices || []).find(s => s.id === serviceId);
      if (srv) {
        const safeCycles = Math.max(1, Math.min(60, Math.round(options?.cycles ?? 1)));
        const paidAt = new Date().toISOString();
        const payment: ClientPayment = {
          id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          amount: Number(options?.amount ?? srv.amount * safeCycles) || srv.amount * safeCycles,
          date: paidAt,
          type:
            srv.category === 'Maintenance'
              ? 'recurring_maintenance'
              : srv.category === 'Hosting' || srv.category === 'Hosting + Maintenance'
              ? 'recurring_hosting'
              : 'recurring_other',
          method: options?.method || 'Bank Transfer',
          note:
            options?.note ||
            (safeCycles > 1
              ? `${srv.title} - ${safeCycles}x ${srv.billingCycle} renewal`
              : `${srv.title} - ${srv.billingCycle} renewal`),
          serviceId: srv.id,
        };
        localNext = {
          ...current,
          payments: [payment, ...(current.payments || [])],
          recurringServices: (current.recurringServices || []).map(s =>
            s.id === serviceId
              ? {
                  ...s,
                  lastPaidAt: paidAt,
                  nextDueDate: advanceCycleDate(s.nextDueDate, s.billingCycle, safeCycles),
                  subscriptionEndDate: advanceCycleDate(
                    s.subscriptionEndDate,
                    s.billingCycle,
                    safeCycles
                  ),
                  status: 'Active',
                }
              : s
          ),
          updatedAt: paidAt,
        };
      }
    }

    try {
      const updated = await clientsApi.collectRecurringPayment(clientId, serviceId, options);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not collect payment: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleAddWorkItem = async (
    clientId: string,
    item: Omit<ClientWorkItem, 'id'>
  ) => {
    const current = clients.find(c => c.id === clientId);
    let localNext: Client | null = null;
    if (current) {
      const now = new Date().toISOString();
      const workId = `wrk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const newWork: ClientWorkItem = {
        ...item,
        id: workId,
        date: item.date || now,
        status: item.status === 'Paid' ? 'Paid' : 'Unpaid',
      };
      const nextPayments = [...(current.payments || [])];
      if (newWork.status === 'Paid' && newWork.amount > 0) {
        const payId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        newWork.paidAt = now;
        newWork.paymentId = payId;
        nextPayments.unshift({
          id: payId,
          amount: newWork.amount,
          date: now,
          type: 'maintenance_work',
          method: 'Bank Transfer',
          note: `${newWork.category}: ${newWork.title}`,
        });
      }
      localNext = {
        ...current,
        extraWork: [newWork, ...(current.extraWork || [])],
        payments: nextPayments,
        updatedAt: now,
      };
    }

    try {
      const updated = await clientsApi.addWorkItem(clientId, item);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not log work: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleUpdateWorkItem = async (
    clientId: string,
    workId: string,
    updates: Partial<ClientWorkItem>
  ) => {
    const current = clients.find(c => c.id === clientId);
    let localNext: Client | null = null;
    if (current) {
      const now = new Date().toISOString();
      let nextPayments = [...(current.payments || [])];
      const nextExtraWork = (current.extraWork || []).map(w => {
        if (w.id !== workId) return w;
        const wasPaid = w.status === 'Paid';
        const merged: ClientWorkItem = { ...w, ...updates };
        const isNowPaid = merged.status === 'Paid';

        if (!wasPaid && isNowPaid && merged.amount > 0) {
          const payId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          merged.paidAt = now;
          merged.paymentId = payId;
          nextPayments.unshift({
            id: payId,
            amount: merged.amount,
            date: now,
            type: 'maintenance_work',
            method: 'Bank Transfer',
            note: `${merged.category}: ${merged.title}`,
          });
        } else if (wasPaid && !isNowPaid) {
          if (w.paymentId) {
            nextPayments = nextPayments.filter(p => p.id !== w.paymentId);
          }
          delete merged.paidAt;
          delete merged.paymentId;
        } else if (isNowPaid && w.paymentId) {
          nextPayments = nextPayments.map(p =>
            p.id === w.paymentId
              ? { ...p, amount: merged.amount, note: `${merged.category}: ${merged.title}` }
              : p
          );
        }
        return merged;
      });

      localNext = {
        ...current,
        extraWork: nextExtraWork,
        payments: nextPayments,
        updatedAt: now,
      };
    }

    try {
      const updated = await clientsApi.updateWorkItem(clientId, workId, updates);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not update work: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleDeleteWorkItem = async (clientId: string, workId: string) => {
    const current = clients.find(c => c.id === clientId);
    const localNext: Client | null = current
      ? {
          ...current,
          extraWork: (current.extraWork || []).filter(w => w.id !== workId),
          updatedAt: new Date().toISOString(),
        }
      : null;

    try {
      const updated = await clientsApi.deleteWorkItem(clientId, workId);
      syncClientInState(updated, true);
    } catch (err) {
      if (localNext) {
        syncClientInState(localNext, true);
      } else {
        toast.error(`Could not delete work: ${(err as Error)?.message || 'Server error'}`);
        throw err;
      }
    }
  };

  const handleClearDemoData = async () => {
    await leadsApi.resetLeadsToMock();
    await refreshData();
    toast.success('Reset leads to clean initial seed data.');
  };

  const handleExportJson = () => {
    const backup = { leads, clients };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `leaddesk-backup-${new Date().toISOString().split('T')[0]}.json`);
    dlAnchor.click();
    toast.success('JSON backup downloaded (leads + clients)');
  };

  // Metrics for Shell Badges
  const metrics = calculateDashboardMetrics(leads);
  const clientSummary = calculateClientsSummary(clients);
  const clientsDueCount = clientSummary.dueOrOverdueCount;

  const dueTodayLeads = leads.filter(
    l => !l.archived && (isFollowUpDueToday(l.nextFollowUpAt) || isFollowUpOverdue(l.nextFollowUpAt))
  );

  return (
    <>
      <Toaster
        position="top-center"
        offset={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
        mobileOffset={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)', left: 16, right: 16 }}
        style={{ zIndex: 9999 }}
        toastOptions={{
          className: 'bg-surface text-ink border border-border-subtle rounded-2xl shadow-xl text-xs font-semibold',
        }}
      />

      <AppShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        dueTodayCount={metrics.followUpsDueCount}
        clientsDueCount={clientsDueCount}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        userName={settings.userName}
        userRole={settings.userRole}
        onOpenQuickAdd={() =>
          activeTab === 'CLIENTS' ? handleOpenNewClientModal() : setIsQuickAddOpen(true)
        }
        onOpenSettings={handleOpenSettings}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onClearDemoData={handleClearDemoData}
      >
        {activeTab === 'HOME' && (
          <HomeView
            leads={leads}
            clients={clients}
            onNavigateTab={handleTabChange}
            onFilterChange={setActiveFilter}
            onOpenQuickAdd={() => setIsQuickAddOpen(true)}
            onOpenNewClient={handleOpenNewClientModal}
            onOpenLead={handleOpenLead}
            onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
            onStartFocusMode={() => setIsFocusModeOpen(true)}
            onDoneFollowUp={lead => {
              handleLogInteraction(
                lead.id,
                {
                  type: 'Note',
                  text: 'Completed scheduled follow-up.',
                  timestamp: new Date().toISOString(),
                },
                new Date(Date.now() + 5 * 86400000).toISOString()
              );
              toast.success('Follow-up marked Done!');
            }}
          />
        )}

        {activeTab === 'LEADS' && (
          <LeadsView
            leads={leads}
            railFilter={activeFilter}
            onClearRailFilter={() => setActiveFilter('ALL')}
            onFilterChange={setActiveFilter}
            onOpenQuickAdd={() => setIsQuickAddOpen(true)}
            onOpenLead={handleOpenLead}
            onUpdateLead={handleUpdateLead}
            onDeleteLead={handleDeleteLead}
          />
        )}

        {activeTab === 'CLIENTS' && (
          <ClientsView
            clients={clients}
            settings={settings}
            defaultCurrency={settings.defaultCurrency || 'PKR'}
            onOpenNewClient={handleOpenNewClientModal}
            onOpenClient={handleOpenClient}
            onEditClient={handleOpenEditClientModal}
            onDeleteClient={handleDeleteClient}
          />
        )}

        {activeTab === 'PIPELINE' && (
          <PipelineView
            leads={leads}
            onOpenLead={handleOpenLead}
            onUpdateStage={(id, stage) => handleUpdateLead(id, { stage })}
          />
        )}

        {activeTab === 'FOLLOW-UPS' && (
          <FollowUpsView
            leads={leads}
            onOpenLead={handleOpenLead}
            onUpdateLead={handleUpdateLead}
            onLogInteraction={handleLogInteraction}
            onStartFocusMode={() => setIsFocusModeOpen(true)}
          />
        )}

        {activeTab === 'ANALYTICS' && <AnalyticsView leads={leads} />}
      </AppShell>

      {/* Quick Add Lead Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        existingLeads={leads}
        onSaveLead={handleSaveNewLead}
        onOpenExistingLead={handleOpenLead}
      />

      {/* Lead Detail Drawer */}
      <LeadDrawer
        lead={selectedLead}
        onClose={handleCloseLead}
        onUpdateLead={handleUpdateLead}
        onDeleteLead={handleDeleteLead}
        onLogInteraction={handleLogInteraction}
        onUpdateInteraction={handleUpdateInteraction}
        onDeleteInteraction={handleDeleteInteraction}
        onConvertToClient={handleConvertLeadToClient}
      />

      {/* Client Form Modal (Add / Edit / Convert from Lead) */}
      <ClientFormModal
        isOpen={isClientFormOpen}
        onClose={() => {
          setIsClientFormOpen(false);
          setEditingClient(null);
          setConvertingLead(null);
          setConvertingWonValue(undefined);
        }}
        editingClient={editingClient}
        prefillLead={convertingLead}
        prefillWonValue={convertingWonValue}
        leads={leads}
        defaultCurrency={settings.defaultCurrency || 'PKR'}
        onCreateClient={handleCreateClient}
        onUpdateClient={handleUpdateClient}
      />

      {/* Client Detail Drawer (Credit Progress, Maintenance Work, Recurring Plans, Payment History) */}
      <ClientDetailDrawer
        client={selectedClient}
        settings={settings}
        onClose={handleCloseClient}
        onEditClient={client => handleOpenEditClientModal(client)}
        onUpdateClient={handleUpdateClient}
        onDeleteClient={handleDeleteClient}
        onAddPayment={handleAddPayment}
        onUpdatePayment={handleUpdatePayment}
        onDeletePayment={handleDeletePayment}
        onAddService={handleAddService}
        onUpdateService={handleUpdateService}
        onDeleteService={handleDeleteService}
        onCollectService={handleCollectService}
        onAddWorkItem={handleAddWorkItem}
        onUpdateWorkItem={handleUpdateWorkItem}
        onDeleteWorkItem={handleDeleteWorkItem}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        settings={settings}
        onSaveSettings={async updates => {
          const mergedLocal: AppSettings = { ...settings, ...updates };
          setSettings(mergedLocal);
          let finalSettings = mergedLocal;
          try {
            finalSettings = await settingsApi.updateSettings(updates);
            setSettings(finalSettings);
          } catch (err) {
            console.warn('[App] /api/settings update failed; keeping local + Firestore settings:', err);
          }
          if (firebaseUser?.uid && firebaseUser.emailVerified) {
            try {
              await syncSettingsToFirestore(firebaseUser.uid, finalSettings);
            } catch (err) {
              console.error('[App] Firestore settings sync failed:', err);
            }
          }
        }}
        onClearDemoData={handleClearDemoData}
        onExportJson={handleExportJson}
        onToggleTheme={toggleTheme}
      />

      {/* Templates Modal */}
      <TemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
      />

      {/* Help & Shortcuts Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* Command Palette (⌘K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        leads={leads}
        clients={clients}
        onOpenLead={handleOpenLead}
        onOpenClient={client => {
          handleTabChange('CLIENTS');
          handleOpenClient(client);
        }}
        onNavigateTab={handleTabChange}
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        onOpenNewClient={handleOpenNewClientModal}
      />

      {/* Focus Mode Follow-up Queue */}
      <FocusModeModal
        isOpen={isFocusModeOpen}
        onClose={() => setIsFocusModeOpen(false)}
        leads={dueTodayLeads}
        onMarkDone={async lead => {
          await handleLogInteraction(
            lead.id,
            {
              type: 'Note',
              text: 'Completed follow-up in Focus Mode.',
              timestamp: new Date().toISOString(),
            },
            new Date(Date.now() + 5 * 86400000).toISOString()
          );
        }}
        onSnooze={async (lead, days) => {
          const nextDate = new Date();
          nextDate.setDate(nextDate.getDate() + days);
          nextDate.setHours(10, 0, 0, 0);
          await handleUpdateLead(lead.id, { nextFollowUpAt: nextDate.toISOString() });
        }}
      />
    </>
  );
}
