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
import { CustomSelect } from '../common/Select';
import { DatePicker } from '../common/DatePicker';
import { toast } from 'sonner';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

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
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function safeToIsoDate(val?: string): string | undefined {
  if (!val) return undefined;
  const parts = val.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0).toISOString();
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

function addMonthsToDateInput(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return toDateInputValue(d.toISOString());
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

  // Pricing & Payments
  const [currency, setCurrency] = useState(defaultCurrency || 'PKR');
  const [hasProjectCredit, setHasProjectCredit] = useState(true);
  const [totalProjectAmount, setTotalProjectAmount] = useState('');
  const [initialDownPayment, setInitialDownPayment] = useState('');
  const [downPaymentDate, setDownPaymentDate] = useState(() => toDateInputValue(new Date().toISOString()));
  const [downPaymentMethod, setDownPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [creditDueDate, setCreditDueDate] = useState('');

  // Recurring Plan (on create)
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

    const todayStr = toDateInputValue(new Date().toISOString());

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
      setDownPaymentDate(todayStr);
      setEnableRecurring(false);
    } else if (prefillLead) {
      applyLeadFields(prefillLead, prefillWonValue);
      setDeliveryStatus('In Progress');
      setInitialDownPayment('');
      setDownPaymentDate(todayStr);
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
      setDownPaymentDate(todayStr);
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

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const totalNum = parseFloat(totalProjectAmount) || 0;
  const downNum = parseFloat(initialDownPayment) || 0;
  const remainingPreview = Math.max(0, totalNum - downNum);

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

      // Build initial payment if amount paid > 0
      const initialPayments: ClientPayment[] = [];
      if (hasProjectCredit && downNum > 0) {
        initialPayments.push({
          id: `pay-${Date.now()}-init`,
          amount: downNum,
          date: safeToIsoDate(downPaymentDate) || now,
          type: totalNum > 0 && downNum >= totalNum ? 'full_settlement' : 'down_payment',
          method: downPaymentMethod,
          note:
            totalNum > 0 && downNum >= totalNum
              ? 'Full payment received'
              : 'Initial payment',
        });
      }

      // Build initial recurring plan if enabled
      const initialServices: RecurringService[] = [];
      const recAmountNum = parseFloat(recAmount) || 0;
      if (enableRecurring && recAmountNum > 0) {
        const dueIso =
          safeToIsoDate(recDueDate) || safeToIsoDate(addMonthsToDateInput(1)) || now;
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
    <div
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={e => e.stopPropagation()}
        className="relative w-full sm:max-w-2xl bg-surface border-t sm:border border-border-subtle rounded-t-3xl sm:rounded-2xl shadow-2xl text-ink overflow-hidden flex flex-col max-h-full sm:max-h-[90dvh]"
      >
        {/* Mobile Sheet Handle */}
        <div className="shrink-0 sm:hidden flex justify-center pt-2.5 pb-1 bg-surface">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        {/* Clean Header (No Subtitle Clutter) */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-border-subtle flex items-center justify-between bg-surface">
          <h2 className="text-sm sm:text-base font-bold text-ink">
            {isEditing
              ? 'Edit Client'
              : prefillLead
              ? 'Convert Lead to Client'
              : 'Add Client'}
          </h2>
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
        <form id="client-form-modal" onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto ios-scroll-area p-4 sm:p-6 space-y-5">
          {/* Import from existing lead */}
          {!isEditing && leads.length > 0 && (
            <div className="p-3 rounded-xl bg-surface-subtle border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-ink">
                <UserPlus size={14} className="text-ink-secondary shrink-0" />
                <span className="font-semibold">Import from lead</span>
              </div>
              <CustomSelect
                size="sm"
                value={selectedLeadId}
                onChange={id => {
                  setSelectedLeadId(id);
                  const found = leads.find(l => l.id === id);
                  if (found) applyLeadFields(found);
                }}
                className="w-full sm:w-64"
                buttonClassName="bg-surface"
                options={[
                  { value: '', label: 'Independent / Old Client' },
                  ...leads.map(l => ({
                    value: l.id,
                    label: `${l.fullName || l.whatsappNumber} · ${l.stage}`,
                  })),
                ]}
              />
            </div>
          )}

          {/* Section 1: Contact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <User size={13} />
              <span>Contact</span>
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
                  placeholder="Bilal Ahmed"
                  className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Phone Number</label>
                <div className="relative">
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={e => setPhoneNumber(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink font-mono placeholder:text-ink-disabled"
                  />
                  <Phone size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Business</label>
                <div className="relative">
                  <input
                    type="text"
                    dir="auto"
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                    placeholder="Al-Noor Traders"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                  />
                  <Building size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Email</label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="client@company.com"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                  />
                  <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Software & Delivery */}
          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <Code2 size={13} />
              <span>Software &amp; Delivery</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Software</label>
                <input
                  type="text"
                  dir="auto"
                  list="software-presets-list"
                  value={softwareName}
                  onChange={e => setSoftwareName(e.target.value)}
                  placeholder="POS System"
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
                <CustomSelect
                  value={deliveryStatus}
                  onChange={next => {
                    setDeliveryStatus(next);
                    if (next === 'Maintenance Only' && !isEditing) {
                      setHasProjectCredit(false);
                      setEnableRecurring(true);
                    }
                  }}
                  className="w-full"
                  options={DELIVERY_STATUSES.map(st => ({ value: st, label: st }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Use Case</label>
              <input
                type="text"
                dir="auto"
                value={softwarePurpose}
                onChange={e => setSoftwarePurpose(e.target.value)}
                placeholder="Retail stock & billing"
                className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Notes</label>
              <textarea
                rows={2}
                dir="auto"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Agreements, hosting, or server details..."
                className="w-full p-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled leading-relaxed"
              />
            </div>
          </div>

          {/* Section 3: Pricing & Payments */}
          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
                <CreditCard size={13} />
                <span>Pricing &amp; Payments</span>
              </h3>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasProjectCredit}
                  onChange={e => setHasProjectCredit(e.target.checked)}
                  className="rounded accent-[#14161A]"
                />
                <span>Track price</span>
              </label>
            </div>

            {hasProjectCredit && (
              <div className="space-y-3">
                {/* Row 1: Large screen -> Total Price + Amount Paid + Balance Due Date on ONE row.
                    Small screen -> Total Price + Amount Paid on ONE row, Balance Due Date full-width below. */}
                <div className={isEditing ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-2 sm:grid-cols-3 gap-3'}>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Total Price
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={totalProjectAmount}
                      onChange={e => setTotalProjectAmount(e.target.value)}
                      placeholder="150000"
                      className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs font-bold text-ink tabular-nums placeholder:text-ink-disabled"
                    />
                  </div>

                  {!isEditing && (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Amount Paid
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={initialDownPayment}
                        onChange={e => setInitialDownPayment(e.target.value)}
                        placeholder="0"
                        className="w-full h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs font-bold text-ink tabular-nums placeholder:text-ink-disabled"
                      />
                    </div>
                  )}

                  <div className={isEditing ? '' : 'col-span-2 sm:col-span-1'}>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Balance Due Date
                    </label>
                    <DatePicker
                      value={creditDueDate}
                      onChange={setCreditDueDate}
                      placeholder="Select due date"
                      allowClear
                    />
                  </div>
                </div>

                {/* Row 2: Payment Date & Payment Method side-by-side on one row */}
                {!isEditing && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Payment Date
                      </label>
                      <DatePicker
                        value={downPaymentDate}
                        onChange={setDownPaymentDate}
                        placeholder="Payment date"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Payment Method
                      </label>
                      <CustomSelect
                        value={downPaymentMethod}
                        onChange={setDownPaymentMethod}
                        className="w-full"
                        options={PAYMENT_METHODS.map(m => ({ value: m, label: m }))}
                      />
                    </div>
                  </div>
                )}

                {!isEditing && totalNum > 0 && (
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-border-subtle tabular-nums">
                    <span className="text-ink-secondary">
                      Paid: <strong className="text-ink">{formatMoney(downNum, currency)}</strong>
                    </span>
                    <span className="text-ink-secondary">
                      Remaining:{' '}
                      <strong
                        className={
                          remainingPreview > 0
                            ? 'text-semantic-overdue-text'
                            : 'text-semantic-success-text'
                        }
                      >
                        {formatMoney(remainingPreview, currency)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 4: Recurring Plan (on Create) */}
          {!isEditing && (
            <div className="space-y-3 pt-4 border-t border-border-subtle">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
                  <Repeat size={13} />
                  <span>Recurring Plan</span>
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
                      <label className="block text-xs font-semibold text-ink mb-1">Category</label>
                      <CustomSelect
                        size="sm"
                        value={recCategory}
                        onChange={cat => {
                          setRecCategory(cat);
                          setRecTitle(`${recCycle} ${cat}`);
                        }}
                        className="w-full"
                        buttonClassName="bg-surface"
                        options={RECURRING_CATEGORIES.map(c => ({ value: c, label: c }))}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Plan Title</label>
                      <input
                        type="text"
                        value={recTitle}
                        onChange={e => setRecTitle(e.target.value)}
                        placeholder="Monthly Hosting"
                        className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Fee</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={recAmount}
                        onChange={e => setRecAmount(e.target.value)}
                        placeholder="5000"
                        className="w-full h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs font-bold text-ink tabular-nums placeholder:text-ink-disabled"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Cycle</label>
                      <CustomSelect
                        size="sm"
                        value={recCycle}
                        onChange={setRecCycle}
                        className="w-full"
                        buttonClassName="bg-surface"
                        options={BILLING_CYCLES.map(c => ({ value: c, label: c }))}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Next Due</label>
                      <DatePicker
                        size="sm"
                        value={recDueDate}
                        onChange={val => {
                          setRecDueDate(val);
                          if (!recEndDate) setRecEndDate(val);
                        }}
                        buttonClassName="bg-surface"
                        placeholder="Due date"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Ends</label>
                      <DatePicker
                        size="sm"
                        value={recEndDate}
                        onChange={setRecEndDate}
                        buttonClassName="bg-surface"
                        placeholder="End date"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-border-subtle bg-surface flex items-center justify-end gap-2.5">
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
            className="flex-1 sm:flex-none px-5 h-10 rounded-xl bg-lime hover:bg-lime-hover disabled:opacity-50 text-[#14161A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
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
