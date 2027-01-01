/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mongoose, { Schema, Document } from 'mongoose';
import { AppSettings } from '../leads/lead.types';
import { isMongoConnected } from '../../config/db';
import { MOCK_SETTINGS } from '../../data/mockData';

export interface SettingsDocument extends Document, AppSettings {
  id: string;
}

export const settingsMongooseSchema = new Schema<SettingsDocument>(
  {
    id: { type: String, default: 'app_settings', unique: true },
    userName: { type: String, default: 'Creator' },
    userRole: { type: String, default: 'Software Engineer & Creator' },
    userEmail: { type: String, default: '' },
    userPhone: { type: String, default: '' },
    userBio: { type: String, default: 'Building and shipping projects.' },
    userSignature: { type: String, default: 'Best regards,\nCreator' },
    instagramHandle: { type: String, default: '' },
    tiktokHandle: { type: String, default: '' },
    youtubeHandle: { type: String, default: '' },
    websiteUrl: { type: String, default: '' },
    defaultCountryCode: { type: String, default: 'PK' },
    defaultCurrency: { type: String, default: 'PKR' },
    defaultFollowUpTime: { type: String, default: '10:00' },
    cadenceDays: { type: [Number], default: [2, 5, 10] },
    goingColdDays: { type: Number, default: 7 },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    reducedMotion: { type: Boolean, default: false },
    pushNotificationsEnabled: { type: Boolean, default: true },
    emailNotificationsEnabled: { type: Boolean, default: true },
    remind2HoursBefore: { type: Boolean, default: true },
    remind1HourBefore: { type: Boolean, default: true },
    remind10MinBefore: { type: Boolean, default: true },
    remindAtTime: { type: Boolean, default: true },
    remindOverdue: { type: Boolean, default: true },

    // Custom Dynamic SMTP Settings
    smtpHost: { type: String, default: '' },
    smtpPort: { type: Number, default: 587 },
    smtpUser: { type: String, default: '' },
    smtpPass: { type: String, default: '' },
    smtpSecure: { type: Boolean, default: false },
    smtpFromEmail: { type: String, default: '' },
    smtpFromName: { type: String, default: 'LeadDesk CRM' },

    // Custom WhatsApp Payment Reminder Templates
    defaultReminderLanguage: { type: String, enum: ['english', 'roman_urdu'], default: 'english' },
    reminderTemplateEnglish: { type: String, default: '' },
    reminderTemplateRomanUrdu: { type: String, default: '' },
  },
  {
    timestamps: true,
    strict: false,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        delete (ret as Record<string, unknown>)._id;
        delete (ret as Record<string, unknown>).__v;
        return ret;
      },
    },
  }
);

export const SettingsModel =
  mongoose.models.Settings || mongoose.model<SettingsDocument>('Settings', settingsMongooseSchema);

// In-Memory Fallback
let inMemorySettings: AppSettings = { ...MOCK_SETTINGS };

const normalizeSettings = (doc: any): AppSettings => ({
  userName: doc.userName || 'Creator',
  userRole: doc.userRole || '',
  userEmail: doc.userEmail || '',
  userPhone: doc.userPhone || '',
  userBio: doc.userBio || '',
  userSignature: doc.userSignature || '',
  instagramHandle: doc.instagramHandle || '',
  tiktokHandle: doc.tiktokHandle || '',
  youtubeHandle: doc.youtubeHandle || '',
  websiteUrl: doc.websiteUrl || '',
  defaultCountryCode: doc.defaultCountryCode || 'PK',
  defaultCurrency: doc.defaultCurrency || 'PKR',
  defaultFollowUpTime: doc.defaultFollowUpTime || '10:00',
  cadenceDays: doc.cadenceDays || [2, 5, 10],
  goingColdDays: doc.goingColdDays || 7,
  theme: doc.theme || 'light',
  reducedMotion: doc.reducedMotion || false,
  pushNotificationsEnabled: doc.pushNotificationsEnabled ?? true,
  emailNotificationsEnabled: doc.emailNotificationsEnabled ?? true,
  remind2HoursBefore: doc.remind2HoursBefore ?? true,
  remind1HourBefore: doc.remind1HourBefore ?? true,
  remind10MinBefore: doc.remind10MinBefore ?? true,
  remindAtTime: doc.remindAtTime ?? true,
  remindOverdue: doc.remindOverdue ?? true,
  smtpHost: doc.smtpHost || '',
  smtpPort: doc.smtpPort || 587,
  smtpUser: doc.smtpUser || '',
  smtpPass: doc.smtpPass || '',
  smtpSecure: Boolean(doc.smtpSecure),
  smtpFromEmail: doc.smtpFromEmail || '',
  smtpFromName: doc.smtpFromName || 'LeadDesk CRM',
  defaultReminderLanguage: doc.defaultReminderLanguage === 'roman_urdu' ? 'roman_urdu' : 'english',
  reminderTemplateEnglish: doc.reminderTemplateEnglish || '',
  reminderTemplateRomanUrdu: doc.reminderTemplateRomanUrdu || '',
});

export class SettingsRepository {
  static async get(): Promise<AppSettings> {
    if (isMongoConnected()) {
      const doc = await SettingsModel.findOne({ id: 'app_settings' }).lean();
      if (doc) {
        return normalizeSettings(doc);
      }
    }
    return { ...inMemorySettings };
  }

  static async update(updates: Partial<AppSettings>): Promise<AppSettings> {
    if (isMongoConnected()) {
      const updated = await SettingsModel.findOneAndUpdate(
        { id: 'app_settings' },
        { $set: updates },
        { new: true, upsert: true }
      ).lean();
      return normalizeSettings(updated);
    }
    inMemorySettings = { ...inMemorySettings, ...updates };
    return { ...inMemorySettings };
  }
}
