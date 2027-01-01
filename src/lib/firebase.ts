/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { Lead, Client, AppSettings } from '../types';

type FirebaseAppletConfig = {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
};

// Optional load: bundles firebase-applet-config.json in AI Studio, and safely falls back to {} on Vercel where it is gitignored
const appletConfigModules = import.meta.glob<FirebaseAppletConfig>(
  '../../firebase-applet-config.json',
  { eager: true, import: 'default' }
);
const appletFirebaseConfig: FirebaseAppletConfig =
  appletConfigModules['../../firebase-applet-config.json'] ?? {};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Merge env var overrides (for Vercel deployments) with AI Studio provisioned firebase-applet-config.json
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId || '',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    appletFirebaseConfig.messagingSenderId ||
    '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId || '',
};

const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || appletFirebaseConfig.firestoreDatabaseId;

if (!firebaseConfig.apiKey && typeof window !== 'undefined') {
  console.warn(
    'Firebase configuration is missing. Set VITE_FIREBASE_* environment variables in Vercel Project Settings.'
  );
}

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const db: Firestore = firestoreDatabaseId
  ? getFirestore(app, firestoreDatabaseId)
  : getFirestore(app);
const auth: Auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { app, db, auth };

/**
 * Startup Firestore connectivity check (verifies project/database config early).
 */
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}

/**
 * Structured Firestore error handler required for permission & quota diagnostics.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// =========================================================================
// Google Authentication Helpers (signInWithPopup)
// =========================================================================
export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

// =========================================================================
// Blueprint-Synchronized Sanitization Helpers
// =========================================================================
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_LEAD_STAGES = new Set([
  'New',
  'Contacted',
  'Qualified',
  'Proposal sent',
  'Negotiation',
  'Won',
  'Lost',
]);
const VALID_TEMPS = new Set(['Hot', 'Warm', 'Cold']);
const VALID_CHANNELS = new Set(['WhatsApp', 'Email', 'Call', 'DM']);
const VALID_DELIVERY_STATUS = new Set(['In Progress', 'Delivered', 'Maintenance Only']);

const ensuredProfileUids = new Set<string>();

/**
 * Recursively strips `undefined` values from objects and arrays so Firestore
 * `setDoc`/`updateDoc` never rejects nested arrays (payments, recurringServices, extraWork).
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function sanitizeDocId(raw: string, prefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned && ID_REGEX.test(cleaned) ? cleaned : `${prefix}-${Date.now()}`;
}

function sanitizeNonNegativeNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function sanitizeSettingsMap(settings: Partial<AppSettings>): Record<string, unknown> {
  // Never store SMTP passwords in client-side Firestore profile document
  return stripUndefinedDeep({
    userName: clampStr(settings.userName, 120, 'Creator'),
    userRole: clampStr(settings.userRole, 120),
    userEmail: clampStr(settings.userEmail, 254),
    userPhone: clampStr(settings.userPhone, 40),
    userBio: clampStr(settings.userBio, 300),
    userSignature: clampStr(settings.userSignature, 500),
    instagramHandle: clampStr(settings.instagramHandle, 80),
    tiktokHandle: clampStr(settings.tiktokHandle, 80),
    youtubeHandle: clampStr(settings.youtubeHandle, 120),
    websiteUrl: clampStr(settings.websiteUrl, 250),
    defaultCountryCode: clampStr(settings.defaultCountryCode, 8, 'PK'),
    defaultCurrency: clampStr(settings.defaultCurrency, 10, 'PKR'),
    defaultFollowUpTime: clampStr(settings.defaultFollowUpTime, 10, '10:00'),
    goingColdDays: sanitizeNonNegativeNumber(settings.goingColdDays, 7),
    theme: settings.theme === 'dark' ? 'dark' : 'light',
    reducedMotion: Boolean(settings.reducedMotion),
    pushNotificationsEnabled: settings.pushNotificationsEnabled !== false,
    emailNotificationsEnabled: settings.emailNotificationsEnabled !== false,
    remind2HoursBefore: settings.remind2HoursBefore !== false,
    remind1HourBefore: settings.remind1HourBefore !== false,
    remind10MinBefore: settings.remind10MinBefore !== false,
    remindAtTime: settings.remindAtTime !== false,
    remindOverdue: settings.remindOverdue !== false,
    defaultReminderLanguage:
      settings.defaultReminderLanguage === 'roman_urdu' ? 'roman_urdu' : 'english',
    reminderTemplateEnglish: clampStr(settings.reminderTemplateEnglish, 1500),
    reminderTemplateRomanUrdu: clampStr(settings.reminderTemplateRomanUrdu, 1500),
  });
}

// =========================================================================
// User Profile & Master Gate Initialization
// =========================================================================
export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Creator', 120),
        email: clampStr(user.email || '', 254),
        ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Creator', 120),
        email: clampStr(user.email || '', 254),
        ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    ensuredProfileUids.add(user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

async function ensureMasterProfileReady(uid: string): Promise<void> {
  if (ensuredProfileUids.has(uid)) return;
  if (auth.currentUser && auth.currentUser.uid === uid && auth.currentUser.emailVerified) {
    await ensureUserProfile(auth.currentUser);
  }
}

export async function syncSettingsToFirestore(
  uid: string,
  settings: Partial<AppSettings>
): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  const userPath = `users/${uid}`;
  try {
    await ensureMasterProfileReady(uid);
    await updateDoc(doc(db, 'users', uid), {
      settings: sanitizeSettingsMap(settings),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

// =========================================================================
// Leads Cloud Sync (/users/{uid}/leads/{leadId})
// =========================================================================
function buildLeadPayload(uid: string, lead: Lead, leadId: string) {
  const payload: Record<string, unknown> = {
    id: leadId,
    ownerId: uid,
    fullName: clampStr(lead.fullName || 'New Lead', 160),
    whatsappNumber: clampStr(lead.whatsappNumber || '', 40),
    source: clampStr(lead.source || 'WhatsApp', 40),
    purpose: clampStr(lead.purpose || 'Software project', 80),
    stage: VALID_LEAD_STAGES.has(lead.stage) ? lead.stage : 'New',
    temperature: VALID_TEMPS.has(lead.temperature) ? lead.temperature : 'Warm',
    estimatedValue: sanitizeNonNegativeNumber(lead.estimatedValue, 0),
    currency: clampStr(lead.currency || 'PKR', 10),
    summary: clampStr(lead.summary || '', 4000),
    followUpChannel: VALID_CHANNELS.has(lead.followUpChannel) ? lead.followUpChannel : 'WhatsApp',
    followUpCount: sanitizeNonNegativeNumber(lead.followUpCount, 0),
    avatarColor: clampStr(lead.avatarColor || 'mint', 32),
    archived: Boolean(lead.archived),
    tags: Array.isArray(lead.tags)
      ? lead.tags.slice(0, 15).map(t => clampStr(String(t), 64))
      : [],
    interactions: stripUndefinedDeep(
      Array.isArray(lead.interactions) ? lead.interactions.slice(-100) : []
    ),
    meta: {
      altPhone: clampStr(lead.altPhone, 40),
      instagramHandle: clampStr(lead.instagramHandle, 80),
      tiktokHandle: clampStr(lead.tiktokHandle, 80),
      city: clampStr(lead.city, 80),
      country: clampStr(lead.country, 80),
      sourceDetail: clampStr(lead.sourceDetail, 300),
      referredBy: clampStr(lead.referredBy, 120),
      interestedIn: clampStr(lead.interestedIn, 200),
      deadline: clampStr(lead.deadline, 64),
      lostReason: clampStr(lead.lostReason, 300),
      wonValue: sanitizeNonNegativeNumber(lead.wonValue, 0),
      closedAt: clampStr(lead.closedAt, 64),
      followUpNote: clampStr(lead.followUpNote, 500),
      reminder: clampStr(lead.reminder, 32),
    },
  };

  if (lead.email) payload.email = clampStr(lead.email, 254);
  if (lead.company) payload.company = clampStr(lead.company, 160);
  if (lead.nextFollowUpAt) payload.nextFollowUpAt = clampStr(lead.nextFollowUpAt, 64);
  if (lead.lastContactedAt) payload.lastContactedAt = clampStr(lead.lastContactedAt, 64);
  if (lead.firstContactAt) payload.firstContactAt = clampStr(lead.firstContactAt, 64);

  return stripUndefinedDeep(payload);
}

export async function saveLeadToFirestore(uid: string, lead: Lead): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  const leadId = sanitizeDocId(lead.id, 'lead');
  const leadPath = `users/${uid}/leads/${leadId}`;
  const ref = doc(db, 'users', uid, 'leads', leadId);

  try {
    await ensureMasterProfileReady(uid);
    const snap = await getDoc(ref);
    const data = buildLeadPayload(uid, lead, leadId);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _id, ownerId: _ownerId, ...mutableFields } = data;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, leadPath);
  }
}

export async function deleteLeadFromFirestore(uid: string, leadId: string): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  const cleanId = sanitizeDocId(leadId, 'lead');
  const leadPath = `users/${uid}/leads/${cleanId}`;
  try {
    await ensureMasterProfileReady(uid);
    await deleteDoc(doc(db, 'users', uid, 'leads', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, leadPath);
  }
}

// =========================================================================
// Clients Cloud Sync (/users/{uid}/clients/{clientId})
// =========================================================================
function buildClientPayload(uid: string, client: Client, clientId: string) {
  const payload: Record<string, unknown> = {
    id: clientId,
    ownerId: uid,
    fullName: clampStr(client.fullName || 'Client', 160),
    phoneNumber: clampStr(client.phoneNumber || '', 40),
    softwareName: clampStr(client.softwareName || '', 160),
    softwarePurpose: clampStr(client.softwarePurpose || '', 500),
    notes: clampStr(client.notes || '', 4000),
    deliveryStatus: VALID_DELIVERY_STATUS.has(client.deliveryStatus)
      ? client.deliveryStatus
      : 'In Progress',
    currency: clampStr(client.currency || 'PKR', 10),
    hasProjectCredit: Boolean(client.hasProjectCredit),
    totalProjectAmount: sanitizeNonNegativeNumber(client.totalProjectAmount, 0),
    payments: stripUndefinedDeep(
      Array.isArray(client.payments) ? client.payments.slice(-200) : []
    ),
    recurringServices: stripUndefinedDeep(
      Array.isArray(client.recurringServices) ? client.recurringServices.slice(0, 50) : []
    ),
    extraWork: stripUndefinedDeep(
      Array.isArray(client.extraWork) ? client.extraWork.slice(-200) : []
    ),
    avatarColor: clampStr(client.avatarColor || 'mint', 32),
    archived: Boolean(client.archived),
  };

  if (client.leadId) payload.leadId = clampStr(client.leadId, 128);
  if (client.email) payload.email = clampStr(client.email, 254);
  if (client.company) payload.company = clampStr(client.company, 160);
  if (client.deliveredAt) payload.deliveredAt = clampStr(client.deliveredAt, 64);
  if (client.creditDueDate) payload.creditDueDate = clampStr(client.creditDueDate, 64);

  return stripUndefinedDeep(payload);
}

export async function saveClientToFirestore(uid: string, client: Client): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  const clientId = sanitizeDocId(client.id, 'client');
  const clientPath = `users/${uid}/clients/${clientId}`;
  const ref = doc(db, 'users', uid, 'clients', clientId);

  try {
    await ensureMasterProfileReady(uid);
    const snap = await getDoc(ref);
    const data = buildClientPayload(uid, client, clientId);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _id, ownerId: _ownerId, ...mutableFields } = data;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, clientPath);
  }
}

export async function deleteClientFromFirestore(uid: string, clientId: string): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  const cleanId = sanitizeDocId(clientId, 'client');
  const clientPath = `users/${uid}/clients/${cleanId}`;
  try {
    await ensureMasterProfileReady(uid);
    await deleteDoc(doc(db, 'users', uid, 'clients', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, clientPath);
  }
}

// =========================================================================
// Load User CRM Workspace from Firestore (Bounded Queries)
// =========================================================================
export async function fetchUserDataFromFirestore(uid: string): Promise<{
  leads: Lead[];
  clients: Client[];
  settings?: Partial<AppSettings>;
}> {
  if (!uid || !auth.currentUser?.emailVerified) {
    return { leads: [], clients: [] };
  }

  let settings: Partial<AppSettings> | undefined;
  const userPath = `users/${uid}`;
  try {
    await ensureMasterProfileReady(uid);
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      if (data?.settings && typeof data.settings === 'object') {
        settings = data.settings as Partial<AppSettings>;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const leadsPath = `users/${uid}/leads`;
  const leads: Lead[] = [];
  try {
    const leadsQuery = query(
      collection(db, 'users', uid, 'leads'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(leadsQuery);
    snap.forEach(docSnap => {
      const d = docSnap.data();
      const meta = (d.meta && typeof d.meta === 'object' ? d.meta : {}) as Record<string, any>;
      leads.push({
        id: d.id || docSnap.id,
        fullName: d.fullName || '',
        whatsappNumber: d.whatsappNumber || '',
        altPhone: meta.altPhone || undefined,
        email: d.email || undefined,
        instagramHandle: meta.instagramHandle || undefined,
        tiktokHandle: meta.tiktokHandle || undefined,
        company: d.company || undefined,
        city: meta.city || undefined,
        country: meta.country || undefined,
        source: d.source || 'WhatsApp',
        sourceDetail: meta.sourceDetail || undefined,
        referredBy: meta.referredBy || undefined,
        firstContactAt: d.firstContactAt || new Date().toISOString(),
        purpose: d.purpose || 'Software project',
        interestedIn: meta.interestedIn || undefined,
        estimatedValue: typeof d.estimatedValue === 'number' ? d.estimatedValue : 0,
        currency: d.currency || 'PKR',
        deadline: meta.deadline || undefined,
        summary: d.summary || '',
        interactions: Array.isArray(d.interactions) ? d.interactions : [],
        stage: d.stage || 'New',
        temperature: d.temperature || 'Warm',
        lostReason: meta.lostReason || undefined,
        wonValue: typeof meta.wonValue === 'number' && meta.wonValue > 0 ? meta.wonValue : undefined,
        closedAt: meta.closedAt || undefined,
        nextFollowUpAt: d.nextFollowUpAt || undefined,
        followUpChannel: d.followUpChannel || 'WhatsApp',
        followUpNote: meta.followUpNote || undefined,
        reminder: meta.reminder || 'at_time',
        lastContactedAt: d.lastContactedAt || new Date().toISOString(),
        followUpCount: typeof d.followUpCount === 'number' ? d.followUpCount : 0,
        tags: Array.isArray(d.tags) ? d.tags : [],
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
        archived: Boolean(d.archived),
        avatarColor: d.avatarColor || 'mint',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, leadsPath);
  }

  const clientsPath = `users/${uid}/clients`;
  const clients: Client[] = [];
  try {
    const clientsQuery = query(
      collection(db, 'users', uid, 'clients'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(clientsQuery);
    snap.forEach(docSnap => {
      const d = docSnap.data();
      clients.push({
        id: d.id || docSnap.id,
        leadId: d.leadId || undefined,
        fullName: d.fullName || '',
        phoneNumber: d.phoneNumber || '',
        email: d.email || undefined,
        company: d.company || undefined,
        softwareName: d.softwareName || '',
        softwarePurpose: d.softwarePurpose || '',
        notes: d.notes || '',
        deliveryStatus: d.deliveryStatus || 'In Progress',
        deliveredAt: d.deliveredAt || undefined,
        currency: d.currency || 'PKR',
        hasProjectCredit: Boolean(d.hasProjectCredit),
        totalProjectAmount: typeof d.totalProjectAmount === 'number' ? d.totalProjectAmount : 0,
        creditDueDate: d.creditDueDate || undefined,
        payments: Array.isArray(d.payments) ? d.payments : [],
        recurringServices: Array.isArray(d.recurringServices) ? d.recurringServices : [],
        extraWork: Array.isArray(d.extraWork) ? d.extraWork : [],
        avatarColor: d.avatarColor || 'mint',
        archived: Boolean(d.archived),
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, clientsPath);
  }

  return { leads, clients, settings };
}

// =========================================================================
// Push Subscriptions & Immutable Notification Logs
// =========================================================================
export async function savePushSubscriptionToFirestore(subscriptionData: {
  endpoint?: string;
  userAgent?: string;
  token?: string;
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) {
    return false;
  }

  const id = sanitizeDocId(`sub-${Date.now()}`, 'sub');
  const subPath = `users/${uid}/notification_subscriptions/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notification_subscriptions', id), {
      id,
      ownerId: uid,
      endpoint: clampStr(subscriptionData.endpoint || '', 1000),
      userAgent: clampStr(
        subscriptionData.userAgent || (typeof navigator !== 'undefined' ? navigator.userAgent : ''),
        500
      ),
      ...(subscriptionData.token ? { token: clampStr(subscriptionData.token, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, subPath);
  }
}

export async function logNotificationToFirestore(log: {
  leadId: string;
  leadName: string;
  title: string;
  body: string;
  reminderStage: '2h_before' | '1h_before' | '10m_before' | 'at_time' | 'overdue';
  channel: 'push' | 'email' | 'both';
  emailRecipient?: string;
  status: 'sent' | 'pending' | 'failed';
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) {
    return false;
  }

  const logId = sanitizeDocId(`log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`, 'log');
  const logPath = `users/${uid}/notification_logs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notification_logs', logId), {
      id: logId,
      ownerId: uid,
      leadId: clampStr(log.leadId, 128),
      leadName: clampStr(log.leadName, 160),
      title: clampStr(log.title, 200),
      body: clampStr(log.body, 1000),
      reminderStage: log.reminderStage,
      channel: log.channel,
      ...(log.emailRecipient ? { emailRecipient: clampStr(log.emailRecipient, 254) } : {}),
      status: log.status,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }
}
