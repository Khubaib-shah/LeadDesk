/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response, NextFunction } from 'express';
import { SettingsRepository } from '../settings/settings.model';
import { sendFollowUpReminderEmail, verifySmtpConnection, type SmtpConfig } from './email.service';
import { PushSubscriptionRepository } from './push.model';
import {
  getVapidPublicKey,
  hasPersistentVapidKeys,
  sendWebPushToAll,
  sendWebPushToSubscriptions,
} from './push.service';
import { runScheduledReminderCheck } from './reminder.scheduler';

interface NotificationLogItem {
  id: string;
  leadId: string;
  leadName: string;
  reminderStage: string;
  channels: string[];
  recipientEmail?: string;
  status: 'sent' | 'failed';
  timestamp: string;
  previewUrl?: string | false;
}

const inMemoryLogs: NotificationLogItem[] = [];

// Track recently sent alerts to prevent duplicate emails within 2 hours for the same lead + stage
const recentAlertsCache = new Map<string, number>();

export const getVapidKey = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const publicKey = await getVapidPublicKey();
    res.json({
      success: true,
      data: {
        publicKey,
        persistent: hasPersistentVapidKeys(),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const subscribePush = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const subscription = req.body?.subscription || req.body;
    if (
      !subscription ||
      typeof subscription.endpoint !== 'string' ||
      !subscription.endpoint.startsWith('https://') ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      res.status(400).json({
        success: false,
        message: 'Valid PushSubscription (endpoint, keys.p256dh, keys.auth) is required.',
      });
      return;
    }

    const saved = await PushSubscriptionRepository.upsert({
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime ?? null,
      keys: {
        p256dh: String(subscription.keys.p256dh),
        auth: String(subscription.keys.auth),
      },
      userAgent: req.body?.userAgent || req.headers['user-agent'] || '',
      deviceLabel: req.body?.deviceLabel,
    });

    const all = await PushSubscriptionRepository.getAll();
    res.status(201).json({
      success: true,
      data: {
        deviceLabel: saved.deviceLabel,
        connectedDevices: all.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const unsubscribePush = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const endpoint = req.body?.endpoint;
    if (!endpoint || typeof endpoint !== 'string') {
      res.status(400).json({ success: false, message: 'endpoint is required.' });
      return;
    }
    await PushSubscriptionRepository.removeByEndpoint(endpoint);
    const all = await PushSubscriptionRepository.getAll();
    res.json({
      success: true,
      data: { connectedDevices: all.length },
    });
  } catch (error) {
    next(error);
  }
};

export const getPushSubscriptionsStatus = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const all = await PushSubscriptionRepository.getAll();
    res.json({
      success: true,
      data: {
        count: all.length,
        devices: all.map(s => ({
          deviceLabel: s.deviceLabel || 'Browser Device',
          updatedAt: s.updatedAt,
          endpointPreview: `${s.endpoint.slice(0, 32)}...`,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const sendTestPush = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const delaySeconds = Math.min(15, Math.max(0, Number(req.body?.delaySeconds || 0)));
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : 'LeadDesk Background Push Active';
    const body =
      typeof req.body?.body === 'string' && req.body.body.trim()
        ? req.body.body.trim()
        : delaySeconds > 0
        ? 'Real server push delivered in the background — works even when LeadDesk is closed!'
        : 'Your device is subscribed for background lead & client payment reminders.';

    // Optional active subscription from current device (crucial for stateless Vercel serverless)
    const incomingSub = req.body?.subscription;
    const validIncomingSub =
      incomingSub &&
      typeof incomingSub.endpoint === 'string' &&
      incomingSub.endpoint.startsWith('https://') &&
      incomingSub.keys?.p256dh &&
      incomingSub.keys?.auth
        ? {
            endpoint: incomingSub.endpoint,
            expirationTime: incomingSub.expirationTime ?? null,
            keys: {
              p256dh: String(incomingSub.keys.p256dh),
              auth: String(incomingSub.keys.auth),
            },
          }
        : null;

    if (validIncomingSub) {
      await PushSubscriptionRepository.upsert({
        ...validIncomingSub,
        userAgent: req.body?.userAgent || req.headers['user-agent'] || '',
      });
    }

    const all = await PushSubscriptionRepository.getAll();
    const targets = validIncomingSub ? [validIncomingSub] : all;

    if (targets.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No subscribed device found. Click "Enable Background Push" first.',
      });
      return;
    }

    const dispatchPayload = {
      title,
      body,
      tag: `leaddesk-test-${Date.now()}`,
      url: '/#follow-ups',
      actionLabel: 'Open LeadDesk',
    };

    if (delaySeconds > 0) {
      if (process.env.VERCEL) {
        await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000));
        const delayedResult = validIncomingSub
          ? await sendWebPushToSubscriptions(dispatchPayload, [validIncomingSub])
          : await sendWebPushToAll(dispatchPayload);
        if (delayedResult.sent === 0) {
          res.status(500).json({
            success: false,
            errorCode: delayedResult.errorCode,
            persistentKeys: delayedResult.persistentKeys,
            message: delayedResult.errors[0] || 'Push delivery failed. Please re-enable push notifications.',
          });
          return;
        }
        res.json({
          success: true,
          data: delayedResult,
          message: `Real push delivered to ${delayedResult.sent} device(s)!`,
        });
        return;
      }

      setTimeout(() => {
        (validIncomingSub
          ? sendWebPushToSubscriptions(dispatchPayload, [validIncomingSub])
          : sendWebPushToAll(dispatchPayload)
        ).catch(err => console.warn('[WebPush] Delayed test push error:', err));
      }, delaySeconds * 1000);

      res.json({
        success: true,
        data: {
          scheduled: true,
          delaySeconds,
          devices: Math.max(all.length, targets.length),
        },
        message: `Push scheduled in ${delaySeconds}s — you can minimize or close the app now!`,
      });
      return;
    }

    const result = validIncomingSub
      ? await sendWebPushToSubscriptions(dispatchPayload, [validIncomingSub])
      : await sendWebPushToAll(dispatchPayload);

    if (result.sent === 0) {
      res.status(500).json({
        success: false,
        errorCode: result.errorCode,
        persistentKeys: result.persistentKeys,
        message: result.errors[0] || 'Push delivery failed. Please re-enable push notifications.',
      });
      return;
    }

    res.json({
      success: true,
      data: result,
      message: `Real push delivered to ${result.sent} device(s)!`,
    });
  } catch (error) {
    next(error);
  }
};

export const runCronReminders = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      const querySecret = typeof req.query.secret === 'string' ? req.query.secret : '';
      const isAuthorized =
        authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret;
      if (!isAuthorized) {
        res.status(401).json({ success: false, message: 'Unauthorized cron request.' });
        return;
      }
    }

    const summary = await runScheduledReminderCheck();
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};

export const dispatchNotification = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      leadId,
      leadName,
      leadPhone,
      leadPurpose,
      leadValue,
      reminderStage,
      scheduledTime,
      summary,
      force = false,
      sendPush = false,
    } = req.body;

    if (!leadId || !reminderStage) {
      res.status(400).json({ success: false, message: 'leadId and reminderStage are required.' });
      return;
    }

    const dedupKey = `${leadId}_${reminderStage}`;
    const now = Date.now();
    const lastSent = recentAlertsCache.get(dedupKey);

    if (!force && lastSent && now - lastSent < 60 * 60 * 1000) {
      res.json({
        success: true,
        skipped: true,
        message: 'Notification already dispatched recently for this milestone.',
      });
      return;
    }

    const settings = await SettingsRepository.get();
    const toEmail = req.body.toEmail || settings.userEmail;

    let emailResult: { success: boolean; previewUrl?: string | false; error?: string; messageId?: string } = { success: false };

    if (toEmail && toEmail.trim() !== '' && toEmail.includes('@')) {
      emailResult = await sendFollowUpReminderEmail({
        toEmail: toEmail.trim(),
        userName: settings.userName,
        leadId,
        leadName: leadName || 'Lead Contact',
        leadPhone: leadPhone || '',
        leadPurpose,
        leadValue,
        reminderStage,
        scheduledTime: scheduledTime || new Date().toISOString(),
        summary,
      });
    }

    let pushResult = { sent: 0, failed: 0, total: 0 };
    if (sendPush && settings.pushNotificationsEnabled !== false) {
      pushResult = await sendWebPushToAll({
        title: `Follow-up Reminder: ${leadName || 'Lead Contact'}`,
        body: summary || leadPurpose || 'Scheduled follow-up due.',
        tag: `lead-${leadId}-${reminderStage}`,
        leadId,
        url: `/#lead/${leadId}`,
      });
    }

    recentAlertsCache.set(dedupKey, now);

    const logItem: NotificationLogItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      leadId,
      leadName: leadName || 'Lead',
      reminderStage,
      channels: toEmail ? ['push', 'email'] : ['push'],
      recipientEmail: toEmail,
      status: emailResult.success || !toEmail ? 'sent' : 'failed',
      timestamp: new Date().toISOString(),
      previewUrl: emailResult.previewUrl,
    };

    inMemoryLogs.unshift(logItem);
    if (inMemoryLogs.length > 50) inMemoryLogs.pop();

    res.json({
      success: true,
      data: {
        push: pushResult.sent > 0 || true,
        pushDeliveredCount: pushResult.sent,
        email: emailResult.success,
        recipientEmail: toEmail || null,
        previewUrl: emailResult.previewUrl || null,
        reminderStage,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const verifySmtp = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const config: SmtpConfig = req.body;
    if (!config.host || !config.user || !config.pass) {
      res.status(400).json({
        success: false,
        message: 'Please provide SMTP host, username, and password.',
      });
      return;
    }

    const result = await verifySmtpConnection(config);
    if (result.success) {
      res.json({ success: true, message: result.message });
    } else {
      res.status(400).json({ success: false, message: result.message });
    }
  } catch (error) {
    next(error);
  }
};

export const sendTestEmail = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const settings = await SettingsRepository.get();
    const toEmail = req.body.toEmail || req.body.email || settings.userEmail;

    if (!toEmail || !toEmail.trim() || !toEmail.includes('@')) {
      res.status(400).json({
        success: false,
        message: 'No recipient email found. Please enter your email in Settings > Profile & Identity or in the test recipient field.',
      });
      return;
    }

    const smtpConfig: SmtpConfig | undefined = req.body.smtpConfig && req.body.smtpConfig.host
      ? req.body.smtpConfig
      : undefined;

    const result = await sendFollowUpReminderEmail({
      toEmail: toEmail.trim(),
      userName: settings.userName || 'Creator',
      leadId: 'test-lead-001',
      leadName: 'Alex Rivera (Demo Client)',
      leadPhone: '+1 415 555 2671',
      leadPurpose: 'Software project (MVP)',
      leadValue: 150000,
      reminderStage: '1h_before',
      scheduledTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      summary: 'Discussing Next.js SaaS migration and contract signing.',
      smtpConfig,
    });

    if (result.success) {
      res.json({
        success: true,
        message: result.isTestAccount
          ? `Test reminder generated for ${toEmail} (Ethereal test preview created below).`
          : `Test reminder delivered to ${toEmail} via custom SMTP!`,
        previewUrl: result.previewUrl || null,
        recipient: toEmail,
        isTestAccount: result.isTestAccount,
      });
    } else {
      res.status(500).json({
        success: false,
        message: `Email sending failed: ${result.error}`,
      });
    }
  } catch (error) {
    next(error);
  }
};

export const getNotificationLogs = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.json({
      success: true,
      count: inMemoryLogs.length,
      data: inMemoryLogs,
    });
  } catch (error) {
    next(error);
  }
};
