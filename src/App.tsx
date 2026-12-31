/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Toaster, toast } from 'sonner';
import {
  Lead,
  Client,
  ClientPayment,
  RecurringService,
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

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    userName: 'Zubair',
    userSignature: 'Best regards,\nZubair',
    defaultCountryCode: 'PK',
    defaultCurrency: 'PKR',
    defaultFollowUpTime: '10:00',
    cadenceDays: [2, 5, 10],
    goingColdDays: 7,
    theme: 'light',
    reducedMotion: false,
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

  // Load leads, clients, and settings
  const refreshData = useCallback(async () => {
    try {
      const [allLeads, allClients, s] = await Promise.all([
        leadsApi.fetchLeads(),
        clientsApi.fetchClients(),
        settingsApi.fetchSettings(),
      ]);
      setLeads(allLeads);
      setClients(allClients);
      setSettings(s);
    } catch (err) {
      console.error('Failed to load workspace data from API:', err);
      toast.error(`API Error: ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    refreshData();
    syncExistingPushSubscription();
  }, [refreshData]);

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

    setLeads(prev => prev.filter(l => l.id !== id));
    if (selectedLead && selectedLead.id === id) {
      handleCloseLead();
    }

    try {
      await leadsApi.deleteLead(id);
      toast('Lead removed', {
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              const restored = await leadsApi.createLead(previous);
              setLeads(prev => [restored, ...prev]);
              toast.success('Lead restored successfully');
            } catch (err: any) {
              toast.error(`Could not restore lead: ${err?.message || 'Server error'}`);
            }
          },
        },
      });
    } catch (err: any) {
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
    } catch (err: any) {
      setLeads(prev => prev.map(l => (l.id === leadId ? previous : l)));
      if (selectedLead?.id === leadId) setSelectedLead(previous);
      toast.error(`Could not delete interaction: ${err?.message || 'Server error'}`);
    }
  };

  // =============================================
  // Software Clients, Payments & Recurring Handlers
  // =============================================
  const syncClientInState = (updated: Client) => {
    setClients(prev => prev.map(c => (c.id === updated.id ? updated : c)));
    if (selectedClient?.id === updated.id) {
      setSelectedClient(updated);
    }
  };

  const handleCreateClient = async (payload: Partial<Client>): Promise<Client> => {
    const created = await clientsApi.createClient(payload);
    setClients(prev => [created, ...prev]);
    toast.success(`Client "${created.fullName}" added to Clients & Recovery`, {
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
    syncClientInState(optimistic);

    try {
      const updated = await clientsApi.updateClient(id, updates);
      syncClientInState(updated);
    } catch (err: any) {
      syncClientInState(previous);
      toast.error(`Unable to update client: ${err?.message || 'Server error'}`);
    }
  };

  const handleDeleteClient = async (id: string) => {
    const previous = clients.find(c => c.id === id);
    if (!previous) return;

    setClients(prev => prev.filter(c => c.id !== id));
    if (selectedClient?.id === id) {
      handleCloseClient();
    }

    try {
      await clientsApi.deleteClient(id);
      toast('Client deleted', {
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              const restored = await clientsApi.createClient(previous);
              setClients(prev => [restored, ...prev]);
              toast.success('Client restored');
            } catch (err: any) {
              toast.error(`Could not restore client: ${err?.message || 'Server error'}`);
            }
          },
        },
      });
    } catch (err: any) {
      setClients(prev => [previous, ...prev]);
      toast.error(`Unable to delete client: ${err?.message || 'Server error'}`);
    }
  };

  const handleAddPayment = async (
    clientId: string,
    payment: Omit<ClientPayment, 'id'>
  ) => {
    try {
      const updated = await clientsApi.addClientPayment(clientId, payment);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not record payment: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleUpdatePayment = async (
    clientId: string,
    paymentId: string,
    updates: Partial<ClientPayment>
  ) => {
    try {
      const updated = await clientsApi.updateClientPayment(clientId, paymentId, updates);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not update payment: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleDeletePayment = async (clientId: string, paymentId: string) => {
    try {
      const updated = await clientsApi.deleteClientPayment(clientId, paymentId);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not delete payment: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleAddService = async (
    clientId: string,
    service: Omit<RecurringService, 'id'>
  ) => {
    try {
      const updated = await clientsApi.addRecurringService(clientId, service);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not add recurring plan: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleUpdateService = async (
    clientId: string,
    serviceId: string,
    updates: Partial<RecurringService>
  ) => {
    try {
      const updated = await clientsApi.updateRecurringService(clientId, serviceId, updates);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not update recurring plan: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleDeleteService = async (clientId: string, serviceId: string) => {
    try {
      const updated = await clientsApi.deleteRecurringService(clientId, serviceId);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not delete recurring plan: ${err?.message || 'Server error'}`);
      throw err;
    }
  };

  const handleCollectService = async (
    clientId: string,
    serviceId: string,
    options?: { amount?: number; method?: PaymentMethod; note?: string }
  ) => {
    try {
      const updated = await clientsApi.collectRecurringPayment(clientId, serviceId, options);
      syncClientInState(updated);
    } catch (err: any) {
      toast.error(`Could not collect payment: ${err?.message || 'Server error'}`);
      throw err;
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

      {/* Client Detail Drawer (Credit Progress, Recurring Plans, Payment History) */}
      <ClientDetailDrawer
        client={selectedClient}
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
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        settings={settings}
        onSaveSettings={async updates => {
          const s = await settingsApi.updateSettings(updates);
          setSettings(s);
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
