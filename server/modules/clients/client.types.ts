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
  | 'recurring_other';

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

  avatarColor: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}
