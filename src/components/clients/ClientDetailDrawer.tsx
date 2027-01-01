/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  ArrowLeft,
  Edit3,
  Trash2,
  Copy,
  Plus,
  Check,
  Repeat,
  CreditCard,
  Calendar,
  CheckCircle2,
  Server,
  Wrench,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import {
  Client,
  ClientPayment,
  RecurringService,
  ClientWorkItem,
  WorkCategory,
  WorkPaymentStatus,
  DeliveryStatus,
  PaymentType,
  PaymentMethod,
  RecurringCategory,
  BillingCycle,
  ServiceStatus,
  AppSettings,
  ReminderLanguage,
} from '../../types';
import { Avatar } from '../common/Avatar';
import { CustomSelect } from '../common/Select';
import { DatePicker } from '../common/DatePicker';
import {
  formatMoney,
  getClientFinancials,
  getRecurringServiceStatus,
  formatDueCountdown,
  getPaymentTypeLabel,
  buildPaymentReminderWhatsAppUrl,
} from '../../utils/clients';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface ClientDetailDrawerProps {
  client: Client | null;
  settings?: AppSettings;
  onClose: () => void;
  onEditClient: (client: Client) => void;
  onUpdateClient: (id: string, updates: Partial<Client>) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onAddPayment: (clientId: string, payment: Omit<ClientPayment, 'id'>) => Promise<void>;
  onUpdatePayment: (
    clientId: string,
    paymentId: string,
    updates: Partial<ClientPayment>
  ) => Promise<void>;
  onDeletePayment: (clientId: string, paymentId: string) => Promise<void>;
  onAddService: (clientId: string, service: Omit<RecurringService, 'id'>) => Promise<void>;
  onUpdateService: (
    clientId: string,
    serviceId: string,
    updates: Partial<RecurringService>
  ) => Promise<void>;
  onDeleteService: (clientId: string, serviceId: string) => Promise<void>;
  onCollectService: (
    clientId: string,
    serviceId: string,
    options?: { amount?: number; method?: PaymentMethod; note?: string; cycles?: number }
  ) => Promise<void>;
  onAddWorkItem: (clientId: string, item: Omit<ClientWorkItem, 'id'>) => Promise<void>;
  onUpdateWorkItem: (
    clientId: string,
    workId: string,
    updates: Partial<ClientWorkItem>
  ) => Promise<void>;
  onDeleteWorkItem: (clientId: string, workId: string) => Promise<void>;
}

const PAYMENT_TYPES: Array<{ value: PaymentType; label: string }> = [
  { value: 'down_payment', label: 'Down Payment' },
  { value: 'partial_payment', label: 'Partial Credit Payment' },
  { value: 'full_settlement', label: 'Full Balance Settlement' },
  { value: 'maintenance_work', label: 'Maintenance / Repair Work' },
  { value: 'recurring_hosting', label: 'Hosting Fee' },
  { value: 'recurring_maintenance', label: 'Maintenance Fee' },
  { value: 'recurring_other', label: 'Other Subscription' },
];

const WORK_CATEGORIES: WorkCategory[] = [
  'Bug Fix',
  'Repair',
  'Enhancement',
  'Feature Update',
  'Maintenance',
  'Other',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer',
  'JazzCash',
  'EasyPaisa',
  'Cash',
  'Wise',
  'Payoneer',
  'Stripe',
  'Other',
];

const RECURRING_CATEGORIES: RecurringCategory[] = [
  'Hosting + Maintenance',
  'Hosting',
  'Maintenance',
  'Domain & SSL',
  'Retainer',
];

const BILLING_CYCLES: BillingCycle[] = ['Monthly', 'Quarterly', 'Yearly'];
const SERVICE_STATUSES: ServiceStatus[] = ['Active', 'Paused', 'Expired'];
const DELIVERY_STATUSES: DeliveryStatus[] = ['In Progress', 'Delivered', 'Maintenance Only'];

function toDateInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function nextMonthDateInput(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().split('T')[0];
}

export const ClientDetailDrawer: React.FC<ClientDetailDrawerProps> = ({
  client,
  settings,
  onClose,
  onEditClient,
  onUpdateClient,
  onDeleteClient,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
  onAddService,
  onUpdateService,
  onDeleteService,
  onCollectService,
  onAddWorkItem,
  onUpdateWorkItem,
  onDeleteWorkItem,
}) => {
  const [reminderLang, setReminderLang] = useState<ReminderLanguage>(
    settings?.defaultReminderLanguage || 'english'
  );

  // Add Payment composer state
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState<PaymentType>('partial_payment');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [payNote, setPayNote] = useState('');

  // Edit Payment inline state
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [editPayAmount, setEditPayAmount] = useState('');
  const [editPayType, setEditPayType] = useState<PaymentType>('partial_payment');
  const [editPayMethod, setEditPayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [editPayDate, setEditPayDate] = useState('');
  const [editPayNote, setEditPayNote] = useState('');

  // Add / Edit Recurring Service state
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [srvTitle, setSrvTitle] = useState('Monthly Hosting & Maintenance');
  const [srvCategory, setSrvCategory] = useState<RecurringCategory>('Hosting + Maintenance');
  const [srvAmount, setSrvAmount] = useState('');
  const [srvCycle, setSrvCycle] = useState<BillingCycle>('Monthly');
  const [srvDueDate, setSrvDueDate] = useState(nextMonthDateInput);
  const [srvEndDate, setSrvEndDate] = useState(nextMonthDateInput);
  const [srvStatus, setSrvStatus] = useState<ServiceStatus>('Active');
  const [srvNotes, setSrvNotes] = useState('');

  // Add / Edit Maintenance, Bug Fix & Extra Work state
  const [showWorkForm, setShowWorkForm] = useState(false);
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [workTitle, setWorkTitle] = useState('');
  const [workCategory, setWorkCategory] = useState<WorkCategory>('Bug Fix');
  const [workAmount, setWorkAmount] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [workStatus, setWorkStatus] = useState<WorkPaymentStatus>('Unpaid');
  const [workDesc, setWorkDesc] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setReminderLang(settings?.defaultReminderLanguage || 'english');
  }, [settings?.defaultReminderLanguage]);

  useEffect(() => {
    setShowAddPayment(false);
    setEditingPaymentId(null);
    setShowServiceForm(false);
    setEditingServiceId(null);
    setShowWorkForm(false);
    setEditingWorkId(null);
  }, [client?.id]);

  useBodyScrollLock(Boolean(client));

  if (!client) return null;

  const fin = getClientFinancials(client);
  const extraWorkList = Array.isArray(client.extraWork) ? client.extraWork : [];
  const waUrl = buildPaymentReminderWhatsAppUrl(client, 'auto', undefined, {
    language: reminderLang,
    settings,
  });

  const handleCopyPhone = () => {
    if (!client.phoneNumber) return;
    navigator.clipboard.writeText(client.phoneNumber);
    toast.success('Phone number copied');
  };

  const openNewWorkForm = () => {
    setEditingWorkId(null);
    setWorkTitle('');
    setWorkCategory('Bug Fix');
    setWorkAmount('');
    setWorkDate(new Date().toISOString().split('T')[0]);
    setWorkStatus('Unpaid');
    setWorkDesc('');
    setShowWorkForm(true);
  };

  const openEditWorkForm = (item: ClientWorkItem) => {
    setEditingWorkId(item.id);
    setWorkTitle(item.title);
    setWorkCategory(item.category);
    setWorkAmount(String(item.amount));
    setWorkDate(toDateInput(item.date));
    setWorkStatus(item.status);
    setWorkDesc(item.description || '');
    setShowWorkForm(true);
  };

  const handleSaveWorkItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(workAmount);
    if (!workTitle.trim() || isNaN(amt) || amt < 0) {
      toast.error('Enter work title and valid charge amount');
      return;
    }

    const isoDate = workDate ? new Date(workDate).toISOString() : new Date().toISOString();

    if (editingWorkId) {
      await onUpdateWorkItem(client.id, editingWorkId, {
        title: workTitle.trim(),
        category: workCategory,
        amount: amt,
        date: isoDate,
        status: workStatus,
        description: workDesc.trim() || undefined,
      });
      toast.success('Work entry updated');
    } else {
      await onAddWorkItem(client.id, {
        title: workTitle.trim(),
        category: workCategory,
        amount: amt,
        date: isoDate,
        status: workStatus,
        description: workDesc.trim() || undefined,
      });
      toast.success(
        workStatus === 'Paid'
          ? `Logged work & recorded ${formatMoney(amt)}`
          : `Logged unpaid work: ${formatMoney(amt)}`
      );
    }

    setShowWorkForm(false);
    setEditingWorkId(null);
  };

  const openNewServiceForm = () => {
    setEditingServiceId(null);
    setSrvCategory('Hosting + Maintenance');
    setSrvTitle('Monthly Hosting & Maintenance');
    setSrvAmount('');
    setSrvCycle('Monthly');
    const nextM = nextMonthDateInput();
    setSrvDueDate(nextM);
    setSrvEndDate(nextM);
    setSrvStatus('Active');
    setSrvNotes('');
    setShowServiceForm(true);
  };

  const openEditServiceForm = (srv: RecurringService) => {
    setEditingServiceId(srv.id);
    setSrvCategory(srv.category);
    setSrvTitle(srv.title);
    setSrvAmount(String(srv.amount));
    setSrvCycle(srv.billingCycle);
    setSrvDueDate(toDateInput(srv.nextDueDate));
    setSrvEndDate(toDateInput(srv.subscriptionEndDate));
    setSrvStatus(srv.status);
    setSrvNotes(srv.notes || '');
    setShowServiceForm(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(srvAmount);
    if (!srvTitle.trim() || isNaN(amt) || amt <= 0) {
      toast.error('Enter a valid service title and fee amount');
      return;
    }

    const dueIso = srvDueDate ? new Date(srvDueDate).toISOString() : new Date().toISOString();
    const endIso = srvEndDate ? new Date(srvEndDate).toISOString() : dueIso;

    if (editingServiceId) {
      await onUpdateService(client.id, editingServiceId, {
        title: srvTitle.trim(),
        category: srvCategory,
        amount: amt,
        billingCycle: srvCycle,
        nextDueDate: dueIso,
        subscriptionEndDate: endIso,
        status: srvStatus,
        notes: srvNotes.trim() || undefined,
      });
      toast.success('Recurring plan updated');
    } else {
      await onAddService(client.id, {
        title: srvTitle.trim(),
        category: srvCategory,
        amount: amt,
        billingCycle: srvCycle,
        startDate: new Date().toISOString(),
        nextDueDate: dueIso,
        subscriptionEndDate: endIso,
        status: srvStatus,
        notes: srvNotes.trim() || undefined,
      });
      toast.success('Recurring plan added');
    }

    setShowServiceForm(false);
    setEditingServiceId(null);
  };

  const handleAddPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Enter a valid positive payment amount');
      return;
    }

    await onAddPayment(client.id, {
      amount: amt,
      date: payDate ? new Date(payDate).toISOString() : new Date().toISOString(),
      type: payType,
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    setPayAmount('');
    setPayNote('');
    setShowAddPayment(false);
    toast.success(`Recorded ${formatMoney(amt, client.currency)}`);
  };

  const startEditPayment = (p: ClientPayment) => {
    setEditingPaymentId(p.id);
    setEditPayAmount(String(p.amount));
    setEditPayType(p.type);
    setEditPayMethod(p.method);
    setEditPayDate(toDateInput(p.date));
    setEditPayNote(p.note || '');
  };

  const handleSaveEditedPayment = async (paymentId: string) => {
    const amt = parseFloat(editPayAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Amount must be greater than 0');
      return;
    }
    await onUpdatePayment(client.id, paymentId, {
      amount: amt,
      type: editPayType,
      method: editPayMethod,
      date: editPayDate ? new Date(editPayDate).toISOString() : new Date().toISOString(),
      note: editPayNote.trim() || undefined,
    });
    setEditingPaymentId(null);
    toast.success('Payment updated');
  };

  const creditCountdown = formatDueCountdown(client.creditDueDate);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden overscroll-none flex justify-end">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-xs touch-none"
      />

      {/* Drawer Panel */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative z-50 w-full max-w-[580px] bg-surface text-ink h-[100dvh] shadow-2xl flex flex-col border-l border-border-subtle overflow-hidden"
      >
        {/* Header with Back, Edit & Close buttons (iOS Dynamic Island safe-area padded) */}
        <div
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
          className="shrink-0 px-4 sm:px-6 pb-4 sm:pb-5 border-b border-border-subtle bg-surface space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              aria-label="Back to clients"
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEditClient(client)}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Edit3 size={13} className="text-ink-secondary" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer transition-colors"
                aria-label="Close drawer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3 min-w-0">
            <Avatar
              name={client.fullName}
              phone={client.phoneNumber}
              avatarColor={client.avatarColor}
              size={44}
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-xl font-bold text-ink tracking-tight truncate">
                {client.fullName}
              </h2>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-ink-muted mt-0.5">
                {client.phoneNumber && <span className="font-mono">{client.phoneNumber}</span>}
                {client.company && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{client.company}</span>
                  </>
                )}
              </div>

              {/* Delivery Status Switcher */}
              <div className="flex items-center gap-1 p-0.5 bg-surface-subtle rounded-lg border border-border-subtle mt-2.5 w-fit">
                {DELIVERY_STATUSES.map(status => (
                  <button
                    key={status}
                    type="button"
                    onClick={async () => {
                      await onUpdateClient(client.id, {
                        deliveryStatus: status,
                        ...(status === 'Delivered' && !client.deliveredAt
                          ? { deliveredAt: new Date().toISOString() }
                          : {}),
                      });
                      toast.success(`Status updated to ${status}`);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      client.deliveryStatus === status
                        ? 'bg-surface text-ink shadow-2xs border border-border-subtle'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' }}
          className="flex-1 min-h-0 overflow-y-auto ios-scroll-area p-4 sm:p-6 space-y-6"
        >
          {/* Quick Action Bar + English / Roman Urdu Reminder Language Toggle */}
          <div className="space-y-2">
            <div className="flex flex-col sm:grid sm:grid-cols-3 gap-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 sm:h-10 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <FaWhatsapp size={17} className="text-white shrink-0" />
                <span>Send Reminder</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setPayAmount(
                    fin.totalPending > 0 ? String(fin.totalPending) : ''
                  );
                  setPayType(
                    fin.hasPendingCredit
                      ? 'partial_payment'
                      : fin.hasUnpaidWork
                      ? 'maintenance_work'
                      : 'recurring_hosting'
                  );
                  setShowAddPayment(prev => !prev);
                }}
                className="h-10 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus size={15} className="text-[#14161A]" />
                <span className="text-[#14161A]">Record Payment</span>
              </button>

              <button
                type="button"
                onClick={handleCopyPhone}
                disabled={!client.phoneNumber}
                className="h-10 rounded-xl bg-surface-subtle hover:bg-border-subtle disabled:opacity-40 border border-border-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Copy size={14} />
                <span>Copy Phone</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] text-ink-muted">WhatsApp template language:</span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-surface-subtle border border-border-subtle">
                <button
                  type="button"
                  onClick={() => setReminderLang('english')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    reminderLang === 'english'
                      ? 'bg-surface text-ink shadow-2xs border border-border-subtle'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setReminderLang('roman_urdu')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    reminderLang === 'roman_urdu'
                      ? 'bg-surface text-ink shadow-2xs border border-border-subtle'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Roman Urdu
                </button>
              </div>
            </div>
          </div>

          {/* Software Scope & Notes */}
          <div className="p-4 rounded-2xl bg-surface-subtle/70 border border-border-subtle space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">{client.softwareName || 'Software Project'}</span>
            </div>
            {client.softwarePurpose && (
              <p className="text-xs text-ink-secondary">{client.softwarePurpose}</p>
            )}
            {client.notes && (
              <p className="text-xs text-ink-muted pt-2 border-t border-border-subtle leading-relaxed whitespace-pre-wrap">
                {client.notes}
              </p>
            )}
          </div>

          {/* Post-delivery prompt to start hosting/maintenance if delivered with 0 recurring plans */}
          {client.deliveryStatus === 'Delivered' && client.recurringServices.length === 0 && (
            <div className="p-4 rounded-2xl bg-surface border border-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Server size={14} />
                  <span>Software delivered — start recurring billing?</span>
                </p>
                <p className="text-[11px] text-ink-muted">
                  Track monthly hosting or maintenance fees and subscription end dates.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewServiceForm}
                className="h-9 px-3.5 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Add Hosting / Maintenance
              </button>
            </div>
          )}

          {/* Project Credit & Recovery Progress */}
          {client.hasProjectCredit && (
            <div className="p-4 rounded-2xl bg-surface border border-border-subtle space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <CreditCard size={14} className="text-ink-secondary" />
                  <span>Software Payment &amp; Credit Balance</span>
                </span>
                <span className="text-xs font-bold text-ink tabular-nums">
                  {fin.projectPaidPercent}% Paid
                </span>
              </div>

              {/* Clean Progress Bar */}
              <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    fin.projectRemaining === 0 ? 'bg-[#2FB67C]' : 'bg-lime'
                  }`}
                  style={{ width: `${fin.projectPaidPercent}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs tabular-nums">
                <div>
                  <span className="text-[11px] text-ink-muted block">Total Price</span>
                  <span className="font-bold text-ink">
                    {formatMoney(client.totalProjectAmount, client.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">Paid So Far</span>
                  <span className="font-bold text-semantic-success-text">
                    {formatMoney(fin.projectPaid, client.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-ink-muted block">Remaining Credit</span>
                  <span
                    className={`font-bold ${
                      fin.projectRemaining > 0
                        ? 'text-semantic-overdue-text'
                        : 'text-semantic-success-text'
                    }`}
                  >
                    {formatMoney(fin.projectRemaining, client.currency)}
                  </span>
                </div>
              </div>

              {fin.hasPendingCredit && (
                <div className="pt-2.5 border-t border-border-subtle flex items-center justify-between gap-2 text-xs">
                  <span className="text-ink-muted flex items-center gap-1.5">
                    <Calendar size={13} />
                    <span>Next Recovery Due:</span>
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      creditCountdown.status === 'overdue'
                        ? 'text-semantic-overdue-text'
                        : creditCountdown.status === 'today' || creditCountdown.status === 'soon'
                        ? 'text-[#D97706]'
                        : 'text-ink'
                    }`}
                  >
                    {creditCountdown.text}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Add Payment Composer */}
          {showAddPayment && (
            <form
              onSubmit={handleAddPaymentSubmit}
              className="p-4 rounded-2xl bg-surface-subtle border border-border-strong space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-ink">Record New Payment</h4>
                <button
                  type="button"
                  onClick={() => setShowAddPayment(false)}
                  className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">
                    Amount *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={payAmount}
                    onChange={e => setPayAmount(e.target.value)}
                    placeholder="50000"
                    className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Payment Type</label>
                  <CustomSelect
                    size="sm"
                    value={payType}
                    onChange={val => setPayType(val as PaymentType)}
                    className="w-full"
                    buttonClassName="bg-surface"
                    options={PAYMENT_TYPES.map(pt => ({ value: pt.value, label: pt.label }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Method</label>
                  <CustomSelect
                    size="sm"
                    value={payMethod}
                    onChange={val => setPayMethod(val as PaymentMethod)}
                    className="w-full"
                    buttonClassName="bg-surface"
                    options={PAYMENT_METHODS.map(m => ({ value: m, label: m }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">Date</label>
                  <DatePicker
                    size="sm"
                    value={payDate}
                    onChange={setPayDate}
                    buttonClassName="bg-surface"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-ink mb-1">Note (Optional)</label>
                <input
                  type="text"
                  dir="auto"
                  value={payNote}
                  onChange={e => setPayNote(e.target.value)}
                  placeholder="e.g. 2nd installment via Meezan Bank"
                  className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={14} />
                  <span>Save Payment</span>
                </button>
              </div>
            </form>
          )}

          {/* Maintenance, Bug Fixes & Extra Work Log (Add, Edit, Delete, Paid/Unpaid) */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Wrench size={14} className="text-ink-secondary" />
                  <span>Maintenance, Bug Fixes &amp; Extra Work ({extraWorkList.length})</span>
                </h3>
                {fin.hasUnpaidWork && (
                  <p className="text-[11px] font-semibold text-semantic-overdue-text tabular-nums mt-0.5">
                    Unpaid extra work: {formatMoney(fin.unpaidWorkTotal)}
                    {fin.hasPendingCredit
                      ? ` · Total pending: ${formatMoney(fin.totalPending)}`
                      : ''}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {fin.hasUnpaidWork && client.phoneNumber && (
                  <a
                    href={buildPaymentReminderWhatsAppUrl(client, 'work', undefined, {
                      language: reminderLang,
                      settings,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Send WhatsApp bill for unpaid maintenance / repair work"
                    className="h-7 px-2.5 rounded-lg bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-xs font-semibold text-ink flex items-center gap-1"
                  >
                    <FaWhatsapp size={12} className="text-[#25D366]" />
                    <span>Bill</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={openNewWorkForm}
                  className="h-7 px-2.5 rounded-lg bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-xs font-semibold text-ink flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Log Work / Fix</span>
                </button>
              </div>
            </div>

            {showWorkForm && (
              <form
                onSubmit={handleSaveWorkItem}
                className="p-4 rounded-2xl bg-surface-subtle border border-border-strong space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    {editingWorkId ? 'Edit Maintenance / Repair Work' : 'Log Maintenance, Bug Fix or Enhancement'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowWorkForm(false);
                      setEditingWorkId(null);
                    }}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      What work / issue did you fix? *
                    </label>
                    <input
                      type="text"
                      required
                      dir="auto"
                      value={workTitle}
                      onChange={e => setWorkTitle(e.target.value)}
                      placeholder="e.g. Fixed website checkout error & added invoice export"
                      className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Work Type</label>
                    <CustomSelect
                      size="sm"
                      value={workCategory}
                      onChange={val => setWorkCategory(val as WorkCategory)}
                      className="w-full"
                      buttonClassName="bg-surface"
                      options={WORK_CATEGORIES.map(c => ({ value: c, label: c }))}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      Charges *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={workAmount}
                      onChange={e => setWorkAmount(e.target.value)}
                      placeholder="5000"
                      className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Date</label>
                    <DatePicker
                      size="sm"
                      value={workDate}
                      onChange={setWorkDate}
                      buttonClassName="bg-surface"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Payment Status</label>
                    <CustomSelect
                      size="sm"
                      value={workStatus}
                      onChange={val => setWorkStatus(val as WorkPaymentStatus)}
                      className="w-full"
                      buttonClassName="bg-surface"
                      options={[
                        { value: 'Unpaid', label: 'Unpaid' },
                        { value: 'Paid', label: 'Paid' },
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">
                    Details / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={workDesc}
                    onChange={e => setWorkDesc(e.target.value)}
                    placeholder="e.g. Client requested urgent fix on WhatsApp, agreed to pay at month end"
                    className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>{editingWorkId ? 'Update Work' : 'Save Work'}</span>
                  </button>
                </div>
              </form>
            )}

            {extraWorkList.length > 0 ? (
              <div className="space-y-2">
                {extraWorkList.map(item => {
                  const isPaid = item.status === 'Paid';
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-surface border border-border-subtle text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-ink">{item.title}</span>
                            <span className="text-[11px] text-ink-muted">{item.category}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] tabular-nums">
                            <span className="font-bold text-ink">{formatMoney(item.amount)}</span>
                            <span aria-hidden="true" className="text-ink-muted">·</span>
                            <span className="text-ink-muted">
                              {item.date && !isNaN(new Date(item.date).getTime())
                                ? format(new Date(item.date), 'MMM d, yyyy')
                                : '—'}
                            </span>
                            <span aria-hidden="true" className="text-ink-muted">·</span>
                            <span
                              className={`font-bold ${
                                isPaid ? 'text-semantic-success-text' : 'text-semantic-overdue-text'
                              }`}
                            >
                              {isPaid ? 'Paid' : 'Unpaid'}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-ink-secondary pt-0.5">{item.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus: WorkPaymentStatus = isPaid ? 'Unpaid' : 'Paid';
                              await onUpdateWorkItem(client.id, item.id, { status: nextStatus });
                              toast.success(
                                nextStatus === 'Paid'
                                  ? `Marked paid (${formatMoney(item.amount)})`
                                  : 'Marked as unpaid'
                              );
                            }}
                            className={`h-7 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              isPaid
                                ? 'bg-surface-subtle hover:bg-border-subtle text-ink-secondary border border-border-subtle'
                                : 'bg-lime hover:bg-lime-hover text-[#14161A]'
                            }`}
                          >
                            {isPaid ? 'Mark Unpaid' : 'Mark Paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditWorkForm(item)}
                            title="Edit work entry"
                            className="w-7 h-7 rounded-lg hover:bg-surface-subtle text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteWorkItem(client.id, item.id);
                              toast.success('Work entry deleted');
                            }}
                            title="Delete work entry"
                            className="w-7 h-7 rounded-lg hover:bg-semantic-overdue/10 text-ink-muted hover:text-semantic-overdue flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                No extra bug fixes, repairs, or enhancements logged yet.
              </p>
            )}
          </div>

          {/* Recurring Subscriptions / Hosting & Maintenance */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
                <Repeat size={14} className="text-ink-secondary" />
                <span>Recurring Hosting &amp; Maintenance</span>
              </h3>
              <button
                type="button"
                onClick={openNewServiceForm}
                className="h-7 px-2.5 rounded-lg bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-xs font-semibold text-ink flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} />
                <span>Add Plan</span>
              </button>
            </div>

            {/* Add / Edit Recurring Plan Form */}
            {showServiceForm && (
              <form
                onSubmit={handleSaveService}
                className="p-4 rounded-2xl bg-surface-subtle border border-border-strong space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    {editingServiceId ? 'Edit Recurring Plan' : 'New Recurring Plan'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowServiceForm(false);
                      setEditingServiceId(null);
                    }}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Category</label>
                    <CustomSelect
                      size="sm"
                      value={srvCategory}
                      onChange={cat => {
                        setSrvCategory(cat as RecurringCategory);
                        if (!editingServiceId) setSrvTitle(`${srvCycle} ${cat}`);
                      }}
                      className="w-full"
                      buttonClassName="bg-surface"
                      options={RECURRING_CATEGORIES.map(c => ({ value: c, label: c }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Title *</label>
                    <input
                      type="text"
                      required
                      value={srvTitle}
                      onChange={e => setSrvTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      Amount *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={srvAmount}
                      onChange={e => setSrvAmount(e.target.value)}
                      placeholder="5000"
                      className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">Cycle</label>
                      <CustomSelect
                        size="sm"
                        value={srvCycle}
                        onChange={val => setSrvCycle(val as BillingCycle)}
                        className="w-full"
                        buttonClassName="bg-surface"
                        options={BILLING_CYCLES.map(c => ({ value: c, label: c }))}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">Status</label>
                      <CustomSelect
                        size="sm"
                        value={srvStatus}
                        onChange={val => setSrvStatus(val as ServiceStatus)}
                        className="w-full"
                        buttonClassName="bg-surface"
                        options={SERVICE_STATUSES.map(s => ({ value: s, label: s }))}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">Next Due Date</label>
                    <DatePicker
                      size="sm"
                      value={srvDueDate}
                      onChange={setSrvDueDate}
                      buttonClassName="bg-surface"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      Subscription Ends
                    </label>
                    <DatePicker
                      size="sm"
                      value={srvEndDate}
                      onChange={setSrvEndDate}
                      buttonClassName="bg-surface"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-ink mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={srvNotes}
                    onChange={e => setSrvNotes(e.target.value)}
                    placeholder="e.g. DigitalOcean droplet + database backups"
                    className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>{editingServiceId ? 'Update Plan' : 'Save Plan'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* List of Recurring Services (Every one Editable, Deletable, Collectible) */}
            {client.recurringServices.length > 0 ? (
              <div className="space-y-2.5">
                {client.recurringServices.map(srv => {
                  const dueInfo = formatDueCountdown(srv.nextDueDate);
                  const srvStatus = getRecurringServiceStatus(srv);
                  const endStr = srv.subscriptionEndDate
                    ? format(new Date(srv.subscriptionEndDate), 'MMM d, yyyy')
                    : '—';
                  const lastPaidStr = srv.lastPaidAt
                    ? format(new Date(srv.lastPaidAt), 'MMM d, yyyy')
                    : null;
                  const srvWaUrl = buildPaymentReminderWhatsAppUrl(client, 'recurring', srv, {
                    language: reminderLang,
                    settings,
                  });

                  return (
                    <div
                      key={srv.id}
                      className="p-3.5 rounded-2xl bg-surface border border-border-subtle space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-ink">{srv.title}</span>
                            <span className="text-[11px] text-ink-muted">
                              {srv.category}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-ink tabular-nums mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>
                              {formatMoney(srv.amount, client.currency)}
                              <span className="text-ink-muted font-normal"> / {srv.billingCycle}</span>
                            </span>
                            {srvStatus.paymentStatus === 'overdue' && (
                              <span className="text-semantic-overdue-text font-bold">
                                · {srvStatus.cycleLabel} unpaid · Total {formatMoney(srvStatus.dueAmount, client.currency)}
                              </span>
                            )}
                            {srvStatus.paymentStatus === 'due_today' && (
                              <span className="text-[#D97706] font-bold">
                                · Due today ({formatMoney(srvStatus.dueAmount, client.currency)})
                              </span>
                            )}
                            {srvStatus.paymentStatus === 'paid' && (
                              <span className="text-semantic-success-text font-semibold inline-flex items-center gap-0.5">
                                · <CheckCircle2 size={11} /> Paid
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditServiceForm(srv)}
                            title="Edit recurring plan"
                            className="w-7 h-7 rounded-lg hover:bg-surface-subtle text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteService(client.id, srv.id);
                              toast.success('Recurring plan deleted');
                            }}
                            title="Delete recurring plan"
                            className="w-7 h-7 rounded-lg hover:bg-semantic-overdue/10 text-ink-muted hover:text-semantic-overdue flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Subscription Payment Status Bar */}
                      {srv.status === 'Active' && (
                        <div className="space-y-1">
                          <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                srvStatus.paymentStatus === 'overdue'
                                  ? 'bg-semantic-overdue'
                                  : srvStatus.paymentStatus === 'due_today'
                                  ? 'bg-[#F5B544]'
                                  : 'bg-[#2FB67C]'
                              }`}
                              style={{ width: '100%' }}
                            />
                          </div>
                          {lastPaidStr && (
                            <p className="text-[10px] text-ink-muted tabular-nums">
                              Last received: {lastPaidStr}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-border-subtle tabular-nums">
                        <div>
                          <span className="text-ink-muted block">Next Due Date</span>
                          <span
                            className={`font-semibold ${
                              dueInfo.status === 'overdue'
                                ? 'text-semantic-overdue-text'
                                : dueInfo.status === 'today' || dueInfo.status === 'soon'
                                ? 'text-[#D97706]'
                                : 'text-ink'
                            }`}
                          >
                            {dueInfo.text}
                          </span>
                        </div>
                        <div>
                          <span className="text-ink-muted block">Subscription Ends</span>
                          <span className="font-semibold text-ink">{endStr}</span>
                        </div>
                      </div>

                      {srv.notes && (
                        <p className="text-[11px] text-ink-muted">{srv.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {srvStatus.dueCycles > 1 ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await onCollectService(client.id, srv.id, {
                                  amount: srvStatus.dueAmount,
                                  cycles: srvStatus.dueCycles,
                                  note: `${srv.title} - ${srvStatus.cycleLabel} collected`,
                                });
                                toast.success(
                                  `Collected ${formatMoney(srvStatus.dueAmount, client.currency)} for ${srvStatus.cycleLabel}`
                                );
                              }}
                              className="flex-1 h-8 px-3 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 size={13} />
                              <span>
                                Collect All {srvStatus.dueCycles} ({formatMoney(srvStatus.dueAmount, client.currency)})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onCollectService(client.id, srv.id, {
                                  amount: srv.amount,
                                  cycles: 1,
                                });
                                toast.success(
                                  `Collected 1 cycle (${formatMoney(srv.amount, client.currency)})`
                                );
                              }}
                              className="h-8 px-2.5 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              +1 Cycle
                            </button>
                          </>
                        ) : srvStatus.dueCycles === 1 ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onCollectService(client.id, srv.id, {
                                amount: srv.amount,
                                cycles: 1,
                              });
                              toast.success(
                                `Marked Paid (${formatMoney(srv.amount, client.currency)}) & renewed`
                              );
                            }}
                            className="flex-1 h-8 px-3 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 size={13} />
                            <span>Mark Paid ({formatMoney(srv.amount, client.currency)})</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await onCollectService(client.id, srv.id, {
                                amount: srv.amount,
                                cycles: 1,
                              });
                              toast.success(
                                `Renewed early (${formatMoney(srv.amount, client.currency)})`
                              );
                            }}
                            className="flex-1 h-8 px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 size={13} className="text-semantic-success-text" />
                            <span>Paid · Renew Early</span>
                          </button>
                        )}
                        <a
                          href={srvWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                          title="Send renewal reminder on WhatsApp"
                        >
                          <FaWhatsapp size={13} className="text-[#25D366]" />
                          <span>Remind</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                No recurring hosting or maintenance charges set up yet.
              </p>
            )}
          </div>

          {/* Payment History Ledger (Every single payment is Editable & Deletable) */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-ink">
                Payment History ({client.payments.length})
              </h3>
              <span className="text-xs font-bold text-ink tabular-nums">
                Total: {formatMoney(fin.totalCollected, client.currency)}
              </span>
            </div>

            {client.payments.length > 0 ? (
              <div className="space-y-2">
                {client.payments.map(p => {
                  const isEditingThis = editingPaymentId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-surface-subtle/70 border border-border-subtle text-xs space-y-2"
                    >
                      {isEditingThis ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] text-ink-muted block mb-0.5">Amount</label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={editPayAmount}
                                onChange={e => setEditPayAmount(e.target.value)}
                                className="w-full h-8 px-2.5 rounded-lg bg-surface border border-border-strong text-xs font-bold text-ink tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-ink-muted block mb-0.5">Date</label>
                              <DatePicker
                                size="sm"
                                value={editPayDate}
                                onChange={setEditPayDate}
                                buttonClassName="bg-surface h-8"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-ink-muted block mb-0.5">Type</label>
                              <CustomSelect
                                size="sm"
                                value={editPayType}
                                onChange={val => setEditPayType(val as PaymentType)}
                                className="w-full"
                                buttonClassName="bg-surface h-8"
                                options={PAYMENT_TYPES.map(pt => ({ value: pt.value, label: pt.label }))}
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-ink-muted block mb-0.5">Method</label>
                              <CustomSelect
                                size="sm"
                                value={editPayMethod}
                                onChange={val => setEditPayMethod(val as PaymentMethod)}
                                className="w-full"
                                buttonClassName="bg-surface h-8"
                                options={PAYMENT_METHODS.map(m => ({ value: m, label: m }))}
                              />
                            </div>
                          </div>
                          <input
                            type="text"
                            value={editPayNote}
                            onChange={e => setEditPayNote(e.target.value)}
                            placeholder="Note"
                            className="w-full h-8 px-2.5 rounded-lg bg-surface border border-border-strong text-xs text-ink"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingPaymentId(null)}
                              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-ink-secondary hover:bg-surface cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditedPayment(p.id)}
                              className="h-7 px-2.5 rounded-lg bg-lime text-[#14161A] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Check size={12} />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-ink tabular-nums">
                                {formatMoney(p.amount, client.currency)}
                              </span>
                              <span className="text-ink-secondary font-medium">
                                {getPaymentTypeLabel(p.type)}
                              </span>
                            </div>
                            <div className="text-[11px] text-ink-muted flex items-center gap-1.5 flex-wrap tabular-nums">
                              <span>
                                {p.date ? format(new Date(p.date), 'MMM d, yyyy') : '—'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{p.method}</span>
                            </div>
                            {p.note && (
                              <p className="text-[11px] text-ink-secondary pt-0.5">{p.note}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditPayment(p)}
                              title="Edit payment"
                              aria-label="Edit payment"
                              className="w-7 h-7 rounded-lg hover:bg-surface text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeletePayment(client.id, p.id);
                                toast.success('Payment deleted');
                              }}
                              title="Delete payment"
                              aria-label="Delete payment"
                              className="w-7 h-7 rounded-lg hover:bg-semantic-overdue/10 text-ink-muted hover:text-semantic-overdue flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">No payments logged yet.</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border-subtle bg-surface flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onEditClient(client)}
            className="h-9 px-3.5 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 size={13} />
            <span>Edit Client</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-xl bg-surface-subtle hover:bg-border-subtle border border-border-subtle text-ink text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={async () => {
                await onDeleteClient(client.id);
                onClose();
              }}
              title="Delete client"
              aria-label="Delete client"
              className="w-9 h-9 rounded-xl hover:bg-semantic-overdue/10 text-semantic-overdue flex items-center justify-center cursor-pointer"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
