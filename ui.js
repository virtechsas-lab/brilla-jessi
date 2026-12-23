// ui.js — Piezas visuales que usan todas las pantallas: botones, íconos,
// anillos, hojas emergentes, avisos y gráficas.
(function (raiz) {
  'use strict';

  var SVG = 'http://www.w3.org/2000/svg';

  // Crea elementos. El texto del usuario entra siempre como texto, nunca como HTML.
  function el(etiqueta, atributos) {
    var nodo = document.createElement(etiqueta);
    Object.keys(atributos || {}).forEach(function (k) {
      var v = atributos[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === 'on') nodo.addEventListener(k.slice(2), v);
      else nodo.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat(Infinity).forEach(function (h) {
      if (h === null || h === undefined || h === false) return;
      nodo.append(h);
    });
    return nodo;
  }

  function svg(etiqueta, atributos, texto) {
    var n = document.createElementNS(SVG, etiqueta);
    Object.keys(atributos || {}).forEach(function (k) { n.setAttribute(k, atributos[k]); });
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  var TRAZOS = {
    asistencia: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8.5 15.5l2.5 2.5 4.5-5',
    comida: 'M6 3v7a2 2 0 0 0 4 0V3M8 3v18M18 3c-2 1.5-3 4-3 7v3h3zM18 13v8',
    rutina: 'M2 12h2M20 12h2M7 6v12M4 8.5v7M17 6v12M20 8.5v7M7 12h10',
    progreso: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
    play: 'M7 4l13 8-13 8z',
    check: 'M4 12.5l5 5L20 6.5',
    cerrar: 'M6 6l12 12M18 6L6 18',
    atras: 'M15 5l-7 7 7 7',
    adelante: 'M9 5l7 7-7 7',
    mas: 'M12 5v14M5 12h14',
    menos: 'M5 12h14',
    fuego: 'M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.2-4 2.500-5 .2 1.600 1 2.500 2 3C10 9 10.500 6 12 3z',
    pesa: 'M2 12h2M20 12h2M7 6v12M4 8.500v7M17 6v12M20 8.500v7M7 12h10',
    luna: 'M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z',
    sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
    video: 'M3 6h18v12H3zM10 9l5 3-5 3z',
    editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    trofeo: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9 21v-4h6v4',
    candado: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
    chat: 'M4 5h16v11H10l-5 4v-4H4z',
    camara: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
    cambio: 'M4 9h15l-3.5-3.5M20 15H5l3.500 3.500',
    pausa: 'M9 6v12M15 6v12',
    alto: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.500v5.500M12 16v.5',
    bateria: 'M3 8h15v8H3zM21 11v2M6.5 11v2',
    bien: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.500 14c1 1.300 2.200 2 3.500 2s2.500-.7 3.500-2M9 9.300v.7M15 9.300v.7',
    dolor: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.500 16.200c1-1.300 2.200-2 3.500-2s2.500.7 3.500 2M9 9.300v.7M15 9.300v.7',
    estrella: 'M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500L4 9.700 9.600 9z'
  };

  function icono(nombre) {
    var s = svg('svg', { viewBox: '0 0 24 24', class: 'icono', 'aria-hidden': 'true' });
    s.append(svg('path', { d: TRAZOS[nombre] || TRAZOS.pesa }));
    return s;
  }

  var formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
  function num(n) { return formato.format(n); }
  function conSigno(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n)); }
  function fecha(f, conAno) {
    var p = f.split('-').map(Number);
    var opciones = { day: 'numeric', month: 'short' };
    if (conAno) opciones.year = 'numeric';
    return new Intl.DateTimeFormat('es-CO', opciones).format(new Date(p[0], p[1] - 1, p[2]));
  }

  var relojAviso;
  function avisar(texto, esError) {
    var a = document.getElementById('aviso');
    clearTimeout(relojAviso);
    // Una ventana abierta tapa todo lo demás: el aviso se muestra dentro de ella.
    var ventana = Array.from(document.querySelectorAll('dialog[open]')).pop() || document.body;
    if (a.parentNode !== ventana) ventana.append(a);
    a.textContent = texto;
    a.className = esError ? 'error' : '';
    a.hidden = false;
    relojAviso = setTimeout(function () { a.hidden = true; }, esError ? 8000 : 3000);
  }
  function quitarAviso() { document.getElementById('aviso').hidden = true; }

  function boton(contenido, accion, clase, atributos) {
    return el('button', Object.assign({ type: 'button', class: clase || '', onclick: accion }, atributos || {}), contenido);
  }

  // Botón que pide un segundo toque antes de hacer algo que borra.
  function botonSeguro(texto, accion, clase) {
    var armado = false, reloj, desde = 0;
    // 'neutro' = pide confirmar pero no borra nada, así que no se pinta de rojo.
    var rojo = /neutro/.test(clase || '') ? '' : 'peligro ';
    var b = el('button', { type: 'button', class: rojo + (clase || '') }, texto);
    b.addEventListener('click', function () {
      // Un doble toque rápido no cuenta como confirmación.
      if (armado) { if (Date.now() - desde < 500) return; clearTimeout(reloj); accion(); return; }
      armado = true;
      desde = Date.now();
      b.textContent = '¿Seguro? Toca otra vez';
      reloj = setTimeout(function () { armado = false; b.textContent = texto; }, 4000);
    });
    return b;
  }

  function tarjeta(titulo) {
    var hijos = Array.prototype.slice.call(arguments, 1);
    return el('section', { class: 'tarjeta' }, titulo ? el('h2', {}, titulo) : null, hijos);
  }

  function dato(titulo, valor, detalle) {
    return el('div', { class: 'dato' }, el('span', {}, titulo), el('strong', {}, valor),
      detalle ? el('small', {}, detalle) : null);
  }

  // Anillo de avance: fraccion va de 0 a 1.
  function anillo(fraccion, centro, detalle) {
    var r = 52, largo = 2 * Math.PI * r;
    var s = svg('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' });
    s.append(svg('circle', { class: 'pista', cx: 60, cy: 60, r: r }));
    var arco = svg('circle', {
      class: 'arco', cx: 60, cy: 60, r: r, 'stroke-dasharray': largo,
      'stroke-dashoffset': largo * (1 - Math.max(0, Math.min(1, fraccion))), transform: 'rotate(-90 60 60)'
    });
    s.append(arco);
    var caja = el('div', { class: 'anillo' }, s,
      el('div', { class: 'centro' }, el('strong', {}, centro), detalle ? el('small', {}, detalle) : null));
    caja.actualizar = function (f, texto) {
      arco.setAttribute('stroke-dashoffset', largo * (1 - Math.max(0, Math.min(1, f))));
      if (texto !== undefined) caja.querySelector('strong').textContent = texto;
    };
    return caja;
  }

  function segmentos(opciones, elegido, alElegir, nombre) {
    return el('div', { class: 'segmentos', role: 'group', 'aria-label': nombre },
      opciones.map(function (o) {
        return boton(o[1], function () { alElegir(o[0]); }, '', { 'aria-pressed': String(o[0] === elegido) });
      }));
  }

  // Hoja que sube desde abajo.
  function hoja(titulo, contenido) {
    var dialogo = el('dialog', { class: 'hoja', 'aria-label': titulo });
    function cerrar() { dialogo.close(); }
    dialogo.append(el('div', { class: 'hoja-cabeza' }, el('h2', {}, titulo),
      boton(icono('cerrar'), cerrar, 'redondo', { 'aria-label': 'Cerrar' })), el('div', {}, contenido));
    dialogo.addEventListener('close', function () {
      var aviso = dialogo.querySelector('#aviso');
      if (aviso) document.body.append(aviso);
      dialogo.remove();
    });
    dialogo.addEventListener('click', function (ev) { if (ev.target === dialogo) cerrar(); });
    document.body.append(dialogo);
    dialogo.showModal();
    return { cerrar: cerrar, nodo: dialogo };
  }

  function campo(etiqueta, nombre, atributos) {
    var a = Object.assign({ name: nombre, type: 'text', autocomplete: 'off' }, atributos || {});
    return el('label', { class: 'campo' }, el('span', {}, etiqueta), el('input', a));
  }
  function campoNumero(etiqueta, nombre, valor) {
    return campo(etiqueta, nombre, {
      inputmode: 'decimal', value: valor === null || valor === undefined ? null : String(valor).replace('.', ',')
    });
  }

  function formulario(campos, textoBoton, alEnviar) {
    var error = el('p', { class: 'error-formulario', role: 'alert' });
    var f = el('form', { class: 'campos', novalidate: true }, campos,
      el('button', { type: 'submit', class: 'principal ancho' }, textoBoton), error);
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      error.textContent = '';
      try { alEnviar(Object.fromEntries(new FormData(f))); }
      catch (e) { error.textContent = e.message; }
    });
    return f;
  }

  function tabla(encabezados, filas) {
    return el('div', { class: 'tabla' }, el('table', {},
      el('thead', {}, el('tr', {}, encabezados.map(function (h) { return el('th', { scope: 'col' }, h); }))),
      el('tbody', {}, filas.map(function (f) {
        return el('tr', {}, f.map(function (c) { return el('td', {}, c); }));
      }))));
  }

  // ---------- Gráfica de línea (una sola serie) ----------
  var pendientes = [];

  function pasoBonito(rango) {
    var bruto = rango / 4;
    var base = Math.pow(10, Math.floor(Math.log10(bruto)));
    var m = [1, 2, 2.5, 5, 10].find(function (x) { return x * base >= bruto; });
    return m * base;
  }

  function grafica(puntos, unidad, descripcion) {
    var caja = el('div', { class: 'grafica' });
    pendientes.push({ caja: caja, dibujar: function () { dibujarGrafica(caja, puntos, unidad, descripcion); } });
    return caja;
  }

  // Dibuja las gráficas que ya están en pantalla (se llama al pintar y al cambiar el tamaño).
  function dibujarGraficas() {
    pendientes = pendientes.filter(function (g) { return g.caja.isConnected; });
    pendientes.forEach(function (g) { g.dibujar(); });
  }

  function dibujarGrafica(caja, puntos, unidad, descripcion) {
    var ancho = Math.max(caja.clientWidth, 260), alto = 230;
    var m = { arriba: 32, derecha: 14, abajo: 28, izquierda: 42 };
    var valores = puntos.map(function (p) { return p.valor; });
    var min = Math.min.apply(null, valores), max = Math.max.apply(null, valores);
    // Rango mínimo de 4 unidades, para que un cambio pequeño no se vea enorme.
    if (max - min < 4) { var medio = (max + min) / 2; min = medio - 2; max = medio + 2; }
    var paso = pasoBonito(max - min);
    min = Math.max(0, Math.floor(min / paso) * paso);
    max = Math.ceil(max / paso) * paso;

    var dias = puntos.map(function (p) { return raiz.Logica.numeroDeDia(p.fecha); });
    var d0 = dias[0], d1 = dias[dias.length - 1];
    var util = ancho - m.izquierda - m.derecha;
    function x(i) { return d1 === d0 ? m.izquierda + util / 2 : m.izquierda + (dias[i] - d0) / (d1 - d0) * util; }
    function y(v) { return m.arriba + (max - v) / (max - min) * (alto - m.arriba - m.abajo); }

    var s = svg('svg', { viewBox: '0 0 ' + ancho + ' ' + alto, height: alto, role: 'img', 'aria-label': descripcion });
    for (var v = min; v <= max + paso / 1000; v += paso) {
      s.append(svg('line', { class: 'rejilla', x1: m.izquierda, x2: ancho - m.derecha, y1: y(v), y2: y(v) }));
      s.append(svg('text', { class: 'eje', x: m.izquierda - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(Math.round(v * 100) / 100)));
    }
    var u = puntos.length - 1;
    var cambiaAno = puntos[0].fecha.slice(0, 4) !== puntos[u].fecha.slice(0, 4);
    if (d1 === d0) {
      s.append(svg('text', { class: 'eje', x: x(0), y: alto - 8, 'text-anchor': 'middle' }, fecha(puntos[0].fecha)));
    } else {
      s.append(svg('text', { class: 'eje', x: m.izquierda, y: alto - 8 }, fecha(puntos[0].fecha, cambiaAno)));
      s.append(svg('text', { class: 'eje', x: ancho - m.derecha, y: alto - 8, 'text-anchor': 'end' }, fecha(puntos[u].fecha, cambiaAno)));
    }
    var guia = svg('line', { class: 'guia', y1: m.arriba, y2: alto - m.abajo, visibility: 'hidden' });
    s.append(guia);
    if (puntos.length > 1) {
      var linea = puntos.map(function (p, i) { return x(i) + ',' + y(p.valor); }).join(' ');
      s.append(svg('polygon', { class: 'area', points: x(0) + ',' + y(min) + ' ' + linea + ' ' + x(u) + ',' + y(min) }));
      s.append(svg('polyline', { class: 'trazo', points: linea }));
    }
    puntos.forEach(function (p, i) {
      if (puntos.length <= 30 || i === u) s.append(svg('circle', { class: 'punto', cx: x(i), cy: y(p.valor), r: 5 }));
    });
    s.append(svg('text', { class: 'etiqueta', x: ancho - m.derecha, y: 14, 'text-anchor': 'end' },
      'Último: ' + num(puntos[u].valor) + ' ' + unidad));

    var globo = el('div', { class: 'globo', hidden: true });
    function mostrar(ev) {
      var r = s.getBoundingClientRect();
      var px = (ev.clientX - r.left) / r.width * ancho;
      var cerca = 0;
      puntos.forEach(function (p, i) { if (Math.abs(x(i) - px) < Math.abs(x(cerca) - px)) cerca = i; });
      guia.setAttribute('x1', x(cerca)); guia.setAttribute('x2', x(cerca));
      guia.setAttribute('visibility', 'visible');
      globo.textContent = fecha(puntos[cerca].fecha, true) + ': ' + num(puntos[cerca].valor) + ' ' + unidad;
      globo.hidden = false;
      var izquierda = x(cerca) / ancho * r.width - globo.offsetWidth / 2;
      globo.style.left = Math.max(0, Math.min(izquierda, r.width - globo.offsetWidth)) + 'px';
    }
    s.addEventListener('pointermove', mostrar);
    s.addEventListener('pointerdown', mostrar);
    s.addEventListener('pointerleave', function () { globo.hidden = true; guia.setAttribute('visibility', 'hidden'); });
    caja.replaceChildren(s, globo);
  }

  // ---------- Barras (una sola serie, desde cero) ----------
  function barras(datos, unidad, descripcion) {
    var caja = el('div', { class: 'grafica' });
    pendientes.push({ caja: caja, dibujar: function () {
      var ancho = Math.max(caja.clientWidth, 260), alto = 180, abajo = 26, arriba = 22;
      var max = Math.max.apply(null, datos.map(function (d) { return d.valor; }).concat(1));
      var paso = ancho / datos.length, grueso = Math.min(28, paso * 0.5);
      var s = svg('svg', { viewBox: '0 0 ' + ancho + ' ' + alto, height: alto, role: 'img',
        'aria-label': descripcion + ': ' + datos.map(function (d) { return d.etiqueta + ' ' + d.valor; }).join(', ') });
      var base = alto - abajo;
      s.append(svg('line', { class: 'rejilla', x1: 0, x2: ancho, y1: base, y2: base }));
      datos.forEach(function (d, i) {
        var x = paso * i + (paso - grueso) / 2, h = (base - arriba) * d.valor / max;
        if (d.valor > 0) {
          var r = Math.min(4, h);
          s.append(svg('path', { class: 'barra', d: 'M' + x + ' ' + base + 'v' + (r - h) + 'q0 ' + (-r) + ' ' + r + ' ' + (-r) +
            'h' + (grueso - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (h - r) + 'z' }));
        }
        s.append(svg('text', { class: 'etiqueta', x: x + grueso / 2, y: base - h - 7, 'text-anchor': 'middle' }, num(d.valor)));
        s.append(svg('text', { class: 'eje', x: x + grueso / 2, y: alto - 7, 'text-anchor': 'middle' }, d.etiqueta));
      });
      caja.replaceChildren(s);
    } });
    return caja;
  }

  raiz.UI = {
    el: el, svg: svg, icono: icono, num: num, conSigno: conSigno, fecha: fecha, avisar: avisar,
    quitarAviso: quitarAviso, boton: boton, botonSeguro: botonSeguro, tarjeta: tarjeta, dato: dato,
    anillo: anillo, segmentos: segmentos, hoja: hoja, campo: campo, campoNumero: campoNumero,
    formulario: formulario, tabla: tabla, barras: barras, grafica: grafica, dibujarGraficas: dibujarGraficas
  };
})(this);
