/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import * as webpushNamespace from 'web-push';
import {
  PushSubscriptionRepository,
  VapidKeyRepository,
  type StoredPushSubscription,
  type StoredVapidKeys,
} from './push.model';
import { isMongoConnected } from '../../config/db';

const webpush: typeof import('web-push') =
  (webpushNamespace as unknown as { default?: typeof import('web-push') }).default ||
  webpushNamespace;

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

export type PushErrorCode =
  | 'EPHEMERAL_VAPID_KEYS'
  | 'VAPID_KEY_MISMATCH'
  | 'VAPID_CONFIG_INVALID'
  | 'DELIVERY_FAILED';

export interface PushDispatchResult {
  sent: number;
  failed: number;
  total: number;
  errors: string[];
  errorCode?: PushErrorCode;
  persistentKeys: boolean;
}

let configuredVapid: StoredVapidKeys | null = null;
let configuredVapidSource: 'env' | 'mongodb' | 'file' | 'memory' = 'memory';
const LOCAL_VAPID_FILE = path.resolve(process.cwd(), '.vapid-keys.json');

/**
 * Strips accidental whitespace, newlines, or surrounding quotes from env vars
 * (a common cause of Apple APNs BadJwtToken when pasting keys into Vercel).
 */
function cleanEnvValue(raw?: string): string {
  if (!raw) return '';
  let val = raw.trim().replace(/[\r\n]/g, '');
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

/**
 * Normalizes a VAPID base64url key (strips quotes, whitespace, and trailing '=' padding).
 */
function cleanVapidKey(raw?: string): string {
  return cleanEnvValue(raw).replace(/=+$/, '');
}

/**
 * Apple APNs strictly requires VAPID `sub` to be a valid `mailto:` or non-localhost `https://` URI.
 * Invalid/localhost subjects directly trigger HTTP 403 BadJwtToken on iPhone/Safari.
 */
function normalizeSubject(raw?: string): string {
  const val = cleanEnvValue(raw);
  const fallback = 'mailto:notifications@leaddesk.app';
  if (!val) return fallback;

  if (val.startsWith('mailto:')) {
    const emailPart = val.slice('mailto:'.length).trim();
    if (emailPart.includes('@') && !emailPart.endsWith('@localhost')) {
      return `mailto:${emailPart}`;
    }
    return fallback;
  }

  if (val.startsWith('https://')) {
    try {
      const parsed = new URL(val);
      if (parsed.hostname && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
        return val;
      }
    } catch {
      return fallback;
    }
    return fallback;
  }

  if (val.includes('@') && !val.includes(' ') && !val.endsWith('@localhost')) {
    return `mailto:${val}`;
  }

  return fallback;
}

/**
 * Verifies mathematically that VAPID_PUBLIC_KEY corresponds to VAPID_PRIVATE_KEY on prime256v1.
 */
function verifyVapidKeyPair(publicKey: string, privateKey: string): boolean {
  try {
    const pubBuf = Buffer.from(publicKey, 'base64url');
    const privBuf = Buffer.from(privateKey, 'base64url');
    if (pubBuf.length !== 65 || privBuf.length !== 32) return false;
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.setPrivateKey(privBuf);
    let derived = ecdh.getPublicKey();
    if (derived.length < 65) {
      derived = Buffer.concat([Buffer.alloc(65 - derived.length, 0), derived]);
    }
    return derived.toString('base64url') === publicKey;
  } catch {
    return false;
  }
}

function readLocalVapidFallback(): StoredVapidKeys | null {
  try {
    if (!fs.existsSync(LOCAL_VAPID_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(LOCAL_VAPID_FILE, 'utf-8'));
    const pub = cleanVapidKey(raw?.publicKey);
    const priv = cleanVapidKey(raw?.privateKey);
    if (pub && priv && verifyVapidKeyPair(pub, priv)) {
      return {
        id: 'default_vapid',
        publicKey: pub,
        privateKey: priv,
        subject: normalizeSubject(raw.subject),
        createdAt: raw.createdAt || new Date().toISOString(),
      };
    }
  } catch {
    // Non-blocking in read-only serverless environments
  }
  return null;
}

function writeLocalVapidFallback(keys: StoredVapidKeys): boolean {
  try {
    fs.writeFileSync(LOCAL_VAPID_FILE, JSON.stringify(keys, null, 2), { mode: 0o600 });
    return true;
  } catch {
    // Read-only filesystems (e.g., Vercel) skip file write and rely on env vars or MongoDB
    return false;
  }
}

export function hasPersistentVapidKeys(): boolean {
  return configuredVapidSource !== 'memory';
}

/**
 * Loads VAPID keys from environment variables, MongoDB, or local fallback file,
 * auto-generating and persisting a fresh keypair once if none exists yet.
 */
export async function ensureVapidConfigured(): Promise<StoredVapidKeys> {
  const envPublic = cleanVapidKey(process.env.VAPID_PUBLIC_KEY);
  const envPrivate = cleanVapidKey(process.env.VAPID_PRIVATE_KEY);
  const envSubject = normalizeSubject(process.env.VAPID_SUBJECT);

  if (envPublic && envPrivate) {
    if (!verifyVapidKeyPair(envPublic, envPrivate)) {
      throw new Error(
        'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY do not match. Generate a fresh pair with `npx web-push generate-vapid-keys` and update your environment variables.'
      );
    }

    if (
      !configuredVapid ||
      configuredVapid.publicKey !== envPublic ||
      configuredVapid.privateKey !== envPrivate ||
      configuredVapid.subject !== envSubject
    ) {
      configuredVapid = {
        id: 'default_vapid',
        publicKey: envPublic,
        privateKey: envPrivate,
        subject: envSubject,
        createdAt: new Date().toISOString(),
      };
      configuredVapidSource = 'env';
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
    const pub = cleanVapidKey(stored.publicKey);
    const priv = cleanVapidKey(stored.privateKey);
    const sub = normalizeSubject(stored.subject);
    if (verifyVapidKeyPair(pub, priv)) {
      configuredVapid = { ...stored, publicKey: pub, privateKey: priv, subject: sub };
      configuredVapidSource = isMongoConnected() ? 'mongodb' : 'memory';
      webpush.setVapidDetails(sub, pub, priv);
      return configuredVapid;
    }
  }

  // Try local file fallback
  const local = readLocalVapidFallback();
  if (local) {
    await VapidKeyRepository.save(local);
    configuredVapid = local;
    configuredVapidSource = isMongoConnected() ? 'mongodb' : 'file';
    webpush.setVapidDetails(local.subject, local.publicKey, local.privateKey);
    return configuredVapid;
  }

  // Generate fresh VAPID keys once and persist
  const generated = webpush.generateVAPIDKeys();
  const saved = await VapidKeyRepository.save({
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  });
  const wroteFile = writeLocalVapidFallback(saved);
  configuredVapid = saved;
  configuredVapidSource = isMongoConnected() ? 'mongodb' : wroteFile ? 'file' : 'memory';
  webpush.setVapidDetails(saved.subject, saved.publicKey, saved.privateKey);

  if (configuredVapidSource === 'memory') {
    console.warn(
      '[WebPush] Ephemeral VAPID keys generated in memory. Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT in Vercel Environment Variables so iOS/Apple push tokens stay valid across serverless invocations.'
    );
  } else {
    console.log('[WebPush] Generated and stored persistent VAPID keys.');
  }

  return configuredVapid;
}

export async function getVapidPublicKey(): Promise<string> {
  const keys = await ensureVapidConfigured();
  return keys.publicKey;
}

function serializePushPayload(payload: WebPushPayload): string {
  return JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || '/android-chrome-192x192.png',
    badge: payload.badge || '/favicon-32x32.png',
    tag: payload.tag || 'leaddesk-push',
    data: {
      url:
        payload.url ||
        (payload.clientId
          ? `/#client/${payload.clientId}`
          : payload.leadId
          ? `/#lead/${payload.leadId}`
          : '/'),
      leadId: payload.leadId,
      clientId: payload.clientId,
      actionLabel: payload.actionLabel || (payload.clientId ? 'Open Client' : 'Open Lead'),
    },
  });
}

function parsePushErrorReason(err: any): { statusCode: number; rawMessage: string; isJwtOrKeyMismatch: boolean } {
  const statusCode = Number(err?.statusCode || 0);
  const bodyStr = typeof err?.body === 'string' ? err.body : '';
  let parsedReason = '';
  if (bodyStr) {
    try {
      const json = JSON.parse(bodyStr);
      if (json?.reason) parsedReason = String(json.reason);
      else if (json?.message) parsedReason = String(json.message);
    } catch {
      parsedReason = bodyStr;
    }
  }
  const rawMessage = parsedReason || bodyStr || err?.message || `HTTP ${statusCode || 'unknown'}`;
  const lower = rawMessage.toLowerCase();
  const isJwtOrKeyMismatch =
    lower.includes('badjwttoken') ||
    lower.includes('vapidpkhashmismatch') ||
    lower.includes('invalidjwt') ||
    lower.includes('baddevicetoken') ||
    (statusCode === 403 && lower.includes('jwt'));

  return { statusCode, rawMessage, isJwtOrKeyMismatch };
}

/**
 * Dispatches an encrypted Web Push notification to a specific list of subscriptions
 * (or all stored subscriptions when `targetSubscriptions` is omitted).
 */
export async function sendWebPushToSubscriptions(
  payload: WebPushPayload,
  targetSubscriptions: Array<Pick<StoredPushSubscription, 'endpoint' | 'expirationTime' | 'keys'>>
): Promise<PushDispatchResult> {
  const keys = await ensureVapidConfigured();
  const persistentKeys = hasPersistentVapidKeys();

  if (targetSubscriptions.length === 0) {
    return { sent: 0, failed: 0, total: 0, errors: [], persistentKeys };
  }

  const serialized = serializePushPayload(payload);
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];
  let errorCode: PushErrorCode | undefined;

  await Promise.all(
    targetSubscriptions.map(async sub => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime ?? null,
            keys: sub.keys,
          },
          serialized,
          {
            TTL: 60 * 60 * 12, // Keep deliverable for 12h if phone is temporarily offline
            urgency: 'high',
            vapidDetails: {
              subject: keys.subject,
              publicKey: keys.publicKey,
              privateKey: keys.privateKey,
            },
          }
        );
        sent += 1;
      } catch (err: any) {
        failed += 1;
        const { statusCode, rawMessage, isJwtOrKeyMismatch } = parsePushErrorReason(err);

        // Automatically prune expired, unsubscribed, or VAPID-mismatched endpoints
        if (statusCode === 404 || statusCode === 410 || isJwtOrKeyMismatch) {
          await PushSubscriptionRepository.removeByEndpoint(sub.endpoint).catch(() => {});
          console.log(`[WebPush] Removed stale/mismatched subscription (${statusCode || rawMessage}).`);
        }

        if (isJwtOrKeyMismatch) {
          if (!persistentKeys) {
            errorCode = 'EPHEMERAL_VAPID_KEYS';
            errors.push(
              'Vercel serverless VAPID keys are not set yet. Add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT in Vercel Environment Variables, redeploy, then re-enable push.'
            );
          } else {
            errorCode = 'VAPID_KEY_MISMATCH';
            errors.push(
              'Push key changed since this device subscribed (BadJwtToken). Refreshing subscription...'
            );
          }
        } else if (statusCode !== 404 && statusCode !== 410) {
          errorCode = errorCode || 'DELIVERY_FAILED';
          errors.push(rawMessage);
        } else {
          errorCode = errorCode || 'VAPID_KEY_MISMATCH';
          errors.push('Push subscription expired on this device. Please re-enable push.');
        }

        console.warn('[WebPush] Failed to send push notification:', rawMessage);
      }
    })
  );

  return {
    sent,
    failed,
    total: targetSubscriptions.length,
    errors,
    errorCode: sent > 0 ? undefined : errorCode,
    persistentKeys,
  };
}

/**
 * Dispatches an encrypted Web Push notification to all subscribed devices.
 * Works even when the user's browser tab or mobile app is completely closed.
 */
export async function sendWebPushToAll(payload: WebPushPayload): Promise<PushDispatchResult> {
  await ensureVapidConfigured();
  const subscriptions = await PushSubscriptionRepository.getAll();
  return sendWebPushToSubscriptions(payload, subscriptions);
}
