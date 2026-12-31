/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LeadRepository } from '../leads/lead.model';
import { ClientRepository } from '../clients/client.model';
import { SettingsRepository } from '../settings/settings.model';
import { SentReminderRepository } from './push.model';
import { sendWebPushToAll } from './push.service';
import { sendFollowUpReminderEmail } from './email.service';

type ReminderStage = '2h_before' | '1h_before' | '10m_before' | 'at_time' | 'overdue';

export interface SchedulerRunSummary {
  checkedAt: string;
  leadsChecked: number;
  clientsChecked: number;
  pushesSent: number;
  emailsSent: number;
  triggered: Array<{ type: 'lead' | 'client'; id: string; title: string; stage: string }>;
}

function diffCalendarDays(targetDate: Date, nowDate: Date): number {
  const a = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  const b = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  return Math.round((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
}

function formatPlainAmount(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return safe.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/**
 * Evaluates all Lead follow-ups AND Software Client due dates / subscriptions on the server,
 * sending real background Web Push notifications (works even when the app is closed!) and fallback email.
 */
export async function runScheduledReminderCheck(): Promise<SchedulerRunSummary> {
  const checkedAt = new Date().toISOString();
  const [leads, clients, settings] = await Promise.all([
    LeadRepository.getAll(),
    ClientRepository.getAll(),
    SettingsRepository.get(),
  ]);

  let pushesSent = 0;
  let emailsSent = 0;
  const triggered: SchedulerRunSummary['triggered'] = [];

  const now = Date.now();
  const nowDate = new Date(now);
  const todayKey = nowDate.toISOString().split('T')[0];

  // =========================================================
  // 1. Lead Follow-up Reminders (2h, 1h, 10m, At Time, Overdue)
  // =========================================================
  const activeLeads = leads.filter(
    l => !l.archived && l.stage !== 'Won' && l.stage !== 'Lost' && Boolean(l.nextFollowUpAt)
  );

  for (const lead of activeLeads) {
    if (!lead.nextFollowUpAt) continue;
    const scheduledMs = new Date(lead.nextFollowUpAt).getTime();
    if (isNaN(scheduledMs)) continue;

    const diffMin = (scheduledMs - now) / (60 * 1000);
    const leadName = lead.fullName || lead.whatsappNumber || 'Lead Contact';
    const timeLabel = new Date(lead.nextFollowUpAt).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let stage: ReminderStage | null = null;
    let title = '';
    let body = '';

    if (diffMin > 105 && diffMin <= 130 && settings.remind2HoursBefore !== false) {
      stage = '2h_before';
      title = `Follow-up in 2 Hours: ${leadName}`;
      body = `Scheduled at ${timeLabel} (${lead.purpose || 'Software project'}).`;
    } else if (diffMin > 45 && diffMin <= 70 && settings.remind1HourBefore !== false) {
      stage = '1h_before';
      title = `1 Hour Reminder: ${leadName}`;
      body = `Follow-up at ${timeLabel} via ${lead.followUpChannel || 'WhatsApp'}.`;
    } else if (diffMin > 4 && diffMin <= 15 && settings.remind10MinBefore !== false) {
      stage = '10m_before';
      title = `10 Minutes Left: ${leadName}`;
      body = `Follow-up starting soon. Tap to open details and message on WhatsApp.`;
    } else if (diffMin >= -4 && diffMin <= 4 && settings.remindAtTime !== false) {
      stage = 'at_time';
      title = `Follow-up Due Now: ${leadName}`;
      body = `Time to contact ${leadName} via ${lead.followUpChannel || 'WhatsApp'}.`;
    } else if (diffMin < -5 && diffMin >= -1440 && settings.remindOverdue !== false) {
      stage = 'overdue';
      const hoursOverdue = Math.abs(Math.round(diffMin / 60));
      title = `Overdue Follow-up: ${leadName}`;
      body = `Was due at ${timeLabel} (${hoursOverdue > 0 ? `${hoursOverdue}h overdue` : 'missed'}).`;
    }

    if (!stage) continue;

    const bucket = Math.floor(scheduledMs / (1000 * 60 * 15));
    const dedupeKey = `lead_${lead.id}_${stage}_${bucket}`;
    if (await SentReminderRepository.hasSent(dedupeKey)) {
      continue;
    }

    await SentReminderRepository.markSent(dedupeKey);

    if (settings.pushNotificationsEnabled !== false) {
      const pushRes = await sendWebPushToAll({
        title,
        body,
        tag: `lead-${lead.id}-${stage}`,
        leadId: lead.id,
        url: `/#lead/${lead.id}`,
        actionLabel: 'Open Lead',
      });
      pushesSent += pushRes.sent;
    }

    if (
      settings.emailNotificationsEnabled !== false &&
      settings.userEmail &&
      settings.userEmail.includes('@')
    ) {
      const emailRes = await sendFollowUpReminderEmail({
        toEmail: settings.userEmail.trim(),
        userName: settings.userName,
        leadId: lead.id,
        leadName,
        leadPhone: lead.whatsappNumber,
        leadPurpose: lead.purpose,
        leadValue: lead.estimatedValue,
        reminderStage: stage,
        scheduledTime: lead.nextFollowUpAt,
        summary: lead.summary || lead.followUpNote,
      });
      if (emailRes.success) emailsSent += 1;
    }

    triggered.push({ type: 'lead', id: lead.id, title, stage });
  }

  // =========================================================
  // 2. Software Clients: Credit & Recurring Subscription Due Alerts
  // =========================================================
  const activeClients = clients.filter(c => !c.archived);

  for (const client of activeClients) {
    const payments = Array.isArray(client.payments) ? client.payments : [];
    const services = Array.isArray(client.recurringServices) ? client.recurringServices : [];

    const projectPaid = payments
      .filter(
        p =>
          p.type === 'down_payment' ||
          p.type === 'partial_payment' ||
          p.type === 'full_settlement'
      )
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const projectRemaining = client.hasProjectCredit
      ? Math.max(0, Number(client.totalProjectAmount || 0) - projectPaid)
      : 0;

    const candidates: Array<{ date: string; label: string; amount: number }> = [];

    if (projectRemaining > 0 && client.creditDueDate) {
      candidates.push({
        date: client.creditDueDate,
        label: 'Remaining Credit',
        amount: projectRemaining,
      });
    }

    for (const s of services) {
      if (s.status !== 'Active') continue;
      const dueStr = s.nextDueDate || s.subscriptionEndDate;
      if (dueStr) {
        candidates.push({
          date: dueStr,
          label: s.title || s.category,
          amount: Number(s.amount || 0),
        });
      }
    }

    for (const item of candidates) {
      const dueDate = new Date(item.date);
      if (isNaN(dueDate.getTime())) continue;
      const daysDiff = diffCalendarDays(dueDate, nowDate);

      let stage: string | null = null;
      let title = '';
      let body = '';

      if (daysDiff < 0) {
        stage = 'client_overdue';
        title = `Payment Overdue: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) is overdue by ${Math.abs(daysDiff)} day(s) for ${client.softwareName || 'Software'}.`;
      } else if (daysDiff === 0) {
        stage = 'client_due_today';
        title = `Payment Due Today: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) is due today for ${client.softwareName || 'Software'}.`;
      } else if (daysDiff > 0 && daysDiff <= 3) {
        stage = 'client_due_soon';
        title = `Renewal Due in ${daysDiff}d: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) expires on ${dueDate.toLocaleDateString('en-US')}.`;
      }

      if (!stage) continue;

      const dedupeKey = `client_${client.id}_${item.label}_${stage}_${todayKey}`;
      if (await SentReminderRepository.hasSent(dedupeKey)) {
        continue;
      }

      await SentReminderRepository.markSent(dedupeKey);

      if (settings.pushNotificationsEnabled !== false) {
        const pushRes = await sendWebPushToAll({
          title,
          body,
          tag: `client-${client.id}-${stage}`,
          clientId: client.id,
          url: `/#client/${client.id}`,
          actionLabel: 'Open Client',
        });
        pushesSent += pushRes.sent;
      }

      triggered.push({ type: 'client', id: client.id, title, stage });
    }
  }

  return {
    checkedAt,
    leadsChecked: activeLeads.length,
    clientsChecked: activeClients.length,
    pushesSent,
    emailsSent,
    triggered,
  };
}

let schedulerTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Starts the continuous server-side reminder check loop (every 60s)
 * when running on a persistent Node.js server.
 */
export function startBackgroundReminderScheduler(): void {
  if (schedulerTimer) return;

  // Initial check 12 seconds after boot
  setTimeout(() => {
    runScheduledReminderCheck().catch(err =>
      console.warn('[Reminder Scheduler] Initial check warning:', (err as Error).message)
    );
  }, 12000);

  schedulerTimer = setInterval(() => {
    runScheduledReminderCheck().catch(err =>
      console.warn('[Reminder Scheduler] Periodic check warning:', (err as Error).message)
    );
  }, 60 * 1000);

  console.log('[Reminder Scheduler] Background server push scheduler active (60s interval).');
}
