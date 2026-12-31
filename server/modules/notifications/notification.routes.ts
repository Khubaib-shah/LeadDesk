/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import {
  getVapidKey,
  subscribePush,
  unsubscribePush,
  getPushSubscriptionsStatus,
  sendTestPush,
  runCronReminders,
  dispatchNotification,
  sendTestEmail,
  verifySmtp,
  getNotificationLogs,
} from './notification.controller';

const router = Router();

router.get('/vapid-public-key', getVapidKey);
router.post('/subscribe', subscribePush);
router.post('/unsubscribe', unsubscribePush);
router.get('/subscriptions', getPushSubscriptionsStatus);
router.post('/test-push', sendTestPush);
router.get('/cron', runCronReminders);
router.post('/cron', runCronReminders);
router.post('/dispatch', dispatchNotification);
router.post('/test-email', sendTestEmail);
router.post('/verify-smtp', verifySmtp);
router.get('/history', getNotificationLogs);

export default router;
