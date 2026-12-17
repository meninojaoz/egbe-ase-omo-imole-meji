
const CACHE = "egbe-ase-shell-v2";

const FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./Brasão Dourado das Águas e Axé (1).png"
];

// Instala a nova versão e solicita sua ativação imediata.
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

// Remove os caches antigos e assume o controle das páginas.
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Prioriza sempre a versão atualizada da rede.
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Não interfere em Supabase ou outros serviços externos.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const responseClone = response.clone();

          caches.open(CACHE).then(cache => {
            cache.put(request, responseClone);
          });
        }

        return response;
      })
      .catch(() =>
        caches.match(request).then(cached => {
          return cached || caches.match("./index.html");
        })
      )
  );
});
