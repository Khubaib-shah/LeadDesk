/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mongoose, { Schema, Document } from 'mongoose';
import { isMongoConnected } from '../../config/db';

export interface StoredPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  deviceLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredVapidKeys {
  id: string;
  publicKey: string;
  privateKey: string;
  subject: string;
  createdAt: string;
}

interface PushSubscriptionDoc extends Document, StoredPushSubscription {}
interface VapidKeyDoc extends Document, Omit<StoredVapidKeys, 'id'> {
  id: string;
}
interface SentReminderDoc extends Document {
  dedupeKey: string;
  sentAt: string;
}

const pushSubscriptionSchema = new Schema<PushSubscriptionDoc>(
  {
    endpoint: { type: String, required: true, unique: true, index: true },
    expirationTime: { type: Number, default: null },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String, default: '' },
    deviceLabel: { type: String, default: 'Browser Device' },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { timestamps: false, strict: false }
);

const vapidKeySchema = new Schema<VapidKeyDoc>(
  {
    id: { type: String, required: true, unique: true, default: 'default_vapid' },
    publicKey: { type: String, required: true },
    privateKey: { type: String, required: true },
    subject: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false }
);

const sentReminderSchema = new Schema<SentReminderDoc>(
  {
    dedupeKey: { type: String, required: true, unique: true, index: true },
    sentAt: { type: String, required: true },
  },
  { timestamps: false }
);

export const PushSubscriptionModel =
  mongoose.models.PushSubscription ||
  mongoose.model<PushSubscriptionDoc>('PushSubscription', pushSubscriptionSchema);

export const VapidKeyModel =
  mongoose.models.VapidKey || mongoose.model<VapidKeyDoc>('VapidKey', vapidKeySchema);

export const SentReminderModel =
  mongoose.models.SentReminder || mongoose.model<SentReminderDoc>('SentReminder', sentReminderSchema);

// In-memory fallbacks (used seamlessly when MongoDB is not configured)
const inMemorySubscriptions = new Map<string, StoredPushSubscription>();
const inMemorySentReminders = new Set<string>();
let inMemoryVapidKeys: StoredVapidKeys | null = null;

const ensureConnected = async () => {
  if (!isMongoConnected() && process.env.MONGODB_URI) {
    const { connectDatabase } = await import('../../config/db');
    await connectDatabase();
  }
};

function parseDeviceLabel(ua = ''): string {
  const lower = ua.toLowerCase();
  const os = lower.includes('iphone')
    ? 'iPhone'
    : lower.includes('ipad')
    ? 'iPad'
    : lower.includes('android')
    ? 'Android'
    : lower.includes('mac os')
    ? 'Mac'
    : lower.includes('windows')
    ? 'Windows'
    : lower.includes('linux')
    ? 'Linux'
    : 'Device';

  const browser = lower.includes('edg/')
    ? 'Edge'
    : lower.includes('firefox')
    ? 'Firefox'
    : lower.includes('chrome') && !lower.includes('edg/')
    ? 'Chrome'
    : lower.includes('safari') && !lower.includes('chrome')
    ? 'Safari'
    : 'Browser';

  return `${os} · ${browser}`;
}

export class PushSubscriptionRepository {
  static async upsert(sub: {
    endpoint: string;
    expirationTime?: number | null;
    keys: { p256dh: string; auth: string };
    userAgent?: string;
    deviceLabel?: string;
  }): Promise<StoredPushSubscription> {
    await ensureConnected();
    const now = new Date().toISOString();
    const record: StoredPushSubscription = {
      endpoint: sub.endpoint,
      expirationTime: sub.expirationTime ?? null,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      userAgent: sub.userAgent || '',
      deviceLabel: sub.deviceLabel || parseDeviceLabel(sub.userAgent),
      createdAt: inMemorySubscriptions.get(sub.endpoint)?.createdAt || now,
      updatedAt: now,
    };

    if (isMongoConnected()) {
      await PushSubscriptionModel.findOneAndUpdate(
        { endpoint: record.endpoint },
        {
          $set: {
            expirationTime: record.expirationTime,
            keys: record.keys,
            userAgent: record.userAgent,
            deviceLabel: record.deviceLabel,
            updatedAt: now,
          },
          $setOnInsert: {
            endpoint: record.endpoint,
            createdAt: now,
          },
        },
        { upsert: true, new: true }
      );
    }

    inMemorySubscriptions.set(record.endpoint, record);
    return record;
  }

  static async getAll(): Promise<StoredPushSubscription[]> {
    await ensureConnected();
    if (isMongoConnected()) {
      const docs = await PushSubscriptionModel.find().lean();
      const normalized: StoredPushSubscription[] = docs.map((d: any) => ({
        endpoint: d.endpoint,
        expirationTime: d.expirationTime ?? null,
        keys: {
          p256dh: d.keys?.p256dh || '',
          auth: d.keys?.auth || '',
        },
        userAgent: d.userAgent || '',
        deviceLabel: d.deviceLabel || parseDeviceLabel(d.userAgent),
        createdAt: d.createdAt || new Date().toISOString(),
        updatedAt: d.updatedAt || new Date().toISOString(),
      }));
      inMemorySubscriptions.clear();
      for (const item of normalized) {
        if (item.endpoint && item.keys.p256dh && item.keys.auth) {
          inMemorySubscriptions.set(item.endpoint, item);
        }
      }
      return Array.from(inMemorySubscriptions.values());
    }
    return Array.from(inMemorySubscriptions.values());
  }

  static async removeByEndpoint(endpoint: string): Promise<boolean> {
    await ensureConnected();
    let removed = inMemorySubscriptions.delete(endpoint);
    if (isMongoConnected()) {
      const res = await PushSubscriptionModel.deleteOne({ endpoint });
      removed = removed || res.deletedCount > 0;
    }
    return removed;
  }
}

export class VapidKeyRepository {
  static async get(): Promise<StoredVapidKeys | null> {
    await ensureConnected();
    if (isMongoConnected()) {
      const doc: any = await VapidKeyModel.findOne({ id: 'default_vapid' }).lean();
      if (doc && doc.publicKey && doc.privateKey) {
        inMemoryVapidKeys = {
          id: 'default_vapid',
          publicKey: doc.publicKey,
          privateKey: doc.privateKey,
          subject: doc.subject || 'mailto:notifications@leaddesk.app',
          createdAt: doc.createdAt || new Date().toISOString(),
        };
        return inMemoryVapidKeys;
      }
    }
    return inMemoryVapidKeys;
  }

  static async save(keys: Omit<StoredVapidKeys, 'id' | 'createdAt'>): Promise<StoredVapidKeys> {
    await ensureConnected();
    const record: StoredVapidKeys = {
      id: 'default_vapid',
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      subject: keys.subject,
      createdAt: new Date().toISOString(),
    };
    if (isMongoConnected()) {
      await VapidKeyModel.findOneAndUpdate(
        { id: 'default_vapid' },
        { $set: record },
        { upsert: true, new: true }
      );
    }
    inMemoryVapidKeys = record;
    return record;
  }
}

export class SentReminderRepository {
  static async hasSent(dedupeKey: string): Promise<boolean> {
    if (inMemorySentReminders.has(dedupeKey)) return true;
    await ensureConnected();
    if (isMongoConnected()) {
      const exists = await SentReminderModel.exists({ dedupeKey });
      if (exists) {
        inMemorySentReminders.add(dedupeKey);
        return true;
      }
    }
    return false;
  }

  static async markSent(dedupeKey: string): Promise<void> {
    inMemorySentReminders.add(dedupeKey);
    await ensureConnected();
    if (isMongoConnected()) {
      try {
        await SentReminderModel.updateOne(
          { dedupeKey },
          { $setOnInsert: { dedupeKey, sentAt: new Date().toISOString() } },
          { upsert: true }
        );
      } catch {
        // Ignore duplicate key race
      }
    }
  }
}
