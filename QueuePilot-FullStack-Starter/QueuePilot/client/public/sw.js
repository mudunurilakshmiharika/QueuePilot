self.addEventListener('push', event => {

  let payload = {};

  try {
    payload = event.data
      ? event.data.json()
      : {};
  } catch {}

  event.waitUntil(

    self.registration.showNotification(
      payload.title || 'QueuePilot Update',
      {
        body: payload.body || 'Your queue has been updated.',

        icon: '/icons/queuepilot-192.png',

        badge: '/icons/queuepilot-192.png',

        tag: payload.tag || 'queuepilot-update',

        data: {
          url: payload.url || '/dashboard'
        },

        renotify: true
      }
    )

  );

});

self.addEventListener('notificationclick', event => {

  event.notification.close();

  const target = new URL(
    event.notification.data?.url || '/dashboard',
    self.location.origin
  ).href;

  event.waitUntil(

    (async () => {

      const clientsList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });

      for (const client of clientsList) {

        if (client.url.startsWith(self.location.origin)) {

          await client.focus();

          if (client.navigate) {
            await client.navigate(target);
          }

          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(target);
      }

    })()

  );

});