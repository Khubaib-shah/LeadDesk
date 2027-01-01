/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowLeft,
  Phone,
  Mail,
  Copy,
  Calendar,
  Clock,
  Send,
  Trash2,
  Archive,
  Trophy,
  XCircle,
  Plus,
  Mic,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  Volume2,
  VolumeX,
  Edit3,
  FileText,
  UserCheck,
  Check,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { Lead, LeadTemplate, LeadStage, LeadTemperature, InteractionType } from '../../types';
import { Avatar } from '../common/Avatar';
import { StageBadge, SourceBadge, TemperatureBadge } from '../common/Badge';
import { CustomSelect } from '../common/Select';
import { EditLeadModal } from './EditLeadModal';
import { useTextToSpeech, useVoiceRecognition } from '../../utils/speech';
import {
  getLeadDisplayName,
  buildWhatsAppUrl,
  buildGmailComposeUrl,
  buildGoogleCalendarUrl,
  generateIcsContent,
  formatFollowUpDateDisplay,
  fillTemplateVariables,
} from '../../utils/leads';
import { SEED_TEMPLATES } from '../../data/seedTemplates';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface LeadDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  onUpdateLead: (id: string, updates: Partial<Lead>) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
  onLogInteraction: (leadId: string, interaction: { type: InteractionType; text: string; timestamp: string }, nextDate?: string) => Promise<void>;
  onUpdateInteraction?: (leadId: string, interactionId: string, updates: { type: InteractionType; text: string }) => Promise<void>;
  onDeleteInteraction?: (leadId: string, interactionId: string) => Promise<void>;
  onConvertToClient?: (lead: Lead, wonValue?: number) => void;
}

const STAGES: LeadStage[] = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal sent',
  'Negotiation',
  'Won',
  'Lost',
];

const TEMPERATURES: LeadTemperature[] = ['Hot', 'Warm', 'Cold'];

const LOST_REASONS = [
  'Budget constraints',
  'Unresponsive',
  'Chose competitor',
  'Timeline mismatch',
  'Out of scope',
  'Other',
];

export const LeadDrawer: React.FC<LeadDrawerProps> = ({
  lead,
  onClose,
  onUpdateLead,
  onDeleteLead,
  onLogInteraction,
  onUpdateInteraction,
  onDeleteInteraction,
  onConvertToClient,
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl-1');
  const [interactionType, setInteractionType] = useState<InteractionType>('WhatsApp');
  const [interactionText, setInteractionText] = useState('');
  const [nextCadenceDays, setNextCadenceDays] = useState<number | null>(3);
  const [showWonModal, setShowWonModal] = useState(false);
  const [wonValueInput, setWonValueInput] = useState('');
  const [convertOnWon, setConvertOnWon] = useState(true);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingIntId, setEditingIntId] = useState<string | null>(null);
  const [editingIntType, setEditingIntType] = useState<InteractionType>('Note');
  const [editingIntText, setEditingIntText] = useState('');
  const { isSpeaking, speak, stop } = useTextToSpeech();

  const {
    isListening: isInteractionListening,
    interimTranscript: interactionInterim,
    toggleListening: toggleInteractionListening,
    stopListening: stopInteractionListening,
  } = useVoiceRecognition({
    onResult: (text, isInterim) => {
      if (!isInterim && text.trim()) {
        setInteractionText(prev => (prev ? `${prev.trim()} ${text.trim()}` : text.trim()));
      }
    },
    onError: msg => toast.error(msg),
  });

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showEditModal && !showWonModal && !showLostModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showEditModal, showWonModal, showLostModal]);

  useBodyScrollLock(Boolean(lead));

  if (!lead) return null;

  const displayName = getLeadDisplayName(lead);
  const fallbackTemplate: LeadTemplate = {
    id: 'tpl-default',
    title: 'Direct WhatsApp Outreach',
    category: 'first_reply',
    channel: 'WhatsApp',
    body: 'Hi {{first_name}}, thanks for reaching out regarding {{purpose}}! When would be a good time to connect?',
  };
  const availableTemplates = SEED_TEMPLATES && SEED_TEMPLATES.length > 0 ? SEED_TEMPLATES : [fallbackTemplate];
  const selectedTemplate = availableTemplates.find(t => t.id === selectedTemplateId) || availableTemplates[0] || fallbackTemplate;
  const templateBody = selectedTemplate?.body || fallbackTemplate.body;
  const filledMessage = fillTemplateVariables(templateBody, {
    firstName: displayName.split(' ')[0],
    purpose: lead.purpose,
    myName: 'Creator',
    topic: lead.interestedIn || lead.purpose,
  });

  const waUrl = buildWhatsAppUrl(lead.whatsappNumber, filledMessage);
  const emailUrl = lead.email
    ? buildGmailComposeUrl(
        lead.email,
        selectedTemplate?.subject ? fillTemplateVariables(selectedTemplate.subject, { firstName: displayName, purpose: lead.purpose, myName: 'Creator' }) : `Regarding ${lead.purpose}`,
        filledMessage
      )
    : '';

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(lead.whatsappNumber);
    toast.success('WhatsApp number copied to clipboard');
  };

  const handleDownloadIcs = () => {
    const ics = generateIcsContent(
      `Follow-up: ${displayName} (${lead.purpose})`,
      lead.summary || 'Follow up with lead on LeadDesk',
      lead.nextFollowUpAt
    );
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `followup-${lead.id}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSnooze = async (days: number) => {
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + days);
    nextDate.setHours(10, 0, 0, 0);
    await onUpdateLead(lead.id, { nextFollowUpAt: nextDate.toISOString() });
    toast.success(`Follow-up snoozed +${days} days`);
  };

  const handleDoneFollowUp = async () => {
    // Prompt next cadence or set to 5 days
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 5);
    nextDate.setHours(10, 0, 0, 0);

    await onLogInteraction(
      lead.id,
      {
        type: 'Note',
        text: 'Completed scheduled follow-up check.',
        timestamp: new Date().toISOString(),
      },
      nextDate.toISOString()
    );

    if (navigator.vibrate) navigator.vibrate(50);
    toast.success('Follow-up marked Done! Next follow-up scheduled in 5 days.');
  };

  const handleLogInteractionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interactionText.trim()) return;

    let nextIso: string | undefined = undefined;
    if (nextCadenceDays !== null) {
      const d = new Date();
      d.setDate(d.getDate() + nextCadenceDays);
      d.setHours(10, 0, 0, 0);
      nextIso = d.toISOString();
    }

    await onLogInteraction(
      lead.id,
      {
        type: interactionType,
        text: interactionText.trim(),
        timestamp: new Date().toISOString(),
      },
      nextIso
    );

    setInteractionText('');
    toast.success('Interaction logged');
  };

  const handleMarkWon = async () => {
    const val = parseFloat(wonValueInput) || lead.estimatedValue || 0;
    await onUpdateLead(lead.id, {
      stage: 'Won',
      wonValue: val,
      closedAt: new Date().toISOString(),
    });
    setShowWonModal(false);
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    toast.success(`Lead marked WON at ${val.toLocaleString()}!`);
    if (convertOnWon && onConvertToClient) {
      onConvertToClient(lead, val);
    }
  };

  const handleMarkLost = async (reason: string) => {
    await onUpdateLead(lead.id, {
      stage: 'Lost',
      lostReason: reason,
      closedAt: new Date().toISOString(),
    });
    setShowLostModal(false);
    toast('Lead marked as Lost');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden overscroll-none flex justify-end">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity touch-none"
      />

      {/* Drawer */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative z-50 w-full max-w-[560px] bg-surface text-ink h-[100dvh] shadow-2xl flex flex-col border-l border-border-subtle overflow-hidden"
      >
        {/* Header (iOS Dynamic Island safe-area padded) */}
        <div
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
          className="shrink-0 px-4 sm:px-6 pb-4 sm:pb-5 border-b border-border-subtle bg-surface space-y-3"
        >
          {/* Top Bar with dedicated Back and Close buttons */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              title="Close sidebar (Esc)"
              aria-label="Back to leads list"
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Edit Lead Details"
              >
                <Edit3 size={13} className="text-ink-secondary" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer transition-colors"
                title="Close (Esc)"
                aria-label="Close sidebar"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Lead Avatar, Name & Switchers */}
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={lead.fullName}
              phone={lead.whatsappNumber}
              avatarColor={lead.avatarColor}
              size={44}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-xl font-bold text-ink tracking-tight truncate">
                  {displayName}
                </h2>
                <SourceBadge source={lead.source} />
              </div>

              {/* Stage & Temperature Switchers */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <CustomSelect
                  size="sm"
                  value={lead.stage}
                  onChange={val => onUpdateLead(lead.id, { stage: val as LeadStage })}
                  className="w-32 sm:w-36"
                  options={STAGES.map(s => ({ value: s, label: s }))}
                />

                <div className="flex items-center p-0.5 bg-surface-subtle rounded-md border border-border-subtle">
                  {TEMPERATURES.map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onUpdateLead(lead.id, { temperature: t })}
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                        lead.temperature === t
                          ? t === 'Hot'
                            ? 'bg-[#FF7A59] text-white font-bold'
                            : t === 'Warm'
                            ? 'bg-[#F5B544] text-white font-bold'
                            : 'bg-[#7BB2F9] text-white font-bold'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' }}
          className="flex-1 min-h-0 overflow-y-auto ios-scroll-area p-4 sm:p-6 space-y-6"
        >
          {/* Quick Action Bar (Responsive: prominent, well-proportioned WhatsApp button on mobile) */}
          <div className="flex flex-col sm:grid sm:grid-cols-4 gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 sm:h-10 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] shrink-0"
              title="Open chat on WhatsApp"
            >
              <FaWhatsapp size={18} className="text-white shrink-0" />
              <span className="font-semibold tracking-wide">WhatsApp</span>
            </a>

            <div className="grid grid-cols-3 sm:contents gap-2">
              {lead.email ? (
                <a
                  href={emailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Mail size={14} className="shrink-0" />
                  <span className="truncate">Email</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="h-10 rounded-xl bg-surface-subtle opacity-40 text-ink-disabled text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Mail size={14} className="shrink-0" />
                  <span className="truncate">Email</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyPhone}
                className="h-10 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy size={14} className="shrink-0" />
                <span className="truncate">Copy #</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadIcs}
                className="h-10 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Calendar size={14} className="shrink-0" />
                <span className="truncate">Cal (.ics)</span>
              </button>
            </div>
          </div>

          {/* WhatsApp Template Picker & Live Preview */}
          <div className="p-4 rounded-2xl bg-surface-subtle/80 border border-border-subtle space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">Message Template:</span>
              <CustomSelect
                size="sm"
                value={selectedTemplateId}
                onChange={val => setSelectedTemplateId(val)}
                className="w-48"
                options={availableTemplates.map(t => ({
                  value: t.id,
                  label: t.title,
                }))}
              />
            </div>
            <div className="relative bg-surface p-3 rounded-xl border border-border-subtle/60">
              <p className="text-xs text-ink-secondary italic leading-relaxed pr-8">
                "{filledMessage}"
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking) {
                    stop();
                  } else {
                    speak(filledMessage);
                  }
                }}
                title={isSpeaking ? 'Stop text-to-speech' : 'Listen to message (Text-to-Speech)'}
                className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isSpeaking ? 'bg-lime text-[#14161A]' : 'hover:bg-surface-subtle text-ink-secondary'
                }`}
              >
                {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            </div>
          </div>

          {/* Next Follow-up Section */}
          <div className="p-4 rounded-2xl bg-surface border border-border-subtle shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-semantic-overdue" />
                <span className="text-xs font-bold text-ink">Next Follow-up</span>
              </div>
              <span className="text-xs font-semibold text-ink-secondary">
                {formatFollowUpDateDisplay(lead.nextFollowUpAt)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDoneFollowUp}
                className="flex-1 h-9 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <CheckCircle2 size={14} className="text-[#14161A]" />
                <span className="text-[#14161A]">Mark Done</span>
              </button>

              <div className="flex items-center gap-1">
                {[
                  { label: '+1d', days: 1 },
                  { label: '+3d', days: 3 },
                  { label: '+1w', days: 7 },
                ].map(s => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => handleSnooze(s.days)}
                    className="h-9 px-2.5 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-xs font-semibold text-ink cursor-pointer transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Lead Details Accordion / Summary */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Lead Details</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="text-xs font-semibold text-ink-secondary hover:text-ink flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Edit3 size={12} />
                <span>Edit details</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-subtle">
                <span className="text-ink-muted block text-[11px]">Purpose / Scope</span>
                <span className="font-semibold text-ink mt-0.5 block">{lead.purpose}</span>
              </div>
              <div className="p-3 rounded-xl bg-surface-subtle">
                <span className="text-ink-muted block text-[11px]">Estimated Value</span>
                <span className="font-semibold text-ink mt-0.5 block">
                  {lead.estimatedValue ? lead.estimatedValue.toLocaleString() : 'Not specified'}
                </span>
              </div>
            </div>

            {lead.sourceDetail && (
              <div className="p-3 rounded-xl bg-surface-subtle text-xs">
                <span className="text-ink-muted block text-[11px]">Content Attribution</span>
                <span className="font-semibold text-ink mt-0.5 block">{lead.sourceDetail}</span>
              </div>
            )}

            {lead.summary && (
              <div className="relative p-3 rounded-xl bg-surface-subtle text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-ink-muted text-[11px]">Discussion Summary</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        stop();
                      } else {
                        speak(lead.summary || '');
                      }
                    }}
                    title={isSpeaking ? 'Stop text-to-speech' : 'Read notes aloud (Text-to-Speech)'}
                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                      isSpeaking ? 'bg-lime text-[#14161A]' : 'hover:bg-border-subtle text-ink-secondary'
                    }`}
                  >
                    {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  </button>
                </div>
                <p className="font-medium text-ink leading-relaxed">{lead.summary}</p>
              </div>
            )}

            {lead.tags && lead.tags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {lead.tags.map(t => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-md bg-active-chip text-ink text-[11px] font-semibold"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Log Interaction Composer (Non-overflowing responsive layout) */}
          <form onSubmit={handleLogInteractionSubmit} className="space-y-3 pt-3 border-t border-border-subtle">
            {/* Header: Title + Voice Dictate button */}
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Log Interaction</h3>
              <button
                type="button"
                onClick={() => toggleInteractionListening()}
                title={isInteractionListening ? 'Stop voice typing (Listening)' : 'Start voice typing (Dictation)'}
                className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isInteractionListening
                    ? 'bg-semantic-overdue text-white animate-pulse shadow-xs'
                    : 'bg-surface-subtle hover:bg-border-subtle text-ink-secondary hover:text-ink border border-border-subtle'
                }`}
              >
                <Mic size={13} className={isInteractionListening ? 'animate-bounce' : ''} />
                <span>{isInteractionListening ? 'Listening...' : 'Voice Dictate'}</span>
              </button>
            </div>

            {/* Interaction Types: 5-column responsive segmented bar */}
            <div className="grid grid-cols-5 gap-1 p-1 bg-surface-subtle rounded-xl border border-border-subtle">
              {[
                { type: 'WhatsApp' as InteractionType, label: 'WhatsApp', icon: <FaWhatsapp size={13} className="text-[#25D366] shrink-0" /> },
                { type: 'Email' as InteractionType, label: 'Email', icon: <Mail size={13} className="shrink-0" /> },
                { type: 'Call' as InteractionType, label: 'Call', icon: <Phone size={13} className="shrink-0" /> },
                { type: 'Meeting' as InteractionType, label: 'Meeting', icon: <Calendar size={13} className="shrink-0" /> },
                { type: 'Note' as InteractionType, label: 'Note', icon: <FileText size={13} className="shrink-0" /> },
              ].map(item => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setInteractionType(item.type)}
                  className={`h-8 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    interactionType === item.type
                      ? 'bg-surface text-ink font-bold shadow-xs border border-border-subtle'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                  title={item.label}
                >
                  {item.icon}
                  <span className="hidden sm:inline truncate">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="relative">
              <textarea
                rows={2}
                dir="auto"
                value={interactionText}
                onChange={e => setInteractionText(e.target.value)}
                placeholder={`Summary of ${interactionType}...`}
                className="w-full p-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled focus:outline-none focus:border-border-strong transition-colors"
              />

              {/* Live Dictation Status & Interim Preview */}
              {isInteractionListening && (
                <div className="mt-1 flex items-center justify-between px-2.5 py-1 rounded-lg bg-surface-subtle border border-semantic-overdue/40 text-[11px]">
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <span className="w-1.5 h-1.5 rounded-full bg-semantic-overdue animate-ping flex-shrink-0" />
                    <span className="text-ink-muted flex-shrink-0">Listening:</span>
                    <span className="font-medium text-ink italic truncate">
                      {interactionInterim || 'Speak now...'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => stopInteractionListening()}
                    className="font-bold text-semantic-overdue hover:underline cursor-pointer ml-2 flex-shrink-0"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                <span>Next follow-up:</span>
                <CustomSelect
                  size="sm"
                  value={nextCadenceDays === null ? 'none' : String(nextCadenceDays)}
                  onChange={val => setNextCadenceDays(val === 'none' ? null : parseInt(val))}
                  className="w-28"
                  options={[
                    { value: '2', label: '+2 days' },
                    { value: '3', label: '+3 days' },
                    { value: '5', label: '+5 days' },
                    { value: '10', label: '+10 days' },
                    { value: 'none', label: 'None' },
                  ]}
                />
              </div>

              <button
                type="submit"
                disabled={!interactionText.trim()}
                className="h-8 px-3 rounded-lg bg-lime hover:bg-lime-hover disabled:opacity-40 text-[#14161A] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Send size={12} className="text-[#14161A]" />
                <span className="text-[#14161A]">Log</span>
              </button>
            </div>
          </form>

          {/* Activity Timeline (Newest first — every entry editable & deletable) */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Activity Timeline</h3>
            {lead.interactions && lead.interactions.length > 0 ? (
              <div className="space-y-2.5">
                {[...lead.interactions].reverse().map(int => {
                  const isEditing = editingIntId === int.id;
                  return (
                    <div
                      key={int.id}
                      className="p-3 rounded-xl bg-surface-subtle/80 border border-border-subtle text-xs space-y-1.5"
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1 flex-wrap">
                            {(['WhatsApp', 'Email', 'Call', 'Meeting', 'Note'] as InteractionType[]).map(t => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setEditingIntType(t)}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                  editingIntType === t
                                    ? 'bg-ink text-surface font-bold'
                                    : 'bg-surface text-ink-secondary hover:text-ink border border-border-subtle'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                          <textarea
                            rows={2}
                            dir="auto"
                            value={editingIntText}
                            onChange={e => setEditingIntText(e.target.value)}
                            className="w-full p-2.5 rounded-lg bg-surface border border-border-strong text-xs text-ink"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingIntId(null)}
                              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-ink-secondary hover:bg-surface cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!editingIntText.trim()}
                              onClick={async () => {
                                if (!editingIntText.trim()) return;
                                if (onUpdateInteraction) {
                                  await onUpdateInteraction(lead.id, int.id, {
                                    type: editingIntType,
                                    text: editingIntText.trim(),
                                  });
                                } else {
                                  const next = lead.interactions.map(item =>
                                    item.id === int.id
                                      ? { ...item, type: editingIntType, text: editingIntText.trim() }
                                      : item
                                  );
                                  await onUpdateLead(lead.id, { interactions: next });
                                }
                                setEditingIntId(null);
                                toast.success('Interaction updated');
                              }}
                              className="h-7 px-2.5 rounded-lg bg-lime text-[#14161A] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Check size={12} />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-ink">{int.type}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {format(new Date(int.timestamp), 'MMM d, h:mm a')}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIntId(int.id);
                                  setEditingIntType(int.type);
                                  setEditingIntText(int.text);
                                }}
                                title="Edit interaction"
                                aria-label="Edit interaction"
                                className="w-6 h-6 rounded-md hover:bg-surface text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (onDeleteInteraction) {
                                    await onDeleteInteraction(lead.id, int.id);
                                  } else {
                                    const next = lead.interactions.filter(item => item.id !== int.id);
                                    await onUpdateLead(lead.id, {
                                      interactions: next,
                                      followUpCount: Math.max(0, next.length),
                                    });
                                  }
                                  toast.success('Interaction deleted');
                                }}
                                title="Delete interaction"
                                aria-label="Delete interaction"
                                className="w-6 h-6 rounded-md hover:bg-semantic-overdue/10 text-ink-muted hover:text-semantic-overdue flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                          <p className="text-ink-secondary leading-relaxed whitespace-pre-wrap">{int.text}</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-ink-disabled italic">No interactions recorded yet.</p>
            )}
          </div>
        </div>

        {/* Footer Actions: Mark Won / Convert to Client / Mark Lost / Delete */}
        <div className="p-4 border-t border-border-subtle bg-surface flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setShowWonModal(true)}
              className="h-9 px-3 rounded-xl bg-[#92E2B3] hover:opacity-90 text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trophy size={14} />
              <span>Mark Won</span>
            </button>

            {onConvertToClient && (
              <button
                type="button"
                onClick={() => onConvertToClient(lead)}
                className="h-9 px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Convert lead into a paying software client for credit or recurring tracking"
              >
                <UserCheck size={14} />
                <span>To Client</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowLostModal(true)}
              className="h-9 px-2.5 rounded-xl bg-surface-subtle hover:bg-border-subtle text-ink-secondary text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <XCircle size={14} />
              <span>Lost</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              aria-label="Close sidebar"
            >
              <span>Close</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDeleteLead(lead.id);
                onClose();
              }}
              title="Delete lead"
              className="w-9 h-9 rounded-xl hover:bg-semantic-overdue/10 text-semantic-overdue flex items-center justify-center cursor-pointer transition-colors"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Won Dialog Modal */}
      {showWonModal && (
        <div
          className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowWonModal(false)}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.16 }}
            onClick={e => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-surface p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] rounded-t-3xl sm:rounded-2xl shadow-2xl text-ink space-y-4 border-t sm:border border-border-subtle"
          >
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-border-strong" />
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-pastel-mint flex items-center justify-center text-ink shrink-0">
                <Trophy size={18} />
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base text-ink">Mark Deal Won</h3>
                <p className="text-xs text-ink-muted">Final closed value</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Final Deal Value</label>
              <input
                type="number"
                value={wonValueInput}
                onChange={e => setWonValueInput(e.target.value)}
                placeholder={lead.estimatedValue ? String(lead.estimatedValue) : '50000'}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-subtle border border-border-subtle text-sm text-ink font-bold focus:outline-none focus:border-border-strong"
              />
            </div>

            {onConvertToClient && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-subtle border border-border-subtle cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertOnWon}
                  onChange={e => setConvertOnWon(e.target.checked)}
                  className="mt-0.5 rounded accent-[#14161A]"
                />
                <span className="text-xs text-ink">
                  <span className="font-semibold block">Add to Clients</span>
                  <span className="text-[11px] text-ink-muted">
                    Track payments, credit balance, or recurring plans.
                  </span>
                </span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWonModal(false)}
                className="px-3.5 h-10 rounded-xl text-xs font-semibold hover:bg-surface-subtle text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkWon}
                className="flex-1 sm:flex-none px-4 h-10 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] font-bold text-xs cursor-pointer shadow-xs"
              >
                <span className="text-[#14161A]">Confirm Won</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Lost Dialog Modal */}
      {showLostModal && (
        <div
          className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowLostModal(false)}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.16 }}
            onClick={e => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-surface p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] rounded-t-3xl sm:rounded-2xl shadow-2xl text-ink space-y-4 border-t sm:border border-border-subtle"
          >
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-border-strong" />
            </div>

            <div>
              <h3 className="font-bold text-sm sm:text-base text-ink">Mark Lead as Lost</h3>
              <p className="text-xs text-ink-muted">Select a reason:</p>
            </div>

            <div className="flex flex-col gap-1.5">
              {LOST_REASONS.map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleMarkLost(r)}
                  className="w-full p-3 rounded-xl text-xs font-semibold bg-surface-subtle hover:bg-border-subtle text-ink text-left transition-colors cursor-pointer"
                >
                  {r}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowLostModal(false)}
              className="w-full h-10 rounded-xl text-xs font-semibold hover:bg-surface-subtle text-ink cursor-pointer"
            >
              Cancel
            </button>
          </motion.div>
        </div>
      )}

      {/* Edit Lead Modal */}
      <EditLeadModal
        isOpen={showEditModal}
        lead={lead}
        onClose={() => setShowEditModal(false)}
        onSave={async (leadId, updates) => {
          await onUpdateLead(leadId, updates);
        }}
      />
    </div>
  );
};
