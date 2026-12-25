// sw.js — Guarda una copia de la app en el celular para que abra sin señal.
var COPIA = 'migym-v58';
var ARCHIVOS = ['./', 'index.html', 'estilos.css', 'logica.js', 'rutinas.js', 'ejercicios-extra.js', 'videos.js', 'salud.js', 'menu.js', 'nutricion.js', 'calentamiento.js', 'estiramientos.js', 'metas.js', 'sesion.js', 'musculos.js', 'decidir.js',
  'ui.js', 'video.js', 'dibujos.js', 'chat.js', 'entreno.js', 'app.js', 'vista-hoy.js', 'vista-rutina.js', 'vista-historial.js', 'vista-comida.js', 'vista-metas.js', 'vista-asistencia.js', 'vista-progreso.js', 'vista-perfil.js',
  'vista-asistente.js', 'vista-chat.js', 'iniciar.js', 'manifest.webmanifest', 'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(COPIA).then(function (c) {
    // 'reload': los pide a internet y no a la copia de 10 minutos del navegador, que puede ser la versión vieja.
    return c.addAll(ARCHIVOS.map(function (a) { return new Request(a, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nombres) {
    return Promise.all(nombres.filter(function (n) { return n !== COPIA; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// Abre al instante desde la copia guardada y, por detrás, trae la versión nueva
// para la próxima vez.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // 'no-cache': antes de usar la copia del navegador, pregunta si hay una más nueva.
  var red = fetch(e.request, { cache: 'no-cache' }).then(function (respuesta) {
    if (!respuesta.ok) return respuesta;
    var copia = respuesta.clone();
    return caches.open(COPIA).then(function (c) { return c.put(e.request, copia); }).then(function () { return respuesta; });
  });
  e.waitUntil(red.catch(function () { /* sin señal */ }));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (guardada) { return guardada || red; }));
});
