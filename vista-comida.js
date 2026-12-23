// vista-comida.js — Menú de la semana, lista de mercado y suplementos.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, N = raiz.Nutricion, Menu = raiz.Menu, U = raiz.UI, D = raiz.Dibujos, el = U.el;

  function selectorDeDias() {
    return el('div', { class: 'dias compactos', role: 'group', 'aria-label': 'Día del menú' }, L.DIAS.map(function (nombre, i) {
      var elegido = i === App.ui.diaComida;
      return U.boton([el('small', {}, nombre.slice(0, 3))],
        function () { App.ui.diaComida = i; App.pintar(true); },
        'dia' + (elegido ? ' elegido' : '') + (i === L.diaDeSemana() ? ' hoy' : ''),
        { 'aria-pressed': String(elegido), 'aria-label': nombre });
    }));
  }

  // Cada pestaña dice qué es lo que falta. Los filtros de salud se conservan.
  function sinMenu(permisos, titulo, porque) {
    return U.tarjeta(titulo, porque && permisos.falta ? el('p', {}, porque) : null, el('p', {}, permisos.mensaje),
      U.boton(permisos.falta ? 'Completar mi perfil' : 'Revisar mi perfil',
        function () { App.abrirAsistente(0, 'comida'); }, 'principal ancho'),
      permisos.falta ? el('p', { class: 'nota' }, 'Se pregunta una sola vez. No cambia tu rutina.') : null,
      App.avisoRecuperar());
  }

  // "1) Cocina. 2) Sirve." se muestra como pasos.
  function pasos(texto) { return texto.split(/\s*\d\)\s+/).filter(Boolean); }

  function tarjetaPlato(p) {
    var grande = el('figure', { class: 'foto-grande' }, D.plato(p.codigo, p.nombre), el('figcaption', {}, 'Imagen de referencia'));
    return el('details', { class: 'ejercicio plato' },
      el('summary', {},
        el('span', { class: 'miniatura-plato' }, D.plato(p.codigo, p.nombre)),
        el('span', { class: 'texto' },
          el('small', { class: 'sobre' }, p.comida),
          el('h3', {}, p.nombre),
          el('span', { class: 'meta' }, p.minutos + ' min' + (p.kcal ? ' · ' + p.proteina + ' g proteína · ' + U.num(p.kcal) + ' kcal' : ''))),
        el('span', { class: 'flecha' }, U.icono('adelante'))),
      el('div', { class: 'cuerpo' },
        grande,
        el('ul', {}, p.ingredientes.map(function (i) { return el('li', {}, i); })),
        el('ol', { class: 'tecnica pasos' }, pasos(p.preparacion).map(function (x) { return el('li', {}, x); })),
        p.alergenos.length ? el('p', { class: 'nota' }, 'Contiene: ' + p.alergenos.map(function (a) { return Menu.ALERGENOS[a]; }).join(', ') + '.') : null,
        el('p', { class: 'nota' }, 'Para cambiar: ' + p.sustituto),
        botonWhatsApp('Enviar esta receta', function () {
          enviarWhatsApp('Enviar la receta', textoDelDia({ platos: [p] }));
        })));
  }

  // Recordatorio semanal opcional y propuesta de ajuste según la tendencia del peso.
  function peso(nivel) {
    if (nivel !== 'completo') return null;
    var activo = App.leer(App.CLAVES.recordarPeso) === '1';
    var serie = L.seriePeso(App.estado);
    var hace = serie.length ? L.numeroDeDia(L.fechaLocal()) - L.numeroDeDia(serie[serie.length - 1].fecha) : null;
    var consejo = N.consejoDePeso(App.perfil, App.estado);
    return [
      consejo ? U.tarjeta('Según tu peso', el('p', {}, consejo.texto),
        U.boton(consejo.boton, function () {
          App.intentar(function () { App.cambiar(function (s) { L.ajustarComida(s, consejo.cambio); }, 'Menú ajustado.'); });
        }, 'principal ancho')) : null,
      activo && (hace === null || hace >= 7) ? el('div', { class: 'tarjeta recordatorio' },
        el('span', {}, 'Esta semana aún no registras tu peso.'),
        U.boton('Registrar', function () { App.ui.progreso = 'peso'; App.ir('progreso'); }, 'pequeno')) : null,
      U.boton(activo ? 'Quitar el recordatorio semanal de peso' : 'Recordarme pesarme cada semana', function () {
        App.intentar(function () { App.escribir(App.CLAVES.recordarPeso, activo ? '0' : '1'); App.pintar(true); });
      }, 'ancho discreto')
    ];
  }

  // Las recetas del día en texto, para mandarlas al celular.
  function textoDelDia(m) {
    var lineas = ['🍽️ Menú del ' + L.DIAS[App.ui.diaComida].toLowerCase()];
    m.platos.forEach(function (p) {
      lineas.push('', '*' + p.comida + ': ' + p.nombre + '* (' + p.minutos + ' min)');
      p.ingredientes.forEach(function (i) { lineas.push('• ' + i); });
      lineas.push('Preparación:');
      pasos(p.preparacion).forEach(function (x, i) { lineas.push((i + 1) + ') ' + x); });
      if (p.alergenos.length) lineas.push('⚠️ Contiene: ' + p.alergenos.map(function (a) { return Menu.ALERGENOS[a]; }).join(', ') + '.');
    });
    if (m.ajuste && m.ajuste.cambios.length) {
      lineas.push('', '*Ajustes de porciones*');
      m.ajuste.cambios.forEach(function (c) { lineas.push('• ' + c); });
    }
    return lineas.join('\n');
  }

  // Abre WhatsApp con el texto listo; no se envía nada hasta que ella toque enviar.
  function enviarWhatsApp(titulo, texto) {
    U.hoja(titulo, [
      el('p', {}, 'Abre WhatsApp, elige tu propio chat y envía.'),
      el('a', { class: 'enlace-whatsapp', href: 'https://wa.me/?text=' + encodeURIComponent(texto), target: '_blank', rel: 'noopener noreferrer' },
        U.icono('chat'), 'Abrir WhatsApp'),
      U.boton('Copiar el texto', function () {
        var listo = navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject();
        listo.then(function () { U.avisar('Copiado. Pégalo donde quieras.'); })
          .catch(function () { U.avisar('No pude copiar: selecciona el texto de abajo.', true); });
      }, 'ancho'),
      el('pre', { class: 'vista-previa', tabindex: '0' }, texto)
    ]);
  }

  function botonWhatsApp(rotulo, accion) {
    return U.boton([U.icono('chat'), rotulo], accion, 'ancho boton-whatsapp', { 'aria-label': rotulo });
  }

  // Lo que falta comprar: del menú (sin lo marcado) y lo que ella agregó.
  function textoDeCompras(nivel) {
    var tengo = App.estado.tengo || [];
    var lineas = ['🛒 Mi mercado'];
    if (nivel !== 'nada') {
      Menu.MERCADO.forEach(function (g) {
        var faltan = g[1].filter(function (a) { return tengo.indexOf(a[0]) === -1; });
        if (faltan.length) lineas.push('', '*' + g[0] + '*');
        faltan.forEach(function (a) { lineas.push('• ' + a[1] + ': ' + a[2]); });
      });
    }
    var mias = (App.estado.compras || []).filter(function (c) { return !c.comprado; });
    if (mias.length) lineas.push('', '*Lo mío*');
    mias.forEach(function (c) { lineas.push('• ' + c.nombre + (c.cantidad ? ': ' + c.cantidad : '')); });
    return lineas.length > 1 ? lineas.join('\n') : '🛒 Ya no falta nada del mercado.';
  }

  function loMio() {
    var lista = App.estado.compras || [];
    var caja = U.tarjeta('Agregar a mi mercado',
      U.formulario([
        U.campo('Qué compras', 'nombre', { maxlength: 40, placeholder: 'Ej. café' }),
        U.campo('Cantidad (opcional)', 'cantidad', { maxlength: 30, placeholder: 'Ej. 1 libra' })
      ], 'Agregar', function (d) { App.cambiar(function (s) { L.agregarCompra(s, d); }, 'Agregado.'); }),
      lista.length ? el('ul', { class: 'mis-compras' }, lista.map(function (c) {
        return el('li', { class: c.comprado ? 'comprado' : '' },
          U.boton([el('i', { 'aria-hidden': 'true' }, c.comprado ? '✓' : ''), el('span', {}, c.nombre), c.cantidad ? el('small', {}, c.cantidad) : null], function () {
            App.intentar(function () { App.cambiar(function (s) { L.marcarCompra(s, c.id); }); });
          }, 'compra', { 'aria-pressed': String(c.comprado), 'aria-label': c.nombre + (c.comprado ? ', comprado' : ', por comprar') }),
          U.boton('Quitar', function () { App.intentar(function () { App.cambiar(function (s) { L.quitarCompra(s, c.id); }, 'Quitado.'); }); },
            'pequeno discreto', { 'aria-label': 'Quitar ' + c.nombre }));
      })) : null);
    caja.classList.add('lo-mio');
    return caja;
  }

  function menu() {
    var m = N.menuDelDia(App.ui.diaComida, App.perfil, App.estado);
    if (m.permisos.nivel === 'nada') return sinMenu(m.permisos, 'Tu menú');
    var antiguo = N.pesoAntiguo(App.estado);
    var resumen = null;
    if (m.ajuste) {
      resumen = U.tarjeta('Ajusta tus porciones',
        el('div', { class: 'datos' },
          U.dato('Tu meta diaria', 'unas ' + U.num(m.ajuste.meta) + ' kcal'),
          U.dato('Proteína', m.cifras.proteina[0] + ' a ' + m.cifras.proteina[1] + ' g')),
        m.ajuste.cambios.length
          ? [el('p', {}, 'Los platos de este día suman unas ' + U.num(m.base.kcal) + ' kcal y ' + m.base.proteina + ' g de proteína. Para tu meta:'),
            el('ul', {}, m.ajuste.cambios.map(function (c) { return el('li', {}, c); }))]
          : el('p', {}, 'Las porciones de este día ya se ajustan a tu meta.'),
        m.ajuste.fuera ? el('p', { class: 'revisar' }, 'Un nutricionista puede ajustar tus porciones.') : null,
        el('p', { class: 'nota', 'data-titulo': 'Cuándo ajustar otra vez' }, 'Si en 3 o 4 semanas tu peso no sube, suma un banano o medio maduro al día. Si sube más de medio kilo por semana durante 2 o 3 semanas, quítalo.'));
    }
    return [
      antiguo ? el('section', { class: 'tarjeta destacada' },
        el('p', {}, 'Tu último peso es del ' + U.fecha(antiguo, true) + '. Actualízalo para ajustar las cifras.'),
        U.boton('Registrar mi peso', function () { App.ui.progreso = 'peso'; App.ir('progreso'); }, 'ancho')) : null,
      selectorDeDias(),
      el('section', { class: 'portada' }, el('small', { class: 'sobre' }, 'Menú para ganar músculo'),
        el('h2', {}, L.DIAS[App.ui.diaComida]),
        botonWhatsApp('Enviar por WhatsApp', function () { enviarWhatsApp('Enviar las recetas', textoDelDia(m)); })),
      m.platos.map(tarjetaPlato),
      resumen,
      peso(m.permisos.nivel),
      el('p', { class: 'nota', 'data-titulo': 'Sobre este menú' }, N.TEXTOS.menu),
      el('p', { class: 'nota', 'data-titulo': 'Alergias y salud' }, N.TEXTOS.alergias)
    ];
  }

  // Cuánto cocinar por adelantado. Sin cifras, solo el resumen.
  function adelantar(nivel) {
    if (nivel !== 'completo') return U.tarjeta('Para ganar tiempo', el('p', {}, Menu.ADELANTAR));
    return U.tarjeta('Cocina por adelantado',
      Menu.PREPARAR.map(function (m) {
        return el('details', { class: 'adelantar' }, el('summary', {}, m[0]),
          el('ul', {}, m[1].map(function (x) { return el('li', {}, el('b', {}, x[0]), el('span', {}, x[1]), el('em', {}, x[2])); })));
      }),
      el('details', { class: 'adelantar' }, el('summary', {}, 'Cuidados con la comida'),
        el('ul', {}, Menu.SEGURIDAD.map(function (x) { return el('li', {}, x); }))));
  }

  function mercado() {
    var p = N.permisos(App.perfil, App.estado);
    var enviar = botonWhatsApp('Enviar lo que falta por WhatsApp', function () { enviarWhatsApp('Mi mercado', textoDeCompras(p.nivel)); });
    if (p.nivel === 'nada') return [sinMenu(p, 'Mercado', 'La lista del mercado sale de tu menú.'), loMio(), enviar];
    var tengo = App.estado.tengo || [];
    var marcadas = tengo.length || (App.estado.compras || []).some(function (c) { return c.comprado; });
    var extra = N.extrasDeLaSemana(App.perfil, App.estado);
    var mas = !extra ? {} : {
      platano: extra.platano ? '+ ' + Math.ceil(extra.platano / 2) : null,
      papa: extra.papa ? '+ ' + extra.papa * 140 + ' g' : null,
      banano: extra.banano ? '+ ' + extra.banano : null,
      bolsaAvena: extra.avena ? '+ ' + extra.avena * 30 + ' g' : null,
      mani: extra.mani ? '+ ' + extra.mani * 20 + ' g' : null
    };
    return [
      el('p', { class: 'suave' }, 'Toca lo que ya compraste.'),
      enviar,
      loMio(),
      marcadas ? U.botonSeguro('Empezar mercado nuevo', function () {
        App.intentar(function () { App.cambiar(function (s) { L.mercadoNuevo(s); }, 'Lista lista para la semana.'); });
      }, 'ancho neutro') : null,
      Menu.MERCADO.map(function (g) {
        return el('section', { class: 'tarjeta mercado' }, el('h2', {}, g[0]),
          el('ul', { class: 'alimentos' }, g[1].map(function (a) {
            var ya = tengo.indexOf(a[0]) !== -1;
            return el('li', { class: ya ? 'comprado' : '' }, U.boton([D.alimento(a[0], a[1]), el('b', {}, a[1]), el('span', {}, a[2]),
              mas[a[0]] ? el('em', {}, mas[a[0]] + ' por tus porciones') : null], function () {
              App.intentar(function () { App.cambiar(function (s) { L.marcarMercado(s, a[0]); }); });
            }, 'alimento', { 'aria-pressed': String(ya), 'aria-label': a[1] + ', ' + a[2] + (ya ? ', comprado' : '') }));
          })));
      }),
      adelantar(p.nivel),
      el('p', { class: 'nota' }, Menu.COSTO_MERCADO),
      el('p', { class: 'nota' }, 'Para una persona, una semana. Imágenes de referencia.')
    ];
  }

  function suplementos() {
    var p = N.permisos(App.perfil, App.estado);
    if (p.nivel === 'nada' && p.falta) return sinMenu(p, 'Suplementos', 'Para saber si te sirven hace falta tu perfil.');
    if (!p.suplementos) return U.tarjeta('Suplementos', el('p', {}, N.TEXTOS.suplementos));
    return [
      el('p', { class: 'nota', 'data-titulo': '¿Necesito suplementos?' }, N.TEXTOS.opcionales),
      Menu.SUPLEMENTOS.map(function (s) {
        return el('section', { class: 'tarjeta' }, el('small', { class: 'sobre' }, s.etiqueta), el('h2', {}, s.nombre),
          s.puntos.map(function (x) { return el('p', {}, el('b', {}, x[0] + ': '), x[1]); }));
      }),
      U.tarjeta('Antes de tomarlos', el('p', {}, Menu.NO_SIN_CONSULTAR), el('p', {}, Menu.AL_COMPRAR))
    ];
  }

  App.vistas.comida = function () {
    var partes = { menu: menu, mercado: mercado, suplementos: suplementos };
    return [
      U.segmentos([['menu', 'Menú'], ['mercado', 'Mercado'], ['suplementos', 'Suplementos']], App.ui.comida,
        function (v) { App.ui.comida = v; App.pintar(); }, 'Qué ver de alimentación'),
      partes[App.ui.comida]()
    ];
  };
})(this);
