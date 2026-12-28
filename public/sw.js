// Legal Mouse service worker: makes the app installable, shows a friendly page when offline, and shows phone notifications.
// Pages always come from the network (so content and login are never stale). Cached: the offline page, icons,
// and My Downloads with its code, so saved files open with no internet.
const CACHE = "lm-shell-v4";
const STATIC = "lm-static-v1";
const OFFLINE_PAGES = ["/downloads"];
const SHELL = ["/offline.html", "/icons/icon-192-v2.png", "/icons/icon-512-v2.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {
    if (url.origin === self.location.origin && OFFLINE_PAGES.includes(url.pathname)) {
      // My Downloads: fresh when online, the saved copy when offline.
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (res.ok && !res.redirected) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(url.pathname, copy));
            }
            return res;
          })
          .catch(() => caches.match(url.pathname).then((hit) => hit || caches.match("/offline.html")))
      );
      return;
    }
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }
  // App code and fonts never change at the same address, so keep them for offline use.
  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC).then((c) =>
        c.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) c.put(req, res.clone());
              return res;
            })
        )
      )
    );
    return;
  }
  if (url.origin === self.location.origin && SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});

// Phone notifications (sent by /api/push/*).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Legal Mouse", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Legal Mouse";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192-v2.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || "/dashboard" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/dashboard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "navigate" in w) {
          return w.focus().then(() => w.navigate(target));
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
