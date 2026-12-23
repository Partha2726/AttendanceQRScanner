// Two jobs: show the saved pass when there's no internet, and show alerts.
const CACHE = "nexus-pass-v1";
const FILES = ["/offline-pass.html", "/nexus-logo.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate" && (url.pathname === "/" || url.pathname === "/student")) {
    event.respondWith(fetch(event.request).catch(() => caches.match("/offline-pass.html")));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
  }
});

self.addEventListener("push", (event) => {
  let alert = { title: "Nexus", body: "" };
  try {
    alert = { ...alert, ...event.data.json() };
  } catch {
    // An empty alert still has to show something, or the browser withdraws permission.
  }
  event.waitUntil(self.registration.showNotification(alert.title, { body: alert.body, icon: "/icon-192.png", badge: "/icon-192.png" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((open) => {
      const page = open.find((c) => new URL(c.url).pathname === "/student");
      return page ? page.focus() : self.clients.openWindow("/student");
    }),
  );
});
