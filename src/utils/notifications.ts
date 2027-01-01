/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Lead, Client, AppSettings } from '../types';
import { savePushSubscriptionToFirestore, logNotificationToFirestore } from '../lib/firebase';
import { getClientFinancials, formatMoney } from './clients';
import { toast } from 'sonner';

export type ReminderStage = '2h_before' | '1h_before' | '10m_before' | 'at_time' | 'overdue';

export interface PushStatusSummary {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isSubscribed: boolean;
  connectedDevices: number;
  devices: Array<{
    deviceLabel: string;
    updatedAt: string;
    endpointPreview: string;
  }>;
}

export interface PushSubscribeResult {
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  connectedDevices: number;
  error?: string;
}

// In-memory set of triggered reminders for the current active session
const sentMilestones = new Set<string>();

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
  }
  await navigator.serviceWorker.ready;
  return reg;
}

async function fetchServerVapidPublicKey(): Promise<string> {
  const res = await fetch('/api/notifications/vapid-public-key', { cache: 'no-store' });
  const json = await res.json();
  if (!res.ok || !json?.success || !json?.data?.publicKey) {
    throw new Error(json?.message || 'Unable to load server push key.');
  }
  return String(json.data.publicKey).trim().replace(/=+$/, '');
}

async function ensureFreshBrowserSubscription(
  forceResubscribe = false
): Promise<{ subscription: PushSubscription; connectedDevices: number }> {
  const reg = await getOrRegisterServiceWorker();
  const vapidPublicKey = await fetchServerVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

  let subscription = await reg.pushManager.getSubscription();

  if (subscription) {
    const existingKey = subscription.options?.applicationServerKey
      ? arrayBufferToBase64Url(subscription.options.applicationServerKey)
      : '';
    if (forceResubscribe || !existingKey || existingKey !== vapidPublicKey) {
      await subscription.unsubscribe().catch(() => {});
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const connectedDevices = await saveSubscriptionToServer(subscription);
  return { subscription, connectedDevices };
}

async function saveSubscriptionToServer(subscription: PushSubscription): Promise<number> {
  const subJson = subscription.toJSON();
  const res = await fetch('/api/notifications/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription: subJson,
      userAgent: navigator.userAgent,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || 'Failed to save push subscription on server.');
  }

  // Also mirror non-blockingly to Firebase Firestore if configured
  savePushSubscriptionToFirestore({
    userAgent: navigator.userAgent,
    endpoint: subJson.endpoint,
  }).catch(() => {});

  return Number(json.data?.connectedDevices ?? 1);
}

/**
 * Generate a clean, pleasant notification chime bell using Web Audio API
 */
export function playNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // First tone (E5 ~ 659Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.6);

    // Second harmonic chime tone (A5 ~ 880Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.22, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.9);
  } catch {
    // Non-blocking if audio context is restricted
  }
}

/**
 * Requests notification permission, subscribes via Web Push (VAPID),
 * and registers the device endpoint on the backend for background delivery even when closed.
 */
export async function requestPushPermission(): Promise<PushSubscribeResult> {
  if (!isWebPushSupported()) {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const msg = isIOS
      ? 'On iPhone/iPad, tap Share -> Add to Home Screen first, then open LeadDesk from Home Screen to enable push.'
      : 'This browser does not support background Web Push notifications.';
    toast.error(msg);
    return { permission: 'unsupported', subscribed: false, connectedDevices: 0, error: msg };
  }

  try {
    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      const msg =
        permission === 'denied'
          ? 'Notifications are blocked in your browser site settings.'
          : 'Notification permission was dismissed.';
      toast.error(msg);
      return { permission, subscribed: false, connectedDevices: 0, error: msg };
    }

    const { connectedDevices } = await ensureFreshBrowserSubscription(false);
    playNotificationChime();
    toast.success('Background push enabled! Alerts will arrive even when the app is closed.');

    return {
      permission: 'granted',
      subscribed: true,
      connectedDevices,
    };
  } catch (err) {
    const msg = (err as Error)?.message || 'Failed to subscribe for push notifications.';
    console.error('[Notification Service] Push subscribe error:', err);
    toast.error(msg);
    return {
      permission: typeof Notification !== 'undefined' ? Notification.permission : 'denied',
      subscribed: false,
      connectedDevices: 0,
      error: msg,
    };
  }
}

/**
 * Silently ensures an already-granted browser stays registered on the server
 * across reloads or server restarts.
 */
export async function syncExistingPushSubscription(): Promise<void> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return;

  try {
    await ensureFreshBrowserSubscription(false);
  } catch (err) {
    console.warn('[Notification Service] Background push sync skipped:', err);
  }
}

/**
 * Unsubscribes the current browser device from background push notifications.
 */
export async function unsubscribeFromPush(): Promise<{ success: boolean; connectedDevices: number }> {
  try {
    let endpoint: string | undefined;
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        endpoint = sub.endpoint;
        await sub.unsubscribe();
      }
    }

    let connectedDevices = 0;
    if (endpoint) {
      const res = await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      const json = await res.json();
      connectedDevices = Number(json?.data?.connectedDevices ?? 0);
    }

    toast.success('Background push disabled on this device.');
    return { success: true, connectedDevices };
  } catch (err) {
    toast.error(`Could not disable push: ${(err as Error).message}`);
    return { success: false, connectedDevices: 0 };
  }
}

/**
 * Fetches current browser subscription state + total connected devices from the backend.
 */
export async function getPushSubscriptionStatus(): Promise<PushStatusSummary> {
  const supported = isWebPushSupported();
  const permission: NotificationPermission | 'unsupported' = supported
    ? Notification.permission
    : 'unsupported';

  let isSubscribed = false;
  if (supported && permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager?.getSubscription();
      isSubscribed = Boolean(sub);
    } catch {
      isSubscribed = false;
    }
  }

  try {
    const res = await fetch('/api/notifications/subscriptions');
    const json = await res.json();
    if (res.ok && json?.success) {
      return {
        supported,
        permission,
        isSubscribed,
        connectedDevices: Number(json.data?.count ?? 0),
        devices: Array.isArray(json.data?.devices) ? json.data.devices : [],
      };
    }
  } catch {
    // Fallback to local status if offline
  }

  return {
    supported,
    permission,
    isSubscribed,
    connectedDevices: isSubscribed ? 1 : 0,
    devices: [],
  };
}

/**
 * Sends a REAL server-to-device Web Push via the backend.
 * Ensures the device subscription matches the server's current VAPID key,
 * includes the active subscription for stateless serverless hosts (e.g. Vercel),
 * and automatically refreshes & retries once if Apple APNs reports a stale key (BadJwtToken).
 */
export async function sendServerTestPush(
  delaySeconds = 0
): Promise<{ success: boolean; message: string }> {
  const dispatchOnce = async (forceResubscribe: boolean) => {
    let activeSubJson: PushSubscriptionJSON | undefined;
    if (isWebPushSupported() && Notification.permission === 'granted') {
      try {
        const { subscription } = await ensureFreshBrowserSubscription(forceResubscribe);
        activeSubJson = subscription.toJSON();
      } catch (err) {
        console.warn('[Notification Service] Could not verify local subscription before test:', err);
      }
    }

    const res = await fetch('/api/notifications/test-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        delaySeconds,
        subscription: activeSubJson,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      }),
    });
    const json = await res.json();
    return { ok: res.ok, json };
  };

  try {
    let { ok, json } = await dispatchOnce(false);

    // Auto-heal once if this device held an old subscription from a rotated VAPID key
    const msgLower = String(json?.message || '').toLowerCase();
    const shouldAutoRetry =
      (!ok || !json?.success) &&
      json?.errorCode !== 'EPHEMERAL_VAPID_KEYS' &&
      (json?.errorCode === 'VAPID_KEY_MISMATCH' || msgLower.includes('badjwttoken')) &&
      isWebPushSupported() &&
      Notification.permission === 'granted';

    if (shouldAutoRetry) {
      ({ ok, json } = await dispatchOnce(true));
    }

    if (!ok || !json?.success) {
      return {
        success: false,
        message: json?.message || 'Push test failed. Try re-enabling push.',
      };
    }
    if (delaySeconds === 0) {
      playNotificationChime();
    }
    return {
      success: true,
      message: json.message || 'Real push notification sent!',
    };
  } catch (err) {
    return {
      success: false,
      message: (err as Error).message || 'Could not reach push server.',
    };
  }
}

/**
 * Display a local foreground notification when the app is open
 */
export async function triggerPushNotification(
  title: string,
  body: string,
  leadId?: string,
  stage?: ReminderStage
): Promise<void> {
  playNotificationChime();

  if (navigator.vibrate) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch {}
  }

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/android-chrome-192x192.png',
          badge: '/favicon-32x32.png',
          tag: `lead-${leadId || 'general'}-${stage || 'alert'}`,
          data: { leadId, url: leadId ? `/#lead/${leadId}` : '/#follow-ups' },
        });
        return;
      }
    } catch (err) {
      console.warn('[Notification Service] SW notification fallback:', err);
    }
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const n = new Notification(title, {
        body,
        icon: '/android-chrome-192x192.png',
        badge: '/favicon-32x32.png',
        tag: `lead-${leadId || 'general'}-${stage || 'alert'}`,
      });
      n.onclick = () => {
        window.focus();
        if (leadId) {
          window.location.hash = `lead/${leadId}`;
        }
      };
    } catch (err) {
      console.warn('[Notification Service] Window notification fallback:', err);
    }
  }
}

/**
 * Evaluates active leads against multi-stage reminder rules (2h, 1h, 10m, At Time, Overdue)
 * while the tab is open (in-app toast + sound + Firestore logging).
 * When the app is closed, the backend reminder scheduler delivers the same alerts via Web Push + Email.
 */
export async function checkAndDispatchLeadReminders(
  leads: Lead[],
  settings: AppSettings,
  onOpenLead?: (lead: Lead) => void
): Promise<void> {
  const activeLeads = leads.filter(
    l => !l.archived && l.stage !== 'Won' && l.stage !== 'Lost' && l.nextFollowUpAt
  );

  const now = Date.now();

  for (const lead of activeLeads) {
    if (!lead.nextFollowUpAt) continue;
    const scheduledMs = new Date(lead.nextFollowUpAt).getTime();
    if (isNaN(scheduledMs)) continue;

    const diffMin = (scheduledMs - now) / (60 * 1000);
    const leadName = lead.fullName || lead.whatsappNumber || 'Lead Contact';

    let stageToTrigger: ReminderStage | null = null;
    let title = '';
    let body = '';

    if (diffMin > 105 && diffMin <= 130 && settings.remind2HoursBefore !== false) {
      stageToTrigger = '2h_before';
      title = `Follow-up in 2 Hours: ${leadName}`;
      body = `Scheduled for ${new Date(lead.nextFollowUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${lead.purpose || 'Software inquiry'}).`;
    } else if (diffMin > 45 && diffMin <= 70 && settings.remind1HourBefore !== false) {
      stageToTrigger = '1h_before';
      title = `1 Hour Reminder: ${leadName}`;
      body = `Scheduled at ${new Date(lead.nextFollowUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    } else if (diffMin > 4 && diffMin <= 15 && settings.remind10MinBefore !== false) {
      stageToTrigger = '10m_before';
      title = `10 Minutes Left: ${leadName}`;
      body = `Follow-up starting soon. Tap to open WhatsApp chat.`;
    } else if (diffMin >= -4 && diffMin <= 4 && settings.remindAtTime !== false) {
      stageToTrigger = 'at_time';
      title = `Follow-up Due Now: ${leadName}`;
      body = `Time to reach out via ${lead.followUpChannel || 'WhatsApp'}.`;
    } else if (diffMin < -5 && diffMin >= -1440 && settings.remindOverdue !== false) {
      stageToTrigger = 'overdue';
      const hoursOverdue = Math.abs(Math.round(diffMin / 60));
      title = `Overdue Reminder: ${leadName}`;
      body = `Was due at ${new Date(lead.nextFollowUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${hoursOverdue > 0 ? `${hoursOverdue}h overdue` : 'missed'}).`;
    }

    if (!stageToTrigger) continue;

    const milestoneKey = `${lead.id}_${stageToTrigger}_${lead.nextFollowUpAt.split('T')[0]}_${Math.floor(scheduledMs / (1000 * 60 * 15))}`;
    const storageKey = `leaddesk_milestone_${milestoneKey}`;

    if (sentMilestones.has(milestoneKey) || localStorage.getItem(storageKey)) {
      continue;
    }

    sentMilestones.add(milestoneKey);
    try {
      localStorage.setItem(storageKey, new Date().toISOString());
    } catch {}

    if (settings.pushNotificationsEnabled !== false) {
      triggerPushNotification(title, body, lead.id, stageToTrigger);
    }

    toast(title, {
      description: body,
      duration: 8000,
      action: {
        label: 'Open Lead',
        onClick: () => {
          if (onOpenLead) onOpenLead(lead);
          window.location.hash = `lead/${lead.id}`;
        },
      },
    });

    try {
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          leadName,
          leadPhone: lead.whatsappNumber,
          leadPurpose: lead.purpose,
          leadValue: lead.estimatedValue,
          reminderStage: stageToTrigger,
          scheduledTime: lead.nextFollowUpAt,
          summary: lead.summary || lead.followUpNote,
          toEmail: settings.userEmail,
        }),
      });

      await logNotificationToFirestore({
        leadId: lead.id,
        leadName,
        title,
        body,
        reminderStage: stageToTrigger,
        channel: settings.userEmail ? 'both' : 'push',
        emailRecipient: settings.userEmail,
        status: 'sent',
      });
    } catch (apiErr) {
      console.warn('[Notification Service] Background notification dispatch error:', apiErr);
    }
  }
}

/**
 * Checks software clients for overdue, due-today, or soon-expiring credit balances
 * and monthly hosting/maintenance subscriptions while app is open.
 */
export async function checkAndDispatchClientReminders(
  clients: Client[],
  settings: AppSettings,
  onOpenClient?: (client: Client) => void
): Promise<void> {
  const activeClients = clients.filter(c => !c.archived);
  const todayKey = new Date().toISOString().split('T')[0];

  for (const client of activeClients) {
    const fin = getClientFinancials(client);
    if (!fin.earliestDueDate) continue;

    let stage: 'overdue' | 'due_today' | 'expiring_soon' | null = null;
    let title = '';
    let body = '';

    if (fin.urgency === 'overdue') {
      stage = 'overdue';
      title = `Payment Overdue: ${client.fullName}`;
      body = fin.hasPendingCredit
        ? `Pending credit ${formatMoney(fin.projectRemaining, client.currency)} (${client.softwareName || 'Software'}). Tap to follow up.`
        : `${fin.earliestDueLabel || 'Subscription'} (${formatMoney(fin.monthlyRecurringTotal, client.currency)}/mo) is overdue.`;
    } else if (fin.daysUntilDue === 0) {
      stage = 'due_today';
      title = `Payment Due Today: ${client.fullName}`;
      body = `${fin.earliestDueLabel || 'Payment'} is due today for ${client.softwareName || 'Software'}.`;
    } else if (fin.daysUntilDue !== null && fin.daysUntilDue > 0 && fin.daysUntilDue <= 3) {
      stage = 'expiring_soon';
      title = `Upcoming Renewal / Due: ${client.fullName}`;
      body = `${fin.earliestDueLabel || 'Payment'} is due in ${fin.daysUntilDue} day(s) (${new Date(fin.earliestDueDate).toLocaleDateString()}).`;
    }

    if (!stage) continue;

    const dedupeKey = `client_${client.id}_${stage}_${todayKey}`;
    const storageKey = `leaddesk_client_reminder_${dedupeKey}`;
    if (sentMilestones.has(dedupeKey) || localStorage.getItem(storageKey)) {
      continue;
    }

    sentMilestones.add(dedupeKey);
    try {
      localStorage.setItem(storageKey, new Date().toISOString());
    } catch {}

    if (settings.pushNotificationsEnabled !== false) {
      triggerPushNotification(title, body, client.id, stage === 'overdue' ? 'overdue' : 'at_time');
    }

    toast(title, {
      description: body,
      duration: 8000,
      action: {
        label: 'Open Client',
        onClick: () => {
          if (onOpenClient) onOpenClient(client);
          window.location.hash = `client/${client.id}`;
        },
      },
    });
  }
}
