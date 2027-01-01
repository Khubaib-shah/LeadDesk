/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Client,
  RecurringService,
  PaymentType,
  BillingCycle,
  AppSettings,
  ReminderLanguage,
} from '../types';
import { addMonths, differenceInCalendarDays, format } from 'date-fns';
import { buildWhatsAppUrl } from './leads';

export const DEFAULT_REMINDER_TEMPLATE_ENGLISH =
  'Hi {{name}}, hope {{software}} is running smoothly! Quick reminder regarding {{service}}. Pending amount: {{amount}}, due date: {{due_date}}. Please let me know once transferred so I can update your record. Thanks, {{my_name}}';

export const DEFAULT_REMINDER_TEMPLATE_ROMAN_URDU =
  'Salam {{name}}, umeed hai {{software}} bilkul theek chal raha hoga. {{service}} ke baare mein chhota sa reminder tha. Pending amount: {{amount}}, due date: {{due_date}}. Jab payment transfer ho jaye toh please bata dijiye ga taake main record update kar doon. Shukriya, {{my_name}}';

export const REMINDER_TEMPLATE_VARIABLES: Array<{ token: string; label: string }> = [
  { token: '{{name}}', label: 'Client Name' },
  { token: '{{software}}', label: 'Software' },
  { token: '{{amount}}', label: 'Pending Amount' },
  { token: '{{total}}', label: 'Total Amount' },
  { token: '{{due_date}}', label: 'Due Date' },
  { token: '{{service}}', label: 'Service / Reason' },
  { token: '{{work_summary}}', label: 'Extra Work List' },
  { token: '{{my_name}}', label: 'Your Name' },
];

export function formatMoney(amount: number, _currency?: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function isProjectPayment(type: PaymentType): boolean {
  return type === 'down_payment' || type === 'partial_payment' || type === 'full_settlement';
}

export function getPaymentTypeLabel(type: PaymentType): string {
  switch (type) {
    case 'down_payment':
      return 'Down Payment';
    case 'partial_payment':
      return 'Partial Credit';
    case 'full_settlement':
      return 'Full Settlement';
    case 'recurring_hosting':
      return 'Hosting Renewal';
    case 'recurring_maintenance':
      return 'Maintenance Fee';
    case 'recurring_other':
      return 'Subscription';
    case 'maintenance_work':
      return 'Maintenance / Repair Work';
  }
}

export function getCycleMonths(cycle: BillingCycle): number {
  if (cycle === 'Quarterly') return 3;
  if (cycle === 'Yearly') return 12;
  return 1;
}

export function formatCycleUnit(cycle: BillingCycle, count: number): string {
  if (cycle === 'Quarterly') return count === 1 ? 'quarter' : 'quarters';
  if (cycle === 'Yearly') return count === 1 ? 'year' : 'years';
  return count === 1 ? 'month' : 'months';
}

export function formatCycleUnitShort(cycle: BillingCycle, count: number): string {
  if (cycle === 'Quarterly') return `${count} qtr`;
  if (cycle === 'Yearly') return `${count} yr`;
  return `${count} mo`;
}

export interface RecurringServiceStatus {
  paymentStatus: 'paid' | 'due_today' | 'overdue' | 'inactive';
  dueCycles: number; // 0 when paid/upcoming, 1+ when due today or overdue (accumulates every missed cycle)
  dueAmount: number; // service.amount * dueCycles
  daysUntilDue: number | null;
  cycleLabel: string; // e.g. "2 months"
  shortCycleLabel: string; // e.g. "2 mo"
}

/**
 * Evaluates a recurring subscription's live payment status and automatically accumulates
 * missed billing cycles (e.g. if 2 monthly payments passed unpaid, dueCycles = 2 and dueAmount = amount * 2).
 */
export function getRecurringServiceStatus(
  service: RecurringService,
  now: Date = new Date()
): RecurringServiceStatus {
  if (service.status !== 'Active') {
    return {
      paymentStatus: 'inactive',
      dueCycles: 0,
      dueAmount: 0,
      daysUntilDue: null,
      cycleLabel: '',
      shortCycleLabel: '',
    };
  }

  const dueStr = service.nextDueDate || service.subscriptionEndDate;
  if (!dueStr) {
    return {
      paymentStatus: 'paid',
      dueCycles: 0,
      dueAmount: 0,
      daysUntilDue: null,
      cycleLabel: '',
      shortCycleLabel: '',
    };
  }

  const dueDate = new Date(dueStr);
  if (isNaN(dueDate.getTime())) {
    return {
      paymentStatus: 'paid',
      dueCycles: 0,
      dueAmount: 0,
      daysUntilDue: null,
      cycleLabel: '',
      shortCycleLabel: '',
    };
  }

  const daysUntilDue = differenceInCalendarDays(dueDate, now);
  const unitAmount = Number(service.amount) || 0;

  // Next due date is in the future -> current subscription period is already paid/active
  if (daysUntilDue > 0) {
    return {
      paymentStatus: 'paid',
      dueCycles: 0,
      dueAmount: 0,
      daysUntilDue,
      cycleLabel: '',
      shortCycleLabel: '',
    };
  }

  // Due today -> 1 cycle due now
  if (daysUntilDue === 0) {
    return {
      paymentStatus: 'due_today',
      dueCycles: 1,
      dueAmount: unitAmount,
      daysUntilDue: 0,
      cycleLabel: `1 ${formatCycleUnit(service.billingCycle, 1)}`,
      shortCycleLabel: formatCycleUnitShort(service.billingCycle, 1),
    };
  }

  // Overdue -> count every billing cycle whose due date is on or before today (capped at 60 cycles)
  const stepMonths = getCycleMonths(service.billingCycle);
  let cycles = 0;
  let cursor = dueDate;
  while (cycles < 60 && differenceInCalendarDays(cursor, now) <= 0) {
    cycles += 1;
    cursor = addMonths(dueDate, cycles * stepMonths);
  }
  const safeCycles = Math.max(1, cycles);

  return {
    paymentStatus: 'overdue',
    dueCycles: safeCycles,
    dueAmount: unitAmount * safeCycles,
    daysUntilDue,
    cycleLabel: `${safeCycles} ${formatCycleUnit(service.billingCycle, safeCycles)}`,
    shortCycleLabel: formatCycleUnitShort(service.billingCycle, safeCycles),
  };
}

export interface ClientFinancials {
  projectPaid: number;
  projectRemaining: number;
  projectPaidPercent: number;
  recurringCollected: number;
  recurringDueTotal: number;
  recurringDueCycles: number;
  hasRecurringDue: boolean;
  subscriptionStatus: 'none' | 'paid' | 'due_today' | 'overdue';
  workCollected: number;
  unpaidWorkTotal: number;
  unpaidWorkCount: number;
  paidWorkTotal: number;
  totalPending: number;
  hasUnpaidWork: boolean;
  totalCollected: number;
  monthlyRecurringTotal: number;
  activeServicesCount: number;
  earliestDueDate: string | null;
  earliestDueLabel: string | null;
  daysUntilDue: number | null;
  urgency: 'overdue' | 'due_soon' | 'upcoming' | 'settled';
  hasPendingCredit: boolean;
}

export function toMonthlyEquivalent(amount: number, cycle: BillingCycle): number {
  if (cycle === 'Quarterly') return amount / 3;
  if (cycle === 'Yearly') return amount / 12;
  return amount;
}

export function getClientFinancials(client: Client): ClientFinancials {
  const payments = Array.isArray(client.payments) ? client.payments : [];
  const services = Array.isArray(client.recurringServices) ? client.recurringServices : [];
  const extraWork = Array.isArray(client.extraWork) ? client.extraWork : [];

  const projectPaid = payments
    .filter(p => isProjectPayment(p.type))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const workCollected = payments
    .filter(p => p.type === 'maintenance_work')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const recurringCollected = payments
    .filter(p => !isProjectPayment(p.type) && p.type !== 'maintenance_work')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const totalProject = client.hasProjectCredit ? Number(client.totalProjectAmount || 0) : 0;
  const projectRemaining = Math.max(0, totalProject - projectPaid);
  const projectPaidPercent =
    totalProject > 0 ? Math.min(100, Math.round((projectPaid / totalProject) * 100)) : 0;
  const hasPendingCredit = client.hasProjectCredit && projectRemaining > 0;

  const unpaidWorkItems = extraWork.filter(w => w.status !== 'Paid');
  const paidWorkItems = extraWork.filter(w => w.status === 'Paid');
  const unpaidWorkTotal = unpaidWorkItems.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const paidWorkTotal = paidWorkItems.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const unpaidWorkCount = unpaidWorkItems.length;
  const hasUnpaidWork = unpaidWorkTotal > 0;

  const activeServices = services.filter(s => s.status === 'Active');
  const monthlyRecurringTotal = activeServices.reduce(
    (sum, s) => sum + toMonthlyEquivalent(Number(s.amount) || 0, s.billingCycle),
    0
  );

  // Accumulate overdue / due-today recurring subscription cycles automatically
  let recurringDueTotal = 0;
  let recurringDueCycles = 0;
  let anyOverdueSrv = false;
  let anyDueTodaySrv = false;
  const now = new Date();

  for (const s of activeServices) {
    const st = getRecurringServiceStatus(s, now);
    if (st.dueCycles > 0) {
      recurringDueTotal += st.dueAmount;
      recurringDueCycles += st.dueCycles;
    }
    if (st.paymentStatus === 'overdue') anyOverdueSrv = true;
    if (st.paymentStatus === 'due_today') anyDueTodaySrv = true;
  }

  const hasRecurringDue = recurringDueTotal > 0;
  const subscriptionStatus: ClientFinancials['subscriptionStatus'] =
    activeServices.length === 0
      ? 'none'
      : anyOverdueSrv
      ? 'overdue'
      : anyDueTodaySrv
      ? 'due_today'
      : 'paid';

  // Total pending includes project remaining credit + unpaid work + accumulated overdue subscriptions
  const totalPending = projectRemaining + unpaidWorkTotal + recurringDueTotal;

  // Determine earliest upcoming/overdue date across credit due date and active recurring services
  const dueCandidates: Array<{ date: string; label: string; time: number }> = [];

  if (hasPendingCredit && client.creditDueDate) {
    const t = new Date(client.creditDueDate).getTime();
    if (!isNaN(t)) {
      dueCandidates.push({ date: client.creditDueDate, label: 'Credit recovery', time: t });
    }
  }

  for (const s of activeServices) {
    const dStr = s.nextDueDate || s.subscriptionEndDate;
    if (dStr) {
      const t = new Date(dStr).getTime();
      if (!isNaN(t)) {
        dueCandidates.push({ date: dStr, label: s.title, time: t });
      }
    }
  }

  dueCandidates.sort((a, b) => a.time - b.time);
  const earliest = dueCandidates[0] || null;

  let daysUntilDue: number | null = null;
  let urgency: ClientFinancials['urgency'] = 'settled';

  if (earliest) {
    daysUntilDue = differenceInCalendarDays(new Date(earliest.date), now);
    if (daysUntilDue < 0) {
      urgency = 'overdue';
    } else if (daysUntilDue <= 7) {
      urgency = 'due_soon';
    } else {
      urgency = 'upcoming';
    }
  } else if (hasPendingCredit || hasUnpaidWork || hasRecurringDue) {
    urgency = 'upcoming';
  }

  return {
    projectPaid,
    projectRemaining,
    projectPaidPercent,
    recurringCollected,
    recurringDueTotal,
    recurringDueCycles,
    hasRecurringDue,
    subscriptionStatus,
    workCollected,
    unpaidWorkTotal,
    unpaidWorkCount,
    paidWorkTotal,
    totalPending,
    hasUnpaidWork,
    totalCollected: projectPaid + recurringCollected + workCollected,
    monthlyRecurringTotal,
    activeServicesCount: activeServices.length,
    earliestDueDate: earliest?.date || null,
    earliestDueLabel: earliest?.label || null,
    daysUntilDue,
    urgency,
    hasPendingCredit,
  };
}

export function formatDueCountdown(dateStr?: string | null): {
  text: string;
  status: 'overdue' | 'today' | 'soon' | 'normal';
} {
  if (!dateStr) return { text: 'No due date', status: 'normal' };
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return { text: 'Invalid date', status: 'normal' };

  const diff = differenceInCalendarDays(date, new Date());
  const shortDate = format(date, 'MMM d, yyyy');

  if (diff < 0) {
    const overdueDays = Math.abs(diff);
    return {
      text: `Overdue ${overdueDays}d · ${shortDate}`,
      status: 'overdue',
    };
  }
  if (diff === 0) {
    return { text: `Due Today · ${shortDate}`, status: 'today' };
  }
  if (diff <= 7) {
    return { text: `In ${diff}d · ${shortDate}`, status: 'soon' };
  }
  return { text: shortDate, status: 'normal' };
}

function safeFormatDate(dateStr?: string | null, fallback = 'as discussed'): string {
  if (!dateStr) return fallback;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return fallback;
  return format(d, 'MMM d, yyyy');
}

function stripRoundBrackets(text: string): string {
  return text.replace(/[()]/g, '').replace(/\s{2,}/g, ' ').trim();
}

export interface ReminderRenderOptions {
  language?: ReminderLanguage;
  settings?: Partial<AppSettings>;
  customTemplate?: string;
}

export function renderPaymentReminderMessage(
  client: Client,
  mode: 'credit' | 'recurring' | 'work' | 'auto' = 'auto',
  service?: RecurringService,
  options?: ReminderRenderOptions
): string {
  const fin = getClientFinancials(client);
  const lang: ReminderLanguage =
    options?.language || options?.settings?.defaultReminderLanguage || 'english';

  const template =
    options?.customTemplate?.trim() ||
    (lang === 'roman_urdu'
      ? options?.settings?.reminderTemplateRomanUrdu?.trim() || DEFAULT_REMINDER_TEMPLATE_ROMAN_URDU
      : options?.settings?.reminderTemplateEnglish?.trim() || DEFAULT_REMINDER_TEMPLATE_ENGLISH);

  const firstName = (client.fullName || 'there').trim().split(/\s+/)[0] || 'there';
  const software = client.softwareName?.trim() || 'your software';
  const myName = options?.settings?.userName?.trim() || 'Team';

  const unpaidWorkItems = (client.extraWork || []).filter(w => w.status !== 'Paid');
  const workSummary = unpaidWorkItems
    .map(w => `${w.title} - ${formatMoney(w.amount)}`)
    .join(', ');

  let resolvedMode = mode;
  let activeService = service;
  if (resolvedMode === 'auto') {
    if (fin.hasRecurringDue && !fin.hasPendingCredit && !fin.hasUnpaidWork) {
      resolvedMode = 'recurring';
      activeService =
        client.recurringServices.find(s => getRecurringServiceStatus(s).dueCycles > 0) ||
        client.recurringServices.find(s => s.status === 'Active') ||
        client.recurringServices[0];
    } else if (fin.hasUnpaidWork && !fin.hasPendingCredit && !fin.hasRecurringDue && !activeService) {
      resolvedMode = 'work';
    } else if (fin.hasPendingCredit) {
      resolvedMode = 'credit';
    } else if (client.recurringServices.length > 0) {
      resolvedMode = 'recurring';
      activeService =
        client.recurringServices.find(s => getRecurringServiceStatus(s).dueCycles > 0) ||
        client.recurringServices.find(s => s.status === 'Active') ||
        client.recurringServices[0];
    } else {
      resolvedMode = 'credit';
    }
  }

  if (resolvedMode === 'recurring' && !activeService && client.recurringServices.length > 0) {
    activeService =
      client.recurringServices.find(s => getRecurringServiceStatus(s).dueCycles > 0) ||
      client.recurringServices.find(s => s.status === 'Active') ||
      client.recurringServices[0];
  }

  let amountStr = formatMoney(fin.totalPending);
  let totalStr = formatMoney(client.totalProjectAmount || fin.totalPending);
  let dueDateStr = safeFormatDate(client.creditDueDate || fin.earliestDueDate);
  let serviceLabel = lang === 'roman_urdu' ? 'software balance' : 'remaining project balance';

  if (resolvedMode === 'recurring' && activeService) {
    const srvStatus = getRecurringServiceStatus(activeService);
    const owedAmount = srvStatus.dueCycles > 0 ? srvStatus.dueAmount : activeService.amount;
    amountStr = formatMoney(owedAmount);
    totalStr = formatMoney(owedAmount);
    dueDateStr = safeFormatDate(activeService.nextDueDate || activeService.subscriptionEndDate);
    serviceLabel =
      srvStatus.dueCycles > 1
        ? `${activeService.title} - ${srvStatus.cycleLabel} pending`
        : `${activeService.title} - ${activeService.billingCycle}`;
  } else if (resolvedMode === 'work' && fin.hasUnpaidWork) {
    amountStr = formatMoney(fin.unpaidWorkTotal);
    totalStr = formatMoney(fin.totalPending);
    dueDateStr = safeFormatDate(fin.earliestDueDate, 'month end');
    serviceLabel =
      lang === 'roman_urdu'
        ? 'maintenance aur repair work charges'
        : 'maintenance and repair work charges';
  } else if (fin.hasPendingCredit && (fin.hasUnpaidWork || fin.hasRecurringDue)) {
    amountStr = formatMoney(fin.totalPending);
    totalStr = formatMoney(
      client.totalProjectAmount + fin.unpaidWorkTotal + fin.recurringDueTotal
    );
    dueDateStr = safeFormatDate(client.creditDueDate || fin.earliestDueDate);
    serviceLabel =
      lang === 'roman_urdu'
        ? 'total pending balance aur subscription charges'
        : 'total pending balance and subscription charges';
  } else if (fin.hasPendingCredit) {
    amountStr = formatMoney(fin.projectRemaining);
    totalStr = formatMoney(client.totalProjectAmount);
    dueDateStr = safeFormatDate(client.creditDueDate);
    serviceLabel = lang === 'roman_urdu' ? 'project remaining balance' : 'remaining project balance';
  }

  const hasWorkToken = template.includes('{{work_summary}}');

  const rendered = template
    .replace(/\{\{name\}\}/gi, firstName)
    .replace(/\{\{software\}\}/gi, software)
    .replace(/\{\{amount\}\}/gi, amountStr)
    .replace(/\{\{total\}\}/gi, totalStr)
    .replace(/\{\{due_date\}\}/gi, dueDateStr)
    .replace(/\{\{service\}\}/gi, serviceLabel)
    .replace(/\{\{work_summary\}\}/gi, workSummary || 'Maintenance & updates')
    .replace(/\{\{my_name\}\}/gi, myName);

  // If there is unpaid maintenance/repair work and template didn't include {{work_summary}}, append cleanly
  const withWorkBreakdown =
    !hasWorkToken && workSummary && (resolvedMode === 'work' || fin.hasUnpaidWork)
      ? `${rendered}\n${lang === 'roman_urdu' ? 'Kaam ki tafseel' : 'Work details'}: ${workSummary}`
      : rendered;

  // Enforce zero round brackets in outgoing WhatsApp messages
  return withWorkBreakdown
    .split('\n')
    .map(line => stripRoundBrackets(line))
    .join('\n')
    .trim();
}

export function buildPaymentReminderWhatsAppUrl(
  client: Client,
  mode: 'credit' | 'recurring' | 'work' | 'auto' = 'auto',
  service?: RecurringService,
  options?: ReminderRenderOptions
): string {
  const message = renderPaymentReminderMessage(client, mode, service, options);
  return buildWhatsAppUrl(client.phoneNumber, message);
}

export interface ClientsSummaryMetrics {
  totalClients: number;
  activeRecurringClients: number;
  monthlyRecurringRevenue: number;
  totalPendingCredit: number;
  totalUnpaidWork: number;
  totalRecurringDue: number;
  unpaidRecurringClientsCount: number;
  unpaidWorkClientsCount: number;
  totalPendingAll: number;
  creditClientsCount: number;
  dueOrOverdueCount: number;
  overdueCount: number;
  totalCollectedAllTime: number;
}

export function calculateClientsSummary(clients: Client[]): ClientsSummaryMetrics {
  const active = clients.filter(c => !c.archived);

  let monthlyRecurringRevenue = 0;
  let totalPendingCredit = 0;
  let totalUnpaidWork = 0;
  let totalRecurringDue = 0;
  let unpaidRecurringClientsCount = 0;
  let unpaidWorkClientsCount = 0;
  let creditClientsCount = 0;
  let activeRecurringClients = 0;
  let dueOrOverdueCount = 0;
  let overdueCount = 0;
  let totalCollectedAllTime = 0;

  for (const c of active) {
    const fin = getClientFinancials(c);
    monthlyRecurringRevenue += fin.monthlyRecurringTotal;
    totalPendingCredit += fin.projectRemaining;
    totalUnpaidWork += fin.unpaidWorkTotal;
    totalRecurringDue += fin.recurringDueTotal;
    totalCollectedAllTime += fin.totalCollected;
    if (fin.hasPendingCredit) creditClientsCount += 1;
    if (fin.hasUnpaidWork) unpaidWorkClientsCount += 1;
    if (fin.hasRecurringDue) unpaidRecurringClientsCount += 1;
    if (fin.activeServicesCount > 0) activeRecurringClients += 1;
    if (fin.urgency === 'overdue') {
      overdueCount += 1;
      dueOrOverdueCount += 1;
    } else if (fin.urgency === 'due_soon') {
      dueOrOverdueCount += 1;
    }
  }

  return {
    totalClients: active.length,
    activeRecurringClients,
    monthlyRecurringRevenue: Math.round(monthlyRecurringRevenue),
    totalPendingCredit: Math.round(totalPendingCredit),
    totalUnpaidWork: Math.round(totalUnpaidWork),
    totalRecurringDue: Math.round(totalRecurringDue),
    unpaidRecurringClientsCount,
    unpaidWorkClientsCount,
    totalPendingAll: Math.round(totalPendingCredit + totalUnpaidWork + totalRecurringDue),
    creditClientsCount,
    dueOrOverdueCount,
    overdueCount,
    totalCollectedAllTime: Math.round(totalCollectedAllTime),
  };
}
