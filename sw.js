// ============================================================================
// Service Worker — Cineminha do Ovavat (Web Push Android & iOS PWA)
// ============================================================================

self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", event => {
  let payload = {
    title: "Cineminha do Ovavat",
    body: "O desafio de hoje ainda está te esperando!",
    url: "./index.html",
    tag: "ovavat-push"
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag
      };
    } catch (_) {
      const txt = event.data.text();
      if (txt) payload.body = txt;
    }
  }

  const options = {
    body: payload.body,
    icon: "./assets/icon.jpg",
    badge: "./assets/badge.png?v=2",
    tag: payload.tag,
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: payload.url
    }
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./index.html";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ("focus" in client) {
          if (targetUrl.includes("#backlog") && typeof client.postMessage === "function") {
            client.postMessage({ type: "ovavat-open-tab", tab: "backlog" });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
