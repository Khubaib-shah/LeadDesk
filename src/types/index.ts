/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type LeadSource =
  | 'WhatsApp'
  | 'TikTok'
  | 'Instagram'
  | 'YouTube'
  | 'LinkedIn'
  | 'X'
  | 'Facebook'
  | 'Email'
  | 'Referral'
  | 'Website'
  | 'Other';

export type LeadPurpose =
  | 'Software project'
  | 'Consultation or mentoring'
  | 'Course or coaching'
  | 'Collaboration or sponsorship'
  | 'Job or hiring'
  | 'Question or support'
  | 'Other';

export type LeadStage =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal sent'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export type LeadTemperature = 'Hot' | 'Warm' | 'Cold';

export type FollowUpChannel = 'WhatsApp' | 'Email' | 'Call' | 'DM';

export type InteractionType = 'WhatsApp' | 'Email' | 'Call' | 'Meeting' | 'Note';

export interface Interaction {
  id: string;
  type: InteractionType;
  text: string;
  timestamp: string;
  channel?: string;
}

export interface Lead {
  id: string;
  fullName: string;
  whatsappNumber: string; // E.164 formatted (+1234567890)
  altPhone?: string;
  email?: string;
  instagramHandle?: string;
  tiktokHandle?: string;
  company?: string;
  city?: string;
  country?: string;

  // Origin
  source: LeadSource;
  sourceDetail?: string; // Video title, reel URL, post topic
  referredBy?: string;
  firstContactAt: string; // ISO string

  // Intent
  purpose: LeadPurpose;
  interestedIn?: string;
  estimatedValue?: number;
  currency: string;
  deadline?: string;

  // Conversation
  summary: string;
  interactions: Interaction[];

  // Pipeline
  stage: LeadStage;
  temperature: LeadTemperature;
  lostReason?: string;
  wonValue?: number;
  closedAt?: string;

  // Follow-up
  nextFollowUpAt?: string; // ISO string
  followUpChannel: FollowUpChannel;
  followUpNote?: string;
  reminder?: 'at_time' | '1h_before' | '1d_before';
  lastContactedAt: string; // ISO string
  followUpCount: number;

  // Meta
  tags: string[];
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  avatarColor: string;
}

export interface LeadTemplate {
  id: string;
  title: string;
  category: 'first_reply' | 'follow_up' | 'proposal' | 'nudge' | 'thank_you' | 'close';
  channel: 'WhatsApp' | 'Email';
  subject?: string;
  body: string; // Contains {{first_name}}, {{purpose}}, {{my_name}}, {{topic}}
}

export interface AppSettings {
  userName: string;
  userRole?: string;
  userEmail?: string;
  userPhone?: string;
  userBio?: string;
  userSignature: string;
  instagramHandle?: string;
  tiktokHandle?: string;
  youtubeHandle?: string;
  websiteUrl?: string;
  defaultCountryCode: string;
  defaultCurrency: string;
  defaultFollowUpTime: string; // e.g. "10:00"
  cadenceDays: number[]; // e.g. [2, 5, 10]
  goingColdDays: number; // default 7
  theme: 'light' | 'dark';
  reducedMotion?: boolean;
  lastBackupAt?: string;

  // Push & Email Notification Settings
  pushNotificationsEnabled?: boolean;
  emailNotificationsEnabled?: boolean;
  remind2HoursBefore?: boolean;
  remind1HourBefore?: boolean;
  remind10MinBefore?: boolean;
  remindAtTime?: boolean;
  remindOverdue?: boolean;

  // Dynamic Custom SMTP Server Configuration
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpSecure?: boolean;
  smtpFromEmail?: string;
  smtpFromName?: string;

  // Custom WhatsApp Payment Reminder Templates (English & Roman Urdu)
  defaultReminderLanguage?: ReminderLanguage;
  reminderTemplateEnglish?: string;
  reminderTemplateRomanUrdu?: string;
}

export type ReminderLanguage = 'english' | 'roman_urdu';

export type ViewTab = 'HOME' | 'LEADS' | 'CLIENTS' | 'PIPELINE' | 'FOLLOW-UPS' | 'ANALYTICS';

export type RailFilter =
  | 'ALL'
  | 'DUE_TODAY'
  | 'HOT'
  | 'WHATSAPP'
  | 'INSTAGRAM'
  | 'TIKTOK'
  | 'WON';

export type DeliveryStatus = 'In Progress' | 'Delivered' | 'Maintenance Only';

export type PaymentType =
  | 'down_payment'
  | 'partial_payment'
  | 'full_settlement'
  | 'recurring_hosting'
  | 'recurring_maintenance'
  | 'recurring_other'
  | 'maintenance_work';

export type WorkCategory =
  | 'Bug Fix'
  | 'Repair'
  | 'Enhancement'
  | 'Feature Update'
  | 'Maintenance'
  | 'Other';

export type WorkPaymentStatus = 'Unpaid' | 'Paid';

export interface ClientWorkItem {
  id: string;
  title: string;
  category: WorkCategory;
  description?: string;
  amount: number;
  date: string; // ISO date string
  status: WorkPaymentStatus;
  paidAt?: string;
  paymentId?: string;
}

export type PaymentMethod =
  | 'Bank Transfer'
  | 'JazzCash'
  | 'EasyPaisa'
  | 'Cash'
  | 'Wise'
  | 'Payoneer'
  | 'Stripe'
  | 'Other';

export type RecurringCategory =
  | 'Hosting'
  | 'Maintenance'
  | 'Hosting + Maintenance'
  | 'Domain & SSL'
  | 'Retainer';

export type BillingCycle = 'Monthly' | 'Quarterly' | 'Yearly';

export type ServiceStatus = 'Active' | 'Paused' | 'Expired';

export interface ClientPayment {
  id: string;
  amount: number;
  date: string; // ISO date string
  type: PaymentType;
  method: PaymentMethod;
  serviceId?: string;
  note?: string;
}

export interface RecurringService {
  id: string;
  title: string;
  category: RecurringCategory;
  amount: number;
  billingCycle: BillingCycle;
  startDate: string; // ISO date string
  nextDueDate: string; // ISO date string
  subscriptionEndDate: string; // ISO date string
  lastPaidAt?: string; // ISO date string
  status: ServiceStatus;
  notes?: string;
}

export interface Client {
  id: string;
  leadId?: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  company?: string;

  // Software & Delivery Details
  softwareName: string;
  softwarePurpose: string;
  notes: string;
  deliveryStatus: DeliveryStatus;
  deliveredAt?: string;

  // Project Price & Credit Recovery
  currency: string;
  hasProjectCredit: boolean;
  totalProjectAmount: number;
  creditDueDate?: string;

  // Editable & Deletable Sub-Records
  payments: ClientPayment[];
  recurringServices: RecurringService[];
  extraWork?: ClientWorkItem[];

  // Meta
  avatarColor: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

