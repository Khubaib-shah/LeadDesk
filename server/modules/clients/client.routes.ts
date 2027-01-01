/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import {
  getClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  addPayment,
  updatePayment,
  deletePayment,
  addService,
  updateService,
  deleteService,
  collectServicePayment,
  addWorkItem,
  updateWorkItem,
  deleteWorkItem,
} from './client.controller';

const router = Router();

router.get('/', getClients);
router.post('/', createClient);
router.get('/:id', getClientById);
router.put('/:id', updateClient);
router.delete('/:id', deleteClient);

// Payment entries (add, edit, delete)
router.post('/:id/payments', addPayment);
router.put('/:id/payments/:paymentId', updatePayment);
router.delete('/:id/payments/:paymentId', deletePayment);

// Recurring services / subscriptions (add, edit, delete, collect & renew)
router.post('/:id/services', addService);
router.put('/:id/services/:serviceId', updateService);
router.delete('/:id/services/:serviceId', deleteService);
router.post('/:id/services/:serviceId/collect', collectServicePayment);

// Extra maintenance / bug-fix / enhancement work logs (add, edit, delete)
router.post('/:id/work', addWorkItem);
router.put('/:id/work/:workId', updateWorkItem);
router.delete('/:id/work/:workId', deleteWorkItem);

export default router;
