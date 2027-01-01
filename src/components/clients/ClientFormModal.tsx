/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Save,
  User,
  Phone,
  Mail,
  Building,
  Code2,
  CreditCard,
  Repeat,
  Calendar,
  UserPlus,
} from 'lucide-react';
import {
  Client,
  Lead,
  DeliveryStatus,
  PaymentMethod,
  RecurringCategory,
  BillingCycle,
  ClientPayment,
  RecurringService,
} from '../../types';
import { formatMoney } from '../../utils/clients';
import { toast } from 'sonner';

interface ClientFormModalProps {
  isOpen: boolean;
  editingClient: Client | null;
  prefillLead?: Lead | null;
  prefillWonValue?: number;
  leads: Lead[];
  defaultCurrency?: string;
  onClose: () => void;
  onCreateClient: (data: Partial<Client>) => Promise<Client>;
  onUpdateClient: (id: string, updates: Partial<Client>) => Promise<void>;
}

const SOFTWARE_PRESETS = [
  'POS & Inventory System',
  'Custom Web App',
  'E-Commerce Store',
  'Mobile App',
  'Clinic / School ERP',
  'CRM / Dashboard',
  'Business Website',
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

const DELIVERY_STATUSES: DeliveryStatus[] = ['In Progress', 'Delivered', 'Maintenance Only'];

function toDateInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function safeToIsoDate(val?: string): string | undefined {
  if (!val) return undefined;
  const d = new Date(val);
  if (isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

function addMonthsToDateInput(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

export const ClientFormModal: React.FC<ClientFormModalProps> = ({
  isOpen,
  editingClient,
  prefillLead,
  prefillWonValue,
  leads,
  defaultCurrency = 'PKR',
  onClose,
  onCreateClient,
  onUpdateClient,
}) => {
  const isEditing = Boolean(editingClient);

  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');

  // Software details
  const [softwareName, setSoftwareName] = useState('');
  const [softwarePurpose, setSoftwarePurpose] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('In Progress');
  const [notes, setNotes] = useState('');

  // Project Credit & Down Payment
  const [currency, setCurrency] = useState(defaultCurrency || 'PKR');
  const [hasProjectCredit, setHasProjectCredit] = useState(true);
  const [totalProjectAmount, setTotalProjectAmount] = useState('');
  const [initialDownPayment, setInitialDownPayment] = useState('');
  const [downPaymentMethod, setDownPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [creditDueDate, setCreditDueDate] = useState('');

  // Initial Recurring Hosting / Maintenance (on create)
  const [enableRecurring, setEnableRecurring] = useState(false);
  const [recCategory, setRecCategory] = useState<RecurringCategory>('Hosting + Maintenance');
  const [recTitle, setRecTitle] = useState('Monthly Hosting & Maintenance');
  const [recAmount, setRecAmount] = useState('');
  const [recCycle, setRecCycle] = useState<BillingCycle>('Monthly');
  const [recDueDate, setRecDueDate] = useState(() => addMonthsToDateInput(1));
  const [recEndDate, setRecEndDate] = useState(() => addMonthsToDateInput(1));

  const [isSubmitting, setIsSubmitting] = useState(false);

  const applyLeadFields = (lead: Lead, overrideValue?: number) => {
    setSelectedLeadId(lead.id);
    setFullName(lead.fullName || '');
    setPhoneNumber(lead.whatsappNumber || '');
    setEmail(lead.email || '');
    setCompany(lead.company || '');
    setSoftwareName(lead.interestedIn || (lead.purpose !== 'Other' ? lead.purpose : ''));
    setSoftwarePurpose(lead.purpose || '');
    setNotes(lead.summary || '');
    setCurrency('PKR');
    const val = overrideValue ?? lead.wonValue ?? lead.estimatedValue;
    if (val && val > 0) {
      setHasProjectCredit(true);
      setTotalProjectAmount(String(val));
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    if (editingClient) {
      setSelectedLeadId(editingClient.leadId || '');
      setFullName(editingClient.fullName || '');
      setPhoneNumber(editingClient.phoneNumber || '');
      setEmail(editingClient.email || '');
      setCompany(editingClient.company || '');
      setSoftwareName(editingClient.softwareName || '');
      setSoftwarePurpose(editingClient.softwarePurpose || '');
      setDeliveryStatus(editingClient.deliveryStatus || 'In Progress');
      setNotes(editingClient.notes || '');
      setCurrency('PKR');
      setHasProjectCredit(Boolean(editingClient.hasProjectCredit));
      setTotalProjectAmount(
        editingClient.totalProjectAmount ? String(editingClient.totalProjectAmount) : ''
      );
      setCreditDueDate(toDateInputValue(editingClient.creditDueDate));
      setInitialDownPayment('');
      setEnableRecurring(false);
    } else if (prefillLead) {
      applyLeadFields(prefillLead, prefillWonValue);
      setDeliveryStatus('In Progress');
      setInitialDownPayment('');
      setCreditDueDate(addMonthsToDateInput(1));
      setEnableRecurring(false);
      setRecAmount('');
      setRecDueDate(addMonthsToDateInput(1));
      setRecEndDate(addMonthsToDateInput(1));
    } else {
      setSelectedLeadId('');
      setFullName('');
      setPhoneNumber('');
      setEmail('');
      setCompany('');
      setSoftwareName('');
      setSoftwarePurpose('');
      setDeliveryStatus('In Progress');
      setNotes('');
      setCurrency('PKR');
      setHasProjectCredit(true);
      setTotalProjectAmount('');
      setInitialDownPayment('');
      setDownPaymentMethod('Bank Transfer');
      setCreditDueDate(addMonthsToDateInput(1));
      setEnableRecurring(false);
      setRecCategory('Hosting + Maintenance');
      setRecTitle('Monthly Hosting & Maintenance');
      setRecAmount('');
      setRecCycle('Monthly');
      setRecDueDate(addMonthsToDateInput(1));
      setRecEndDate(addMonthsToDateInput(1));
    }
  }, [isOpen, editingClient, prefillLead, prefillWonValue, defaultCurrency]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalNum = parseFloat(totalProjectAmount) || 0;
  const downNum = parseFloat(initialDownPayment) || 0;
  const remainingPreview = Math.max(0, totalNum - downNum);
  const downPctPreview = totalNum > 0 ? Math.min(100, Math.round((downNum / totalNum) * 100)) : 0;

  const applyDownPercent = (pct: number) => {
    if (totalNum <= 0) {
      toast.error('Enter the total software price first');
      return;
    }
    setInitialDownPayment(String(Math.round((totalNum * pct) / 100)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!fullName.trim()) {
      toast.error('Client name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();

      if (isEditing && editingClient) {
        const updates: Partial<Client> = {
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          email: email.trim() || undefined,
          company: company.trim() || undefined,
          softwareName: softwareName.trim(),
          softwarePurpose: softwarePurpose.trim(),
          deliveryStatus,
          deliveredAt:
            deliveryStatus === 'Delivered' && !editingClient.deliveredAt
              ? now
              : editingClient.deliveredAt,
          notes: notes.trim(),
          currency,
          hasProjectCredit,
          totalProjectAmount: hasProjectCredit ? totalNum : 0,
          creditDueDate: hasProjectCredit ? safeToIsoDate(creditDueDate) : undefined,
        };
        await onUpdateClient(editingClient.id, updates);
        toast.success('Client updated');
        onClose();
        return;
      }

      // Build initial payments (down payment if provided)
      const initialPayments: ClientPayment[] = [];
      if (hasProjectCredit && downNum > 0) {
        initialPayments.push({
          id: `pay-${Date.now()}-init`,
          amount: downNum,
          date: now,
          type: totalNum > 0 && downNum >= totalNum ? 'full_settlement' : 'down_payment',
          method: downPaymentMethod,
          note:
            totalNum > 0 && downNum >= totalNum
              ? 'Full project payment received'
              : `Initial down payment - ${downPctPreview}%`,
        });
      }

      // Build initial recurring service if toggled on
      const initialServices: RecurringService[] = [];
      const recAmountNum = parseFloat(recAmount) || 0;
      if (enableRecurring && recAmountNum > 0) {
        const dueIso =
          safeToIsoDate(recDueDate) || new Date(addMonthsToDateInput(1)).toISOString();
        const endIso = safeToIsoDate(recEndDate) || dueIso;
        initialServices.push({
          id: `srv-${Date.now()}-init`,
          title: recTitle.trim() || `${recCycle} ${recCategory}`,
          category: recCategory,
          amount: recAmountNum,
          billingCycle: recCycle,
          startDate: now,
          nextDueDate: dueIso,
          subscriptionEndDate: endIso,
          status: 'Active',
        });
      }

      const payload: Partial<Client> = {
        leadId: selectedLeadId || undefined,
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim() || undefined,
        company: company.trim() || undefined,
        softwareName: softwareName.trim() || 'Custom Software',
        softwarePurpose: softwarePurpose.trim(),
        deliveryStatus,
        deliveredAt: deliveryStatus === 'Delivered' ? now : undefined,
        notes: notes.trim(),
        currency,
        hasProjectCredit,
        totalProjectAmount: hasProjectCredit ? totalNum : 0,
        creditDueDate: hasProjectCredit ? safeToIsoDate(creditDueDate) : undefined,
        payments: initialPayments,
        recurringServices: initialServices,
        extraWork: [],
      };

      await onCreateClient(payload);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save client');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        className="relative w-full max-w-2xl bg-surface border border-border-subtle rounded-2xl shadow-2xl text-ink my-auto overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-surface-subtle/40">
          <div>
            <h2 className="text-base font-bold text-ink">
              {isEditing
                ? 'Edit Software Client'
                : prefillLead
                ? 'Convert Lead to Software Client'
                : 'Add Software Client'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Track project credit, down payments, and monthly hosting or maintenance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface-subtle flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form id="client-form-modal" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Optional: Import from existing Lead (when creating new) */}
          {!isEditing && leads.length > 0 && (
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-ink">
                <UserPlus size={15} className="text-ink-secondary shrink-0" />
                <span className="font-semibold">Import from existing lead?</span>
              </div>
              <select
                value={selectedLeadId}
                onChange={e => {
                  const id = e.target.value;
                  setSelectedLeadId(id);
                  const found = leads.find(l => l.id === id);
                  if (found) applyLeadFields(found);
                }}
                className="h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink sm:w-64"
              >
                <option value="">— Independent / Old Client —</option>
                {leads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.fullName || l.whatsappNumber} ({l.stage})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Section 1: Client Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <User size={13} />
              <span>Client Contact</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Client Name *</label>
                <input
                  type="text"
                  required
                  dir="auto"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Bilal Ahmed"
                  className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Phone / WhatsApp Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={e => setPhoneNumber(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink font-mono placeholder:text-ink-disabled"
                  />
                  <Phone size={13} className="absolute left-3 top-3.5 text-ink-muted" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Company / Business (Optional)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    dir="auto"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                    placeholder="e.g. Al-Noor Traders"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                  />
                  <Building size={13} className="absolute left-3 top-3.5 text-ink-muted" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Email (Optional)</label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="client@company.com"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                  />
                  <Mail size={13} className="absolute left-3 top-3.5 text-ink-muted" />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Software Details & Delivery Status */}
          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <Code2 size={13} />
              <span>Software &amp; Delivery Details</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Software Purchased</label>
                <input
                  type="text"
                  dir="auto"
                  list="software-presets-list"
                  value={softwareName}
                  onChange={e => setSoftwareName(e.target.value)}
                  placeholder="e.g. POS & Inventory System"
                  className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                />
                <datalist id="software-presets-list">
                  {SOFTWARE_PRESETS.map(p => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Delivery Status</label>
                <select
                  value={deliveryStatus}
                  onChange={e => {
                    const next = e.target.value as DeliveryStatus;
                    setDeliveryStatus(next);
                    if (next === 'Maintenance Only' && !isEditing) {
                      setHasProjectCredit(false);
                      setEnableRecurring(true);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink font-semibold"
                >
                  {DELIVERY_STATUSES.map(st => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                What they took it for (Use case / Scope)
              </label>
              <input
                type="text"
                dir="auto"
                value={softwarePurpose}
                onChange={e => setSoftwarePurpose(e.target.value)}
                placeholder="e.g. Managing 2 retail pharmacy branches, stock & billing"
                className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Notes (Agreements, hosting server, custom deliverables)
              </label>
              <textarea
                rows={2}
                dir="auto"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Agreed 40% advance, remaining on delivery; monthly VPS hosting starts after handover..."
                className="w-full p-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled leading-relaxed"
              />
            </div>
          </div>

          {/* Section 3: Project Price & Credit Recovery */}
          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
                <CreditCard size={13} />
                <span>Project Price &amp; Credit / Partial Payments</span>
              </h3>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasProjectCredit}
                  onChange={e => setHasProjectCredit(e.target.checked)}
                  className="rounded accent-[#14161A]"
                />
                <span>Track project price</span>
              </label>
            </div>

            {hasProjectCredit && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Total Software Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={totalProjectAmount}
                    onChange={e => setTotalProjectAmount(e.target.value)}
                    placeholder="150000"
                    className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs font-bold text-ink tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Balance Due Date
                  </label>
                  <input
                    type="date"
                    value={creditDueDate}
                    onChange={e => setCreditDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink tabular-nums"
                  />
                </div>
              </div>
            )}

            {/* Down payment entry (when creating a new client) */}
            {!isEditing && hasProjectCredit && (
              <div className="p-3.5 rounded-xl bg-surface-subtle/70 border border-border-subtle space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    Down Payment Received (Optional)
                  </span>
                  <div className="flex items-center gap-1">
                    {[25, 40, 50, 100].map(pct => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyDownPercent(pct)}
                        className="h-6 px-2 rounded-md bg-surface border border-border-subtle hover:border-ink/40 text-[11px] font-semibold text-ink tabular-nums cursor-pointer transition-colors"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-ink-muted mb-1">
                      Amount Paid
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={initialDownPayment}
                      onChange={e => setInitialDownPayment(e.target.value)}
                      placeholder="0"
                      className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-ink-muted mb-1">Payment Method</label>
                    <select
                      value={downPaymentMethod}
                      onChange={e => setDownPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full h-9 px-2.5 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                    >
                      {PAYMENT_METHODS.map(m => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {totalNum > 0 && (
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-border-subtle tabular-nums">
                    <span className="text-ink-secondary">
                      Paid: <strong className="text-ink">{formatMoney(downNum, currency)}</strong> ({downPctPreview}%)
                    </span>
                    <span className="text-ink-secondary">
                      Remaining Credit:{' '}
                      <strong className={remainingPreview > 0 ? 'text-semantic-overdue-text' : 'text-semantic-success-text'}>
                        {formatMoney(remainingPreview, currency)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 4: Recurring Hosting / Maintenance Subscription (on Create) */}
          {!isEditing && (
            <div className="space-y-3 pt-4 border-t border-border-subtle">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
                  <Repeat size={13} />
                  <span>Recurring Monthly Hosting / Maintenance</span>
                </h3>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableRecurring}
                    onChange={e => setEnableRecurring(e.target.checked)}
                    className="rounded accent-[#14161A]"
                  />
                  <span>Add subscription now</span>
                </label>
              </div>

              {enableRecurring && (
                <div className="p-3.5 rounded-xl bg-surface-subtle/70 border border-border-subtle space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">Category</label>
                      <select
                        value={recCategory}
                        onChange={e => {
                          const cat = e.target.value as RecurringCategory;
                          setRecCategory(cat);
                          setRecTitle(`${recCycle} ${cat}`);
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                      >
                        {RECURRING_CATEGORIES.map(c => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">Plan Title</label>
                      <input
                        type="text"
                        value={recTitle}
                        onChange={e => setRecTitle(e.target.value)}
                        placeholder="Monthly Cloud Hosting & Support"
                        className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Fee
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={recAmount}
                        onChange={e => setRecAmount(e.target.value)}
                        placeholder="5000"
                        className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">Cycle</label>
                      <select
                        value={recCycle}
                        onChange={e => setRecCycle(e.target.value as BillingCycle)}
                        className="w-full h-9 px-2.5 rounded-xl bg-surface border border-border-subtle text-xs text-ink"
                      >
                        {BILLING_CYCLES.map(c => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1 flex items-center gap-1">
                        <Calendar size={11} />
                        <span>Next Due Date</span>
                      </label>
                      <input
                        type="date"
                        value={recDueDate}
                        onChange={e => {
                          setRecDueDate(e.target.value);
                          if (!recEndDate) setRecEndDate(e.target.value);
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-surface border border-border-subtle text-xs text-ink tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Subscription Ends
                      </label>
                      <input
                        type="date"
                        value={recEndDate}
                        onChange={e => setRecEndDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-xl bg-surface border border-border-subtle text-xs text-ink tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="p-4 border-t border-border-subtle bg-surface-subtle/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-xl text-xs font-semibold text-ink-secondary hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="client-form-modal"
            disabled={isSubmitting}
            className="px-5 h-10 rounded-xl bg-lime hover:bg-lime-hover disabled:opacity-50 text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Save size={14} className="text-[#14161A]" />
            <span className="text-[#14161A]">
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Client'}
            </span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
