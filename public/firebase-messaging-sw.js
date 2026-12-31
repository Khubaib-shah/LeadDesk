/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * LeadDesk Service Worker — Real Background Web Push Notifications (VAPID)
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Handle incoming encrypted Web Push notifications (fires even when app/tab is completely closed)
self.addEventListener('push', event => {
  let payload = {
    title: 'LeadDesk Reminder',
    body: 'You have a scheduled follow-up or client payment due.',
    icon: '/android-chrome-192x192.png',
    badge: '/favicon-32x32.png',
    tag: 'leaddesk-push',
    data: {
      url: '/#follow-ups',
      actionLabel: 'Open LeadDesk',
    },
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
        data: {
          ...payload.data,
          ...(parsed.data || {}),
        },
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const actionLabel = (payload.data && payload.data.actionLabel) || 'Open';
  const options = {
    body: payload.body,
    icon: payload.icon || '/android-chrome-192x192.png',
    badge: payload.badge || '/favicon-32x32.png',
    tag: payload.tag || 'leaddesk-push',
    renotify: true,
    vibrate: [200, 100, 200],
    requireInteraction: true,
    timestamp: Date.now(),
    data: payload.data || {},
    actions: [
      { action: 'open', title: actionLabel },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || 'LeadDesk', options)
  );
});

// Handle notification click: focus existing tab or launch a fresh window if app was closed
self.addEventListener('notificationclick', event => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const notifData = event.notification.data || {};
  let targetUrl = notifData.url || '/';
  if (!notifData.url) {
    if (notifData.clientId) {
      targetUrl = `/#client/${notifData.clientId}`;
    } else if (notifData.leadId) {
      targetUrl = `/#lead/${notifData.leadId}`;
    }
  }

  const fullTargetUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clientList => {
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          try {
            if ('navigate' in client) {
              await client.navigate(fullTargetUrl);
            }
          } catch {
            // Focus even if navigate is unavailable
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(fullTargetUrl);
      }
    })
  );
});

// Auto-resubscribe if the browser rotates the push endpoint in the background
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil(
    (async () => {
      try {
        let appServerKey =
          event.oldSubscription &&
          event.oldSubscription.options &&
          event.oldSubscription.options.applicationServerKey;

        if (!appServerKey) {
          const keyRes = await fetch('/api/notifications/vapid-public-key');
          const keyJson = await keyRes.json();
          if (keyJson && keyJson.success && keyJson.data && keyJson.data.publicKey) {
            appServerKey = urlBase64ToUint8Array(keyJson.data.publicKey);
          }
        }

        if (!appServerKey) return;

        const newSubscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });

        await fetch('/api/notifications/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscription: newSubscription.toJSON(),
            userAgent: navigator.userAgent,
          }),
        });
      } catch (err) {
        console.warn('[SW] pushsubscriptionchange resubscribe failed:', err);
      }
    })()
  );
});
