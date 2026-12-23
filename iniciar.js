// iniciar.js — Arranca la app cuando ya cargaron todos los archivos.
(function () {
  'use strict';
  window.App.iniciar();
  // Funcionar sin internet e instalarse en el celular solo aplica cuando la app
  // está publicada en internet; al abrirla como archivo no hace falta.
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && location.port !== '8765') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* la app funciona igual */ });
  }
})();
