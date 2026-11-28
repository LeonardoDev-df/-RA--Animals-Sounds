/* Service worker do RA Animals Sound: permite instalar o app e acelera as próximas visitas.
 * - Páginas, CSS e JS: rede primeiro (pega atualizações), cache se estiver sem internet.
 * - Modelos 3D, marcadores, ícones e bibliotecas (CDN): cache primeiro (arquivos grandes que mudam pouco).
 * Ao mudar arquivos do site, aumente VERSAO para limpar o cache antigo.
 */
const VERSAO = "ras-v4";
const CACHE_APP = VERSAO + "-app";
const CACHE_ARQUIVOS = VERSAO + "-arquivos";

const ESSENCIAIS = [
  "./",
  "index.html",
  "ar.html",
  "visualizador.html",
  "marcadores.html",
  "manifest.webmanifest",
  "css/base.css",
  "css/inicio.css",
  "css/experiencia.css",
  "js/navegador.js",
  "js/animais.js",
  "js/nucleo.js",
  "js/componentes.js",
  "js/ar.js",
  "js/visualizador.js",
  "js/inicio.js",
  "js/instalar.js",
  "assets/icones/icone-192.png",
  "https://cdn.jsdelivr.net/npm/aframe@1.3.0/dist/aframe-v1.3.0.min.js",
  "https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/aframe/build/aframe-ar.min.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_APP)
      .then((c) => Promise.all(ESSENCIAIS.map((url) => c.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => !n.startsWith(VERSAO)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

function cachePrimeiro(req, nomeCache) {
  return caches.match(req).then((achado) => achado || fetch(req).then((resp) => {
    if (resp.ok || resp.type === "opaque") {
      const copia = resp.clone();
      caches.open(nomeCache).then((c) => c.put(req, copia));
    }
    return resp;
  }));
}

function redePrimeiro(req) {
  // no-cache: sempre confere com o servidor (evita CSS/JS antigos guardados pelo navegador).
  return fetch(req.mode === "navigate" ? req : new Request(req, { cache: "no-cache" })).then((resp) => {
    if (resp.ok) {
      const copia = resp.clone();
      caches.open(CACHE_APP).then((c) => c.put(req, copia));
    }
    return resp;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === "navigate" })
    .then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined)));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // Áudio/vídeo pedem pedaços (Range); deixa o navegador tratar direto.
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (/\/(modelos|marcadores|assets)\//.test(url.pathname)) {
      e.respondWith(cachePrimeiro(req, CACHE_ARQUIVOS));
    } else if (!/\/sons\//.test(url.pathname)) {
      e.respondWith(redePrimeiro(req));
    }
    return;
  }
  if (url.hostname === "cdn.jsdelivr.net" || url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") {
    e.respondWith(cachePrimeiro(req, CACHE_ARQUIVOS));
  }
});
