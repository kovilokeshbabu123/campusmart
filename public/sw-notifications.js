/* eslint-disable no-restricted-globals */
const ALLOWED_SECTION_HASHES = new Set([
  '#campus-hero',
  '#sell',
  '#exchange',
  '#marketplace',
  '#college-events',
  '#meeting-notifications',
  '#student-toolkit',
  '#campus-hub',
  '#campus-google-map',
]);

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawData = event.notification.data || {};
  const normalizedUrl =
    rawData.url === '#marketplace' || rawData.url === '#exchange' ? '#sell' : rawData.url;
  const sectionHref =
    typeof normalizedUrl === 'string' && ALLOWED_SECTION_HASHES.has(normalizedUrl)
      ? normalizedUrl
      : '#campus-hero';
  const targetUrl = `/?autostart=1${sectionHref}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus().then((focused) => {
              if (focused && 'navigate' in focused) {
                return focused.navigate(targetUrl).catch(() => focused);
              }
              return focused;
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
