/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Client, ClientPayment, RecurringService, PaymentType, BillingCycle } from '../types';
import { differenceInCalendarDays, format } from 'date-fns';
import { buildWhatsAppUrl } from './leads';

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
  }
}

export interface ClientFinancials {
  projectPaid: number;
  projectRemaining: number;
  projectPaidPercent: number;
  recurringCollected: number;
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

  const projectPaid = payments
    .filter(p => isProjectPayment(p.type))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const recurringCollected = payments
    .filter(p => !isProjectPayment(p.type))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const totalProject = client.hasProjectCredit ? Number(client.totalProjectAmount || 0) : 0;
  const projectRemaining = Math.max(0, totalProject - projectPaid);
  const projectPaidPercent =
    totalProject > 0 ? Math.min(100, Math.round((projectPaid / totalProject) * 100)) : 0;
  const hasPendingCredit = client.hasProjectCredit && projectRemaining > 0;

  const activeServices = services.filter(s => s.status === 'Active');
  const monthlyRecurringTotal = activeServices.reduce(
    (sum, s) => sum + toMonthlyEquivalent(Number(s.amount) || 0, s.billingCycle),
    0
  );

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
    daysUntilDue = differenceInCalendarDays(new Date(earliest.date), new Date());
    if (daysUntilDue < 0) {
      urgency = 'overdue';
    } else if (daysUntilDue <= 7) {
      urgency = 'due_soon';
    } else {
      urgency = 'upcoming';
    }
  } else if (hasPendingCredit) {
    urgency = 'upcoming';
  }

  return {
    projectPaid,
    projectRemaining,
    projectPaidPercent,
    recurringCollected,
    totalCollected: projectPaid + recurringCollected,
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

export function buildPaymentReminderWhatsAppUrl(
  client: Client,
  mode: 'credit' | 'recurring' = 'credit',
  service?: RecurringService
): string {
  const fin = getClientFinancials(client);
  const firstName = (client.fullName || 'there').split(' ')[0];
  const software = client.softwareName || 'your software';

  let message = '';

  if (mode === 'recurring' && service) {
    const endDate = service.subscriptionEndDate
      ? format(new Date(service.subscriptionEndDate), 'MMM d, yyyy')
      : format(new Date(service.nextDueDate), 'MMM d, yyyy');
    message = `Hi ${firstName}, friendly reminder regarding ${service.title} (${formatMoney(
      service.amount,
      client.currency
    )} / ${service.billingCycle}) for ${software}. Your current billing period ends on ${endDate}. Please let me know once processed so we keep everything running smoothly!`;
  } else if (fin.hasPendingCredit) {
    const duePart = client.creditDueDate
      ? ` (due ${format(new Date(client.creditDueDate), 'MMM d, yyyy')})`
      : '';
    message = `Hi ${firstName}, hope ${software} is working great for you! Quick reminder regarding the remaining balance of ${formatMoney(
      fin.projectRemaining,
      client.currency
    )}${duePart} out of ${formatMoney(
      client.totalProjectAmount,
      client.currency
    )}. Let me know whenever you transfer so I can update your payment record.`;
  } else if (client.recurringServices.length > 0) {
    const firstActive = client.recurringServices.find(s => s.status === 'Active') || client.recurringServices[0];
    return buildPaymentReminderWhatsAppUrl(client, 'recurring', firstActive);
  } else {
    message = `Hi ${firstName}, just checking in on ${software}. Let me know if you need any updates, hosting, or maintenance support!`;
  }

  return buildWhatsAppUrl(client.phoneNumber, message);
}

export interface ClientsSummaryMetrics {
  totalClients: number;
  activeRecurringClients: number;
  monthlyRecurringRevenue: number;
  totalPendingCredit: number;
  creditClientsCount: number;
  dueOrOverdueCount: number;
  overdueCount: number;
  totalCollectedAllTime: number;
}

export function calculateClientsSummary(clients: Client[]): ClientsSummaryMetrics {
  const active = clients.filter(c => !c.archived);

  let monthlyRecurringRevenue = 0;
  let totalPendingCredit = 0;
  let creditClientsCount = 0;
  let activeRecurringClients = 0;
  let dueOrOverdueCount = 0;
  let overdueCount = 0;
  let totalCollectedAllTime = 0;

  for (const c of active) {
    const fin = getClientFinancials(c);
    monthlyRecurringRevenue += fin.monthlyRecurringTotal;
    totalPendingCredit += fin.projectRemaining;
    totalCollectedAllTime += fin.totalCollected;
    if (fin.hasPendingCredit) creditClientsCount += 1;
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
    creditClientsCount,
    dueOrOverdueCount,
    overdueCount,
    totalCollectedAllTime: Math.round(totalCollectedAllTime),
  };
}
