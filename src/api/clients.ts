/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiRequest } from './client';
import { Client, ClientPayment, RecurringService } from '../types';

export async function fetchClients(): Promise<Client[]> {
  return apiRequest<Client[]>('/api/clients');
}

export async function fetchClientById(id: string): Promise<Client> {
  return apiRequest<Client>(`/api/clients/${encodeURIComponent(id)}`);
}

export async function createClient(data: Partial<Client>): Promise<Client> {
  return apiRequest<Client>('/api/clients', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateClient(id: string, updates: Partial<Client>): Promise<Client> {
  return apiRequest<Client>(`/api/clients/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteClient(id: string): Promise<{ success: boolean; message: string }> {
  return apiRequest<{ success: boolean; message: string }>(`/api/clients/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addClientPayment(
  clientId: string,
  payment: Omit<ClientPayment, 'id'>
): Promise<Client> {
  return apiRequest<Client>(`/api/clients/${encodeURIComponent(clientId)}/payments`, {
    method: 'POST',
    body: JSON.stringify(payment),
  });
}

export async function updateClientPayment(
  clientId: string,
  paymentId: string,
  updates: Partial<ClientPayment>
): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
}

export async function deleteClientPayment(clientId: string, paymentId: string): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function addRecurringService(
  clientId: string,
  service: Omit<RecurringService, 'id'>
): Promise<Client> {
  return apiRequest<Client>(`/api/clients/${encodeURIComponent(clientId)}/services`, {
    method: 'POST',
    body: JSON.stringify(service),
  });
}

export async function updateRecurringService(
  clientId: string,
  serviceId: string,
  updates: Partial<RecurringService>
): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/services/${encodeURIComponent(serviceId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
}

export async function deleteRecurringService(clientId: string, serviceId: string): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/services/${encodeURIComponent(serviceId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function collectRecurringPayment(
  clientId: string,
  serviceId: string,
  options?: {
    amount?: number;
    method?: ClientPayment['method'];
    date?: string;
    note?: string;
    cycles?: number;
  }
): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/services/${encodeURIComponent(serviceId)}/collect`,
    {
      method: 'POST',
      body: JSON.stringify(options || {}),
    }
  );
}

export async function addWorkItem(
  clientId: string,
  item: Omit<import('../types').ClientWorkItem, 'id'>
): Promise<Client> {
  return apiRequest<Client>(`/api/clients/${encodeURIComponent(clientId)}/work`, {
    method: 'POST',
    body: JSON.stringify(item),
  });
}

export async function updateWorkItem(
  clientId: string,
  workId: string,
  updates: Partial<import('../types').ClientWorkItem>
): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/work/${encodeURIComponent(workId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
}

export async function deleteWorkItem(clientId: string, workId: string): Promise<Client> {
  return apiRequest<Client>(
    `/api/clients/${encodeURIComponent(clientId)}/work/${encodeURIComponent(workId)}`,
    {
      method: 'DELETE',
    }
  );
}
