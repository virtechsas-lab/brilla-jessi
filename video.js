// video.js — Reproductor dentro de la app: muestra la portada y, al tocarla,
// reproduce el video de YouTube ahí mismo.
(function (raiz) {
  'use strict';

  var U = raiz.UI, el = U.el;

  // Saca el código de 11 caracteres de un enlace de YouTube.
  function codigoDe(url) {
    var m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})(?![\w-])/.exec(url || '');
    return m ? m[1] : null;
  }

  function portada(codigo, clase, chica) {
    var base = 'https://i.ytimg.com/vi/' + codigo + '/';
    // Grande: 1280 px, luego 640 px, luego 480 px. Miniatura: 320 px (16:9, sin franjas negras).
    var cadena = chica ? ['mqdefault'] : ['maxresdefault', 'sddefault', 'hqdefault'];
    var paso = 0;
    var img = el('img', { class: clase || '', src: base + cadena[0] + '.jpg', alt: '', loading: 'lazy', decoding: 'async' });
    function siguiente() { paso += 1; img.src = base + cadena[paso] + '.jpg'; }
    img.addEventListener('load', function () {
      // Cuando no existe esa calidad, YouTube devuelve una imagen diminuta: se pasa a la siguiente.
      if (paso < cadena.length - 1 && img.naturalWidth <= 200) siguiente();
    });
    img.addEventListener('error', function () {
      if (paso < cadena.length - 1) { siguiente(); return; }
      if (img.parentNode && img.parentNode.classList.contains('tapa')) {
        img.parentNode.append(el('span', { class: 'sin-senal' }, 'Necesitas internet para ver el video'));
      }
      img.remove();
    });
    return img;
  }

  // video = {url, titulo}. Abierta como archivo, YouTube no deja reproducir dentro.
  function reproductor(video, nombre) {
    var codigo = codigoDe(video.url);
    if (!codigo) {
      return el('a', { class: 'video sin-video', href: video.url, target: '_blank', rel: 'noopener noreferrer' },
        U.icono('play'), el('span', {}, 'Aún no tengo este video. Buscar en YouTube (sale de Brilla)'));
    }
    var dentro = location.protocol.indexOf('http') === 0;
    var caja = el('div', { class: 'video', 'data-codigo': codigo });
    var tapa = el(dentro ? 'button' : 'a', dentro
      ? { type: 'button', class: 'tapa', 'aria-label': 'Reproducir video: ' + nombre }
      : { class: 'tapa', href: video.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Ver video en YouTube: ' + nombre },
    portada(codigo), el('span', { class: 'boton-play' }, U.icono('play')));
    if (dentro) {
      tapa.addEventListener('click', function () {
        if (navigator.onLine === false) { U.avisar('Necesitas internet para ver el video.', true); return; }
        caja.replaceChildren(el('iframe', {
          src: 'https://www.youtube-nocookie.com/embed/' + codigo + '?autoplay=1&playsinline=1&rel=0',
          title: 'Video: ' + nombre, referrerpolicy: 'strict-origin-when-cross-origin',
          allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true
        }));
      });
    }
    caja.append(tapa);
    return caja;
  }

  raiz.Reproductor = { codigoDe: codigoDe, portada: portada, crear: reproductor };
})(this);
