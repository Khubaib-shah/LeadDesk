/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response, NextFunction } from 'express';
import { ClientRepository } from './client.model';
import { Client } from './client.types';

export const getClients = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const clients = await ClientRepository.getAll();
    res.json({ success: true, count: clients.length, data: clients });
  } catch (error) {
    next(error);
  }
};

export const getClientById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const client = await ClientRepository.getById(req.params.id);
    if (!client) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: client });
  } catch (error) {
    next(error);
  }
};

export const createClient = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = req.body as Partial<Client>;
    if (!data.fullName || data.fullName.trim() === '') {
      res.status(400).json({ success: false, message: 'Client full name is required.' });
      return;
    }
    const created = await ClientRepository.create(data);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
};

export const updateClient = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.update(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteClient = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await ClientRepository.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: `Client ${req.params.id} deleted.` });
  } catch (error) {
    next(error);
  }
};

export const addPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { amount } = req.body;
    if (amount === undefined || isNaN(Number(amount)) || Number(amount) <= 0) {
      res.status(400).json({ success: false, message: 'Valid positive payment amount is required.' });
      return;
    }
    const updated = await ClientRepository.addPayment(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const updatePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.updatePayment(
      req.params.id,
      req.params.paymentId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deletePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.deletePayment(req.params.id, req.params.paymentId);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const addService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, amount } = req.body;
    if (!title || amount === undefined || isNaN(Number(amount))) {
      res.status(400).json({ success: false, message: 'Service title and amount are required.' });
      return;
    }
    const updated = await ClientRepository.addService(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const updateService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.updateService(
      req.params.id,
      req.params.serviceId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteService = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.deleteService(req.params.id, req.params.serviceId);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const collectServicePayment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const updated = await ClientRepository.collectServicePayment(
      req.params.id,
      req.params.serviceId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: 'Client or recurring service not found.' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const addWorkItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, amount } = req.body;
    if (!title || String(title).trim() === '' || amount === undefined || isNaN(Number(amount)) || Number(amount) < 0) {
      res.status(400).json({ success: false, message: 'Work title and valid amount are required.' });
      return;
    }
    const updated = await ClientRepository.addWorkItem(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const updateWorkItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.updateWorkItem(req.params.id, req.params.workId, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: 'Client or work entry not found.' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteWorkItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const updated = await ClientRepository.deleteWorkItem(req.params.id, req.params.workId);
    if (!updated) {
      res.status(404).json({ success: false, message: 'Client or work entry not found.' });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
