/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DeliveryStatus = 'In Progress' | 'Delivered' | 'Maintenance Only';

export type PaymentType =
  | 'down_payment'
  | 'partial_payment'
  | 'full_settlement'
  | 'recurring_hosting'
  | 'recurring_maintenance'
  | 'recurring_other'
  | 'maintenance_work';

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
  date: string;
  status: WorkPaymentStatus;
  paidAt?: string;
  paymentId?: string;
}

export interface ClientPayment {
  id: string;
  amount: number;
  date: string;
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
  startDate: string;
  nextDueDate: string;
  subscriptionEndDate: string;
  lastPaidAt?: string;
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

  softwareName: string;
  softwarePurpose: string;
  notes: string;
  deliveryStatus: DeliveryStatus;
  deliveredAt?: string;

  currency: string;
  hasProjectCredit: boolean;
  totalProjectAmount: number;
  creditDueDate?: string;

  payments: ClientPayment[];
  recurringServices: RecurringService[];
  extraWork?: ClientWorkItem[];

  avatarColor: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}
