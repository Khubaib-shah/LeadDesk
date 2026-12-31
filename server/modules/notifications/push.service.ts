/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as webpushNamespace from 'web-push';
import fs from 'fs';

const webpush: typeof import('web-push') =
  (webpushNamespace as unknown as { default?: typeof import('web-push') }).default ||
  webpushNamespace;
import path from 'path';
import {
  PushSubscriptionRepository,
  VapidKeyRepository,
  type StoredVapidKeys,
} from './push.model';

export interface WebPushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  leadId?: string;
  clientId?: string;
  actionLabel?: string;
}

let configuredVapid: StoredVapidKeys | null = null;
const LOCAL_VAPID_FILE = path.resolve(process.cwd(), '.vapid-keys.json');

function normalizeSubject(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return 'mailto:notifications@leaddesk.app';
  if (val.startsWith('mailto:') || val.startsWith('https://')) return val;
  if (val.includes('@')) return `mailto:${val}`;
  return 'mailto:notifications@leaddesk.app';
}

function readLocalVapidFallback(): StoredVapidKeys | null {
  try {
    if (!fs.existsSync(LOCAL_VAPID_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(LOCAL_VAPID_FILE, 'utf-8'));
    if (raw?.publicKey && raw?.privateKey) {
      return {
        id: 'default_vapid',
        publicKey: raw.publicKey,
        privateKey: raw.privateKey,
        subject: normalizeSubject(raw.subject),
        createdAt: raw.createdAt || new Date().toISOString(),
      };
    }
  } catch {
    // Non-blocking in read-only serverless environments
  }
  return null;
}

function writeLocalVapidFallback(keys: StoredVapidKeys): void {
  try {
    fs.writeFileSync(LOCAL_VAPID_FILE, JSON.stringify(keys, null, 2), { mode: 0o600 });
  } catch {
    // Read-only filesystems (e.g., Vercel) skip file write and rely on env vars or MongoDB
  }
}

/**
 * Loads VAPID keys from environment variables, MongoDB, or local fallback file,
 * auto-generating and persisting a fresh keypair once if none exists yet.
 */
export async function ensureVapidConfigured(): Promise<StoredVapidKeys> {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = normalizeSubject(process.env.VAPID_SUBJECT);

  if (envPublic && envPrivate) {
    if (!configuredVapid || configuredVapid.publicKey !== envPublic) {
      configuredVapid = {
        id: 'default_vapid',
        publicKey: envPublic,
        privateKey: envPrivate,
        subject: envSubject,
        createdAt: new Date().toISOString(),
      };
      webpush.setVapidDetails(envSubject, envPublic, envPrivate);
    }
    return configuredVapid;
  }

  if (configuredVapid) {
    return configuredVapid;
  }

  // Try MongoDB first
  const stored = await VapidKeyRepository.get();
  if (stored) {
    configuredVapid = stored;
    webpush.setVapidDetails(normalizeSubject(stored.subject), stored.publicKey, stored.privateKey);
    return configuredVapid;
  }

  // Try local file fallback
  const local = readLocalVapidFallback();
  if (local) {
    await VapidKeyRepository.save(local);
    configuredVapid = local;
    webpush.setVapidDetails(normalizeSubject(local.subject), local.publicKey, local.privateKey);
    return configuredVapid;
  }

  // Generate fresh VAPID keys once and persist
  const generated = webpush.generateVAPIDKeys();
  const saved = await VapidKeyRepository.save({
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  });
  writeLocalVapidFallback(saved);
  configuredVapid = saved;
  webpush.setVapidDetails(saved.subject, saved.publicKey, saved.privateKey);
  console.log('[WebPush] Generated and stored persistent VAPID keys.');
  return configuredVapid;
}

export async function getVapidPublicKey(): Promise<string> {
  const keys = await ensureVapidConfigured();
  return keys.publicKey;
}

/**
 * Dispatches an encrypted Web Push notification to all subscribed devices.
 * Works even when the user's browser tab or mobile app is completely closed.
 */
export async function sendWebPushToAll(payload: WebPushPayload): Promise<{
  sent: number;
  failed: number;
  total: number;
  errors: string[];
}> {
  await ensureVapidConfigured();
  const subscriptions = await PushSubscriptionRepository.getAll();

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, total: 0, errors: [] };
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || '/android-chrome-192x192.png',
    badge: payload.badge || '/favicon-32x32.png',
    tag: payload.tag || 'leaddesk-push',
    data: {
      url: payload.url || (payload.clientId ? `/#client/${payload.clientId}` : payload.leadId ? `/#lead/${payload.leadId}` : '/'),
      leadId: payload.leadId,
      clientId: payload.clientId,
      actionLabel: payload.actionLabel || (payload.clientId ? 'Open Client' : 'Open Lead'),
    },
  });

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  await Promise.all(
    subscriptions.map(async sub => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime ?? null,
            keys: sub.keys,
          },
          serialized,
          { TTL: 60 * 60 * 12 } // Keep deliverable for 12h if phone is temporarily offline
        );
        sent += 1;
      } catch (err: any) {
        failed += 1;
        const statusCode = err?.statusCode;
        // Automatically prune expired / unsubscribed browser endpoints
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscriptionRepository.removeByEndpoint(sub.endpoint);
          console.log('[WebPush] Removed expired subscription endpoint.');
        } else {
          const msg = err?.body || err?.message || `HTTP ${statusCode || 'unknown'}`;
          errors.push(String(msg));
          console.warn('[WebPush] Failed to send push notification:', msg);
        }
      }
    })
  );

  return { sent, failed, total: subscriptions.length, errors };
}
