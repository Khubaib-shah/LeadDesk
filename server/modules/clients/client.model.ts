/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mongoose, { Schema, Document } from 'mongoose';
import {
  Client,
  ClientPayment,
  RecurringService,
  ClientWorkItem,
  BillingCycle,
} from './client.types';
import { isMongoConnected } from '../../config/db';

const ClientPaymentSchema = new Schema<ClientPayment>(
  {
    id: { type: String, required: true },
    amount: { type: Number, required: true },
    date: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'down_payment',
        'partial_payment',
        'full_settlement',
        'recurring_hosting',
        'recurring_maintenance',
        'recurring_other',
        'maintenance_work',
      ],
      default: 'partial_payment',
    },
    method: {
      type: String,
      enum: ['Bank Transfer', 'JazzCash', 'EasyPaisa', 'Cash', 'Wise', 'Payoneer', 'Stripe', 'Other'],
      default: 'Bank Transfer',
    },
    serviceId: { type: String },
    note: { type: String },
  },
  { _id: false }
);

const RecurringServiceSchema = new Schema<RecurringService>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    category: {
      type: String,
      enum: ['Hosting', 'Maintenance', 'Hosting + Maintenance', 'Domain & SSL', 'Retainer'],
      default: 'Hosting',
    },
    amount: { type: Number, required: true },
    billingCycle: {
      type: String,
      enum: ['Monthly', 'Quarterly', 'Yearly'],
      default: 'Monthly',
    },
    startDate: { type: String, required: true },
    nextDueDate: { type: String, required: true },
    subscriptionEndDate: { type: String, required: true },
    lastPaidAt: { type: String },
    status: {
      type: String,
      enum: ['Active', 'Paused', 'Expired'],
      default: 'Active',
    },
    notes: { type: String },
  },
  { _id: false }
);

const ClientWorkItemSchema = new Schema<ClientWorkItem>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    category: {
      type: String,
      enum: ['Bug Fix', 'Repair', 'Enhancement', 'Feature Update', 'Maintenance', 'Other'],
      default: 'Bug Fix',
    },
    description: { type: String },
    amount: { type: Number, required: true },
    date: { type: String, required: true },
    status: {
      type: String,
      enum: ['Unpaid', 'Paid'],
      default: 'Unpaid',
    },
    paidAt: { type: String },
    paymentId: { type: String },
  },
  { _id: false }
);

export interface ClientDocument extends Document, Omit<Client, 'id'> {
  id: string;
}

export const clientMongooseSchema = new Schema<ClientDocument>(
  {
    id: { type: String, index: true },
    leadId: { type: String, index: true },
    fullName: { type: String, required: true },
    phoneNumber: { type: String, default: '' },
    email: { type: String },
    company: { type: String },

    softwareName: { type: String, default: '' },
    softwarePurpose: { type: String, default: '' },
    notes: { type: String, default: '' },
    deliveryStatus: {
      type: String,
      enum: ['In Progress', 'Delivered', 'Maintenance Only'],
      default: 'In Progress',
    },
    deliveredAt: { type: String },

    currency: { type: String, default: 'PKR' },
    hasProjectCredit: { type: Boolean, default: false },
    totalProjectAmount: { type: Number, default: 0 },
    creditDueDate: { type: String },

    payments: { type: [ClientPaymentSchema], default: [] },
    recurringServices: { type: [RecurringServiceSchema], default: [] },
    extraWork: { type: [ClientWorkItemSchema], default: [] },

    avatarColor: { type: String, default: 'sky' },
    archived: { type: Boolean, default: false, index: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  {
    timestamps: false,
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

export const ClientModel =
  mongoose.models.Client || mongoose.model<ClientDocument>('Client', clientMongooseSchema);

const AVATAR_COLORS = ['lavender', 'sky', 'mint', 'peach', 'butter', 'rose'];

// In-Memory Fallback Store
let inMemoryClients: Client[] = [];

const normalizeClientDoc = (d: any): Client => ({
  ...d,
  id: d.id || d._id?.toString() || `client-${Date.now()}`,
  leadId: d.leadId,
  fullName: d.fullName || 'Unnamed Client',
  phoneNumber: d.phoneNumber || '',
  email: d.email,
  company: d.company,
  softwareName: d.softwareName || '',
  softwarePurpose: d.softwarePurpose || '',
  notes: d.notes || '',
  deliveryStatus: d.deliveryStatus || 'In Progress',
  deliveredAt: d.deliveredAt,
  currency: d.currency || 'PKR',
  hasProjectCredit: Boolean(d.hasProjectCredit),
  totalProjectAmount: Number(d.totalProjectAmount || 0),
  creditDueDate: d.creditDueDate,
  payments: Array.isArray(d.payments) ? d.payments : [],
  recurringServices: Array.isArray(d.recurringServices) ? d.recurringServices : [],
  extraWork: Array.isArray(d.extraWork) ? d.extraWork : [],
  avatarColor: d.avatarColor || 'sky',
  archived: Boolean(d.archived),
  createdAt: d.createdAt || new Date().toISOString(),
  updatedAt: d.updatedAt || new Date().toISOString(),
});

const ensureConnected = async () => {
  if (!isMongoConnected() && process.env.MONGODB_URI) {
    const { connectDatabase } = await import('../../config/db');
    await connectDatabase();
  }
};

const advanceDateByCycle = (dateStr: string, cycle: BillingCycle, cycles = 1): string => {
  const base = dateStr ? new Date(dateStr) : new Date();
  const safe = isNaN(base.getTime()) ? new Date() : base;
  const count = Math.max(1, Math.min(60, Math.round(cycles || 1)));
  const next = new Date(safe);
  if (cycle === 'Monthly') {
    next.setMonth(next.getMonth() + count);
  } else if (cycle === 'Quarterly') {
    next.setMonth(next.getMonth() + 3 * count);
  } else if (cycle === 'Yearly') {
    next.setFullYear(next.getFullYear() + count);
  }
  return next.toISOString();
};

export class ClientRepository {
  static async getAll(): Promise<Client[]> {
    await ensureConnected();
    if (isMongoConnected()) {
      const docs = await ClientModel.find().lean();
      const normalized = docs.map(normalizeClientDoc);
      inMemoryClients = [...normalized];
      return normalized;
    }
    return [...inMemoryClients];
  }

  static async getById(id: string): Promise<Client | null> {
    await ensureConnected();
    if (isMongoConnected()) {
      const query = mongoose.Types.ObjectId.isValid(id)
        ? { $or: [{ id }, { _id: id }] }
        : { id };
      const doc = await ClientModel.findOne(query).lean();
      if (!doc) return null;
      return normalizeClientDoc(doc);
    }
    const found = inMemoryClients.find(c => c.id === id);
    return found ? { ...found } : null;
  }

  static async create(data: Partial<Client>): Promise<Client> {
    await ensureConnected();
    const now = new Date().toISOString();
    const id = data.id || `client-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const newClient: Client = {
      id,
      leadId: data.leadId,
      fullName: data.fullName || 'Unnamed Client',
      phoneNumber: data.phoneNumber || '',
      email: data.email,
      company: data.company,
      softwareName: data.softwareName || '',
      softwarePurpose: data.softwarePurpose || '',
      notes: data.notes || '',
      deliveryStatus: data.deliveryStatus || 'In Progress',
      deliveredAt: data.deliveredAt,
      currency: data.currency || 'PKR',
      hasProjectCredit: Boolean(data.hasProjectCredit),
      totalProjectAmount: Number(data.totalProjectAmount || 0),
      creditDueDate: data.creditDueDate,
      payments: Array.isArray(data.payments)
        ? data.payments.map((p, idx) => ({
            ...p,
            id: p.id || `pay-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(p.amount),
            date: p.date || now,
          }))
        : [],
      recurringServices: Array.isArray(data.recurringServices)
        ? data.recurringServices.map((s, idx) => ({
            ...s,
            id: s.id || `srv-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(s.amount),
            startDate: s.startDate || now,
          }))
        : [],
      extraWork: Array.isArray(data.extraWork)
        ? data.extraWork.map((w, idx) => ({
            ...w,
            id: w.id || `wrk-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(w.amount || 0),
            date: w.date || now,
            status: w.status === 'Paid' ? 'Paid' : 'Unpaid',
          }))
        : [],
      avatarColor: data.avatarColor || randomColor,
      archived: Boolean(data.archived),
      createdAt: data.createdAt || now,
      updatedAt: now,
    };

    if (isMongoConnected()) {
      await ClientModel.findOneAndUpdate(
        { id: newClient.id },
        { $set: newClient },
        { upsert: true, new: true }
      );
    }

    inMemoryClients = [newClient, ...inMemoryClients.filter(c => c.id !== newClient.id)];
    return newClient;
  }

  static async update(id: string, updates: Partial<Client>): Promise<Client | null> {
    await ensureConnected();
    const updatedAt = new Date().toISOString();
    const cleanUpdates = { ...updates, updatedAt };

    if (isMongoConnected()) {
      const query = mongoose.Types.ObjectId.isValid(id)
        ? { $or: [{ id }, { _id: id }] }
        : { id };
      const updated = await ClientModel.findOneAndUpdate(
        query,
        { $set: cleanUpdates },
        { new: true }
      ).lean();
      if (updated) {
        const normalized = normalizeClientDoc(updated);
        inMemoryClients = inMemoryClients.map(c => (c.id === id ? normalized : c));
        return normalized;
      }
      return null;
    }

    const idx = inMemoryClients.findIndex(c => c.id === id);
    if (idx === -1) return null;
    inMemoryClients[idx] = { ...inMemoryClients[idx], ...cleanUpdates };
    return { ...inMemoryClients[idx] };
  }

  static async delete(id: string): Promise<boolean> {
    await ensureConnected();
    let deleted = false;
    if (isMongoConnected()) {
      const query = mongoose.Types.ObjectId.isValid(id)
        ? { $or: [{ id }, { _id: id }] }
        : { id };
      const res = await ClientModel.deleteOne(query);
      deleted = res.deletedCount > 0;
    }
    const lenBefore = inMemoryClients.length;
    inMemoryClients = inMemoryClients.filter(c => c.id !== id);
    return deleted || inMemoryClients.length < lenBefore;
  }

  // Payments CRUD
  static async addPayment(clientId: string, payment: Omit<ClientPayment, 'id'>): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const newPayment: ClientPayment = {
      id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      amount: Number(payment.amount),
      date: payment.date || new Date().toISOString(),
      type: payment.type || 'partial_payment',
      method: payment.method || 'Bank Transfer',
      serviceId: payment.serviceId,
      note: payment.note,
    };

    return this.update(clientId, {
      payments: [newPayment, ...client.payments],
    });
  }

  static async updatePayment(
    clientId: string,
    paymentId: string,
    updates: Partial<ClientPayment>
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const nextPayments = client.payments.map(p =>
      p.id === paymentId
        ? {
            ...p,
            ...updates,
            amount: updates.amount !== undefined ? Number(updates.amount) : p.amount,
          }
        : p
    );

    return this.update(clientId, { payments: nextPayments });
  }

  static async deletePayment(clientId: string, paymentId: string): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const nextPayments = client.payments.filter(p => p.id !== paymentId);
    return this.update(clientId, { payments: nextPayments });
  }

  // Recurring Services CRUD
  static async addService(
    clientId: string,
    service: Omit<RecurringService, 'id'>
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const now = new Date().toISOString();
    const newService: RecurringService = {
      id: `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: service.title,
      category: service.category || 'Hosting',
      amount: Number(service.amount),
      billingCycle: service.billingCycle || 'Monthly',
      startDate: service.startDate || now,
      nextDueDate: service.nextDueDate || advanceDateByCycle(now, service.billingCycle || 'Monthly'),
      subscriptionEndDate:
        service.subscriptionEndDate ||
        service.nextDueDate ||
        advanceDateByCycle(now, service.billingCycle || 'Monthly'),
      status: service.status || 'Active',
      notes: service.notes,
    };

    return this.update(clientId, {
      recurringServices: [...client.recurringServices, newService],
    });
  }

  static async updateService(
    clientId: string,
    serviceId: string,
    updates: Partial<RecurringService>
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const nextServices = client.recurringServices.map(s =>
      s.id === serviceId
        ? {
            ...s,
            ...updates,
            amount: updates.amount !== undefined ? Number(updates.amount) : s.amount,
          }
        : s
    );

    return this.update(clientId, { recurringServices: nextServices });
  }

  static async deleteService(clientId: string, serviceId: string): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const nextServices = client.recurringServices.filter(s => s.id !== serviceId);
    return this.update(clientId, { recurringServices: nextServices });
  }

  static async collectServicePayment(
    clientId: string,
    serviceId: string,
    options?: {
      amount?: number;
      method?: ClientPayment['method'];
      date?: string;
      note?: string;
      cycles?: number;
    }
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const service = client.recurringServices.find(s => s.id === serviceId);
    if (!service) return null;

    const safeCycles = Math.max(1, Math.min(60, Math.round(options?.cycles ?? 1)));
    const paidAt = options?.date || new Date().toISOString();

    const paymentType =
      service.category === 'Hosting'
        ? 'recurring_hosting'
        : service.category === 'Maintenance'
        ? 'recurring_maintenance'
        : 'recurring_other';

    const newPayment: ClientPayment = {
      id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      amount:
        options?.amount !== undefined ? Number(options.amount) : service.amount * safeCycles,
      date: paidAt,
      type: paymentType,
      method: options?.method || 'Bank Transfer',
      serviceId: service.id,
      note:
        options?.note ||
        (safeCycles > 1
          ? `${service.title} - ${safeCycles}x ${service.billingCycle} renewal`
          : `${service.title} - ${service.billingCycle} renewal`),
    };

    const nextDueDate = advanceDateByCycle(service.nextDueDate, service.billingCycle, safeCycles);
    const subscriptionEndDate = advanceDateByCycle(
      service.subscriptionEndDate || service.nextDueDate,
      service.billingCycle,
      safeCycles
    );

    const nextServices = client.recurringServices.map(s =>
      s.id === serviceId
        ? {
            ...s,
            lastPaidAt: paidAt,
            nextDueDate,
            subscriptionEndDate,
            status: 'Active' as const,
          }
        : s
    );

    return this.update(clientId, {
      payments: [newPayment, ...client.payments],
      recurringServices: nextServices,
    });
  }

  // Extra Maintenance / Bug Fix / Repair Work Items CRUD
  static async addWorkItem(
    clientId: string,
    item: Omit<ClientWorkItem, 'id'>
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const now = new Date().toISOString();
    const status = item.status === 'Paid' ? 'Paid' : 'Unpaid';
    const workId = `wrk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    let nextPayments = [...client.payments];
    let linkedPaymentId: string | undefined;

    if (status === 'Paid' && Number(item.amount) > 0) {
      linkedPaymentId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      nextPayments = [
        {
          id: linkedPaymentId,
          amount: Number(item.amount),
          date: item.paidAt || now,
          type: 'maintenance_work',
          method: 'Bank Transfer',
          note: `${item.category || 'Maintenance'}: ${item.title}`,
        },
        ...nextPayments,
      ];
    }

    const newWork: ClientWorkItem = {
      id: workId,
      title: item.title,
      category: item.category || 'Bug Fix',
      description: item.description,
      amount: Number(item.amount || 0),
      date: item.date || now,
      status,
      paidAt: status === 'Paid' ? item.paidAt || now : undefined,
      paymentId: linkedPaymentId,
    };

    const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
    return this.update(clientId, {
      extraWork: [newWork, ...existingWork],
      payments: nextPayments,
    });
  }

  static async updateWorkItem(
    clientId: string,
    workId: string,
    updates: Partial<ClientWorkItem>
  ): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
    const target = existingWork.find(w => w.id === workId);
    if (!target) return null;

    const now = new Date().toISOString();
    const nextStatus = updates.status ?? target.status;
    const nextAmount = updates.amount !== undefined ? Number(updates.amount) : target.amount;
    const nextTitle = updates.title !== undefined ? updates.title : target.title;
    const nextCategory = updates.category !== undefined ? updates.category : target.category;

    let nextPayments = [...client.payments];
    let paymentId = target.paymentId;
    let paidAt = target.paidAt;

    if (target.status !== 'Paid' && nextStatus === 'Paid' && nextAmount > 0) {
      paymentId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      paidAt = updates.paidAt || now;
      nextPayments = [
        {
          id: paymentId,
          amount: nextAmount,
          date: paidAt,
          type: 'maintenance_work',
          method: 'Bank Transfer',
          note: `${nextCategory}: ${nextTitle}`,
        },
        ...nextPayments,
      ];
    } else if (target.status === 'Paid' && nextStatus === 'Unpaid') {
      if (paymentId) {
        nextPayments = nextPayments.filter(p => p.id !== paymentId);
      }
      paymentId = undefined;
      paidAt = undefined;
    } else if (nextStatus === 'Paid' && paymentId) {
      nextPayments = nextPayments.map(p =>
        p.id === paymentId
          ? { ...p, amount: nextAmount, note: `${nextCategory}: ${nextTitle}` }
          : p
      );
    }

    const nextWork = existingWork.map(w =>
      w.id === workId
        ? {
            ...w,
            ...updates,
            amount: nextAmount,
            status: nextStatus,
            paidAt,
            paymentId,
          }
        : w
    );

    return this.update(clientId, {
      extraWork: nextWork,
      payments: nextPayments,
    });
  }

  static async deleteWorkItem(clientId: string, workId: string): Promise<Client | null> {
    const client = await this.getById(clientId);
    if (!client) return null;

    const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
    const target = existingWork.find(w => w.id === workId);
    let nextPayments = [...client.payments];
    if (target?.paymentId) {
      nextPayments = nextPayments.filter(p => p.id !== target.paymentId);
    }

    return this.update(clientId, {
      extraWork: existingWork.filter(w => w.id !== workId),
      payments: nextPayments,
    });
  }
}
