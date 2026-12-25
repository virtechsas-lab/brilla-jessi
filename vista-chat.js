// vista-chat.js — La pantalla del chat. Lo básico lo responde la app gratis; lo
// demás va a Claude a través del programa de este computador.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, C = raiz.Chat, U = raiz.UI, el = U.el;
  var PERMISO = 'migym.chat-permiso';
  var SALUD = 'migym.chat-salud';

  // La conversación queda guardada en este dispositivo hasta que ella la borre.
  var HISTORIA = 'migym.chat-historia';
  var conversacion = null;
  var enfocar = false; // después de enviar, se puede seguir escribiendo sin tocar la caja
  var SUGERIDAS = ['¿Qué me toca hoy?', '¿Qué como hoy?', 'Mi semana', '¿Qué tengo que comprar?', '¿Cómo voy este mes?'];
  var RECIENTE = 30 * 60 * 1000; // solo lo hablado hace poco acompaña una pregunta
  function cargar() {
    if (conversacion) return;
    try {
      conversacion = JSON.parse(App.leer(HISTORIA) || '[]').filter(function (m) {
        return m && (m.rol === 'user' || m.rol === 'assistant') && typeof m.texto === 'string';
      });
    } catch (e) { conversacion = []; }
  }
  function guardar() {
    // La pregunta que aún espera respuesta no se guarda.
    var lista = esperando ? conversacion.slice(0, -1) : conversacion;
    try { App.escribir(HISTORIA, JSON.stringify(lista.slice(-40))); } catch (e) { /* sin espacio: solo dura hasta cerrar */ }
  }
  App.olvidarChat = function () {
    conversacion = []; vuelta += 1; esperando = false; borrador = ''; olvidar();
    try { localStorage.removeItem(HISTORIA); } catch (e) { /* nada que borrar */ }
  };
  var servidor = null; // {listo, motivo, preguntas, limite, pesos, tope} o {listo:false}
  var consultando = false, esperando = false;
  var borrador = '';
  var MEMORIA = 'migym.chat-memoria-2';
  // La memoria anterior podía guardar respuestas equivocadas: se descarta.
  try { localStorage.removeItem('migym.chat-memoria'); } catch (e) { /* nada que borrar */ }
  var vuelta = 0; // al borrar la conversación, lo que venga en camino ya no se muestra
  // Misma pregunta con los mismos datos: no se paga dos veces, ni al volver a abrir.
  var respondidas = null;
  function memoria() {
    if (respondidas) return respondidas;
    try { respondidas = JSON.parse(App.leer(MEMORIA)) || {}; } catch (e) { respondidas = {}; }
    return respondidas;
  }
  function huella(texto) {
    for (var i = 0, h = 5381; i < texto.length; i++) h = (h * 33 + texto.charCodeAt(i)) >>> 0;
    return h.toString(36) + '.' + texto.length;
  }
  function recordar(clave, respuesta) {
    var m = memoria();
    m[clave] = respuesta;
    Object.keys(m).slice(0, -30).forEach(function (k) { delete m[k]; });
    try { App.escribir(MEMORIA, JSON.stringify(m)); } catch (e) { /* sin espacio: solo se recuerda ahora */ }
  }
  function olvidar() {
    respondidas = {};
    try { localStorage.removeItem(MEMORIA); } catch (e) { /* nada que borrar */ }
  }
  // "¿Cómo mejoro?" y "como mejoro" son la misma pregunta.
  function normal(t) { return t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(); }
  function precio(pesos) { return pesos < 1 ? 'menos de $1' : '≈ $' + U.num(Math.round(pesos)); }

  // La IA solo funciona desde el programa de este computador, que guarda la llave.
  // Publicada en internet (celular), el chat responde gratis con los datos del dispositivo y no envía nada.
  function conInteligencia() { return /^(127\.0\.0\.1|localhost)$/.test(location.hostname); }
  App.chatDisponible = function () { return location.protocol.indexOf('http') === 0; };
  var SIN_IA = 'Esa todavía no la sé responder aquí. Puedo ayudarte con tu rutina, tus ejercicios, tu comida, el mercado, tus pesos y tu mes.\n' +
    'Si algo no está bien, no esperes: 123 para una emergencia y línea 106 si necesitas hablar con alguien.';
  function ayudaSi(texto) { return C.hablaDeAyuda(texto) ? C.botonesDeAyuda() : []; }

  function repintar() {
    if (conversacion) guardar();
    if (App.ui.pestana !== 'chat' || App.ui.asistente) return;
    App.pintar(true);
    var ultimo = Array.from(document.querySelectorAll('.burbuja')).pop();
    // Una respuesta larga se muestra desde el principio.
    // Un mensaje de urgencia siempre se lee completo: desde arriba y sin abrir el teclado encima.
    var urge = conversacion && conversacion.length && conversacion[conversacion.length - 1].urgente;
    if (urge) enfocar = false;
    if (ultimo && (urge || ultimo.offsetHeight > window.innerHeight / 2)) ultimo.scrollIntoView({ block: 'start' });
    else if (ultimo) ultimo.parentNode.lastElementChild.scrollIntoView({ block: 'nearest' }); // incluye las sugerencias
    var caja = document.querySelector('.chat-escribir textarea');
    if (enfocar && caja) caja.focus({ preventScroll: true });
  }

  // Lo que hace cada botón de una respuesta.
  function abrirRutina(dia, bloque) {
    App.ir('rutina');
    if (dia !== undefined && dia !== L.diaDeSemana()) { App.ui.verDia = true; App.ui.pill = dia; App.ui.dia = dia; }
    else if (bloque) { App.ui.verDia = true; App.ui.pill = App.ui.dia = L.diaDeSemana(); }
    if (bloque) App.ui.abiertos[bloque] = true;
    App.pintar();
    var nodo = bloque ? document.querySelector('.bloque.' + (bloque === 'calentar' ? 'calentamiento' : 'estiramientos')) : null;
    if (nodo) nodo.scrollIntoView();
  }
  function descansarHoy() {
    var hoja;
    hoja = U.hoja('¿Descansas hoy?', [
      el('p', {}, 'Queda anotado en tu calendario. No cuenta como falta.'),
      U.boton('Sí, hoy descanso', function () {
        hoja.cerrar();
        App.intentar(function () { App.cambiar(function (s) { L.registrarDescanso(s, L.fechaLocal(), true); }, 'Descanso anotado.'); });
      }, 'principal ancho'),
      U.boton('No', function () { hoja.cerrar(); }, 'ancho')
    ]);
  }
  function ejecutar(x) {
    enfocar = false;
    if (x.a === 'rutina') abrirRutina(x.dia);
    else if (x.a === 'elegir') {
      App.intentar(function () { App.cambiar(function (s) { L.elegirSesion(s, L.fechaLocal(), x.dia); }); App.ir('rutina'); });
    }
    else if (x.a === 'empezar') { App.ir('rutina'); App.entrenarHoy(); }
    else if (x.a === 'calentar' || x.a === 'estirar') abrirRutina(x.dia, x.a);
    else if (x.a === 'descansar') descansarHoy();
    else if (x.a === 'asistencia') App.ir('asistencia');
    else if (x.a === 'perfil') App.ir('perfil');
    else if (x.a === 'suplementos') { App.ui.comida = 'suplementos'; App.ir('comida'); }
    else if (x.a === 'video') U.hoja(x.nombre, [App.reproductor(x.catalogoId, x.nombre)]);
    else if (x.a === 'comida' || x.a === 'mercado' || x.a === 'receta') {
      App.ui.comida = x.a === 'mercado' ? 'mercado' : 'menu';
      if (x.dia !== undefined) App.ui.diaComida = x.dia;
      App.ir('comida');
      var plato = x.a === 'receta' ? document.querySelectorAll('details.plato')[x.i] : null;
      if (plato) { plato.open = true; plato.scrollIntoView(); }
    } else if (x.a === 'progreso') {
      App.ui.progreso = x.seccion;
      if (x.ejercicio) App.ui.ejercicio = x.ejercicio;
      App.ir('progreso');
    }
  }

  function consultarEstado() {
    if (consultando) return;
    consultando = true;
    fetch('chat/estado', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).catch(function () {
      return { listo: false, motivo: 'Cierra la app y vuelve a abrirla con el acceso Brilla del Escritorio. Si sigue igual, reinicia el computador.' };
    }).then(function (s) { servidor = s; repintar(); });
  }

  function preguntar(texto, conIA, escrita) {
    var pregunta = texto.trim();
    if (!pregunta || esperando) return;
    cargar();
    enfocar = !!escrita;
    borrador = '';
    if (!conIA) {
      var ultima = conversacion[conversacion.length - 1];
      var propia = (ultima && ultima.rol === 'assistant' && ultima.t > Date.now() - RECIENTE && C.seguirHilo(pregunta, ultima.acciones)) || C.detectar(pregunta, App.estado, App.perfil);
      if (propia) {
        conversacion.push({ rol: 'user', texto: pregunta, t: Date.now() });
        conversacion.push({ rol: 'assistant', texto: propia.texto, t: Date.now(), pie: 'Gratis · de tus datos', urgente: propia.urgente,
          privada: propia.privada, acciones: propia.acciones, sugerencias: propia.sugerencias,
          conIA: propia.urgente || propia.saludo || propia.sinIA ? null : pregunta });
        repintar();
        return;
      }
    }
    if (!conInteligencia()) {
      var idea = C.sinInteligencia(pregunta, App.estado, App.perfil);
      if (idea) {
        conversacion.push({ rol: 'user', texto: pregunta, t: Date.now() });
        conversacion.push({ rol: 'assistant', texto: idea.texto, t: Date.now(), pie: 'Gratis · de tus datos', privada: idea.privada, acciones: idea.acciones, sugerencias: idea.sugerencias });
        repintar();
        return;
      }
      conversacion.push({ rol: 'user', texto: pregunta, t: Date.now() });
      conversacion.push({ rol: 'assistant', texto: SIN_IA, t: Date.now(), acciones: C.botonesDeAyuda(), sugerencias: SUGERIDAS });
      repintar();
      return;
    }
    var conSalud = App.leer(SALUD) === '1';
    var contexto = C.contexto(App.estado, App.perfil, L.fechaLocal(), conSalud);
    // Acompaña el último intercambio distinto de esta misma pregunta.
    var previos = conversacion.filter(function (m) { return !m.error && m.t > Date.now() - RECIENTE; });
    var historial = [];
    for (var i = 0; i + 1 < previos.length; i += 2) {
      if (normal(previos[i].texto) === normal(pregunta)) continue;
      historial.push({ rol: 'user', texto: previos[i].texto },
        { rol: 'assistant', texto: previos[i + 1].privada && !conSalud ? 'La app respondió con datos suyos.'
          : C.paraEnviar(previos[i + 1].texto, App.perfil, L.fechaLocal(), conSalud) });
    }
    historial = historial.slice(-2);
    var hilo = C.dependeDelHilo(pregunta) ? JSON.stringify(historial) : '';
    var clave = huella(normal(pregunta) + '|' + hilo + '|' + contexto);
    if (memoria()[clave]) {
      conversacion.push({ rol: 'user', texto: pregunta, t: Date.now() });
      conversacion.push({ rol: 'assistant', texto: memoria()[clave], t: Date.now(), acciones: ayudaSi(memoria()[clave]), pie: 'Gratis · ya lo habías preguntado' });
      repintar();
      return;
    }
    var mia = vuelta;
    conversacion.push({ rol: 'user', texto: pregunta, t: Date.now() });
    esperando = true;
    repintar();
    fetch('chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Jessi': '1' },
      body: JSON.stringify({ pregunta: pregunta, historial: historial, contexto: contexto })
    }).then(function (r) { return r.json(); }).catch(function () {
      return { error: 'No pude comunicarme con el programa de la app. Ciérrala y ábrela de nuevo.' };
    }).then(function (r) {
      if (r.limite) servidor = Object.assign({}, servidor, { preguntas: r.preguntas, limite: r.limite, pesos: r.pesos, tope: r.tope });
      if (mia !== vuelta) { repintar(); return; }
      esperando = false;
      if (r.respuesta) {
        // Una respuesta cortada o negada no se guarda: la próxima vez se intenta de nuevo.
        if (!r.incompleta) recordar(clave, r.respuesta);
        conversacion.push({ rol: 'assistant', texto: r.respuesta, t: Date.now(), acciones: ayudaSi(r.respuesta), sugerencias: ['¿Qué me toca hoy?', '¿Qué como hoy?'],
          pie: r.modelo + ' · ' + precio(r.costo) + (r.de_memoria ? ' · con caché' : '') });
      } else {
        // La pregunta sin respuesta no se reenvía como historial.
        conversacion[conversacion.length - 1].error = true;
        conversacion.push({ rol: 'assistant', texto: r.error || 'No hubo respuesta.', error: true, acciones: C.botonesDeAyuda() });
        borrador = pregunta;
      }
      repintar();
    });
  }

  function permiso() {
    var casilla = el('input', { type: 'checkbox', checked: App.leer(SALUD) === '1' });
    return U.tarjeta('Antes de preguntar',
      el('p', {}, 'Tu pregunta, lo último que hablaron, tu rutina, tus entrenamientos y cómo llegas hoy (incluido si marcaste dolor) se envían a Anthropic, la empresa de Claude.'),
      el('p', {}, 'Tus avisos y limitaciones de salud, medidas, peso y estatura solo se envían si marcas la casilla. Por seguridad, la app puede pedirle que no proponga entrenar o no dé menús, sin decir por qué.'),
      el('label', { class: 'linea' }, casilla, el('span', {}, 'Enviar también mi salud, medidas, peso y estatura')),
      el('p', {}, 'Lo básico se responde gratis. Cada pregunta con inteligencia artificial cuesta alrededor de $1. Puede equivocarse y no reemplaza a un profesional.'),
      U.boton('Acepto, activar', function () {
        App.intentar(function () {
          App.escribir(SALUD, casilla.checked ? '1' : '0');
          App.escribir(PERMISO, '1');
          repintar();
        });
      }, 'principal ancho'));
  }

  function formulario() {
    if (!conInteligencia()) return cajaDeEscribir();
    if (!servidor) { consultarEstado(); return el('p', { class: 'suave' }, 'Conectando…'); }
    if (!servidor.listo) {
      return U.tarjeta('El chat con IA no está listo', el('p', {}, servidor.motivo),
        U.boton('Volver a intentar', function () { servidor = null; consultando = false; repintar(); }, 'ancho'));
    }
    if (App.leer(PERMISO) !== '1') return permiso();
    var conSalud = App.leer(SALUD) === '1';
    // Sueltos en la pantalla para que la caja se quede fija abajo mientras conversa.
    return [
      cajaDeEscribir(),
      el('p', { class: 'chat-gasto' }, 'Hoy: ' + servidor.preguntas + ' de ' + servidor.limite + ' preguntas con IA · ≈ $' + U.num(servidor.pesos) +
        ' de $' + U.num(servidor.tope)),
      U.boton(conSalud ? '✓ Envía mi salud y medidas (tocar para dejar de enviar)' : 'No envía mi salud ni medidas (tocar para enviarlas)', function () {
        App.intentar(function () { App.escribir(SALUD, conSalud ? '0' : '1'); repintar(); });
      }, 'pequeno discreto chat-salud', { 'aria-pressed': String(conSalud) })
    ];
  }

  function cajaDeEscribir() {
    var entrada = el('textarea', { rows: 2, maxlength: 500, placeholder: 'Escribe tu pregunta…', 'aria-label': 'Tu pregunta' });
    entrada.value = borrador;
    entrada.addEventListener('input', function () { borrador = entrada.value; });
    entrada.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); preguntar(entrada.value, false, true); }
    });
    return el('div', { class: 'chat-escribir' }, entrada,
      U.boton('Enviar', function () { preguntar(entrada.value, false, true); }, 'principal', { disabled: esperando }));
  }

  function fichas(lista) {
    return el('div', { class: 'chat-gratis', role: 'group', 'aria-label': 'Preguntas sugeridas' }, lista.map(function (s) {
      return U.boton(s, function () { preguntar(s); }, 'pequeno');
    }));
  }

  function burbuja(m, ultima) {
    var mia = m.rol === 'user';
    return [
      el('div', { class: 'burbuja ' + (mia ? 'mia' : 'suya') + (m.urgente || (m.error && !mia) ? ' fallo' : '') },
        el('p', {}, m.texto),
        m.acciones && m.acciones.length ? el('div', { class: 'chat-acciones' }, m.acciones.map(function (x) {
          if (x.a === 'llamar') return el('a', { class: 'llamar', href: 'tel:' + x.numero }, x.t);
          return U.boton(x.t, function () { ejecutar(x); }, 'pequeno principal');
        })) : null,
        m.pie && !m.urgente ? el('small', {}, m.pie) : null,
        // Si la respuesta gratis no era lo que buscaba, puede pagar la de la IA.
        ultima && m.conIA && servidor && servidor.listo && App.leer(PERMISO) === '1'
          ? U.boton('Preguntar a la IA (≈ $1)', function () { var p = m.conIA; m.conIA = null; preguntar(p, true); }, 'pequeno discreto') : null),
      ultima && !mia && m.sugerencias && m.sugerencias.length ? fichas(m.sugerencias) : null
    ];
  }

  App.vistas.chat = function () {
    cargar();
    consultando = servidor ? consultando : false;
    return [
      U.boton([U.icono('atras'), 'Volver a la rutina'], function () { App.ir('rutina'); }, 'discreto'),
      el('h2', {}, 'Pregúntale a tu app'),
      conversacion.length ? null : [el('p', { class: 'suave' }, 'Pregunta por tu rutina, un ejercicio, tu comida o el mercado.'), fichas(SUGERIDAS)],
      el('div', { class: 'chat-mensajes', role: 'log', 'aria-live': 'polite' }, conversacion.map(function (m, i) {
        return burbuja(m, i === conversacion.length - 1);
      }), esperando ? el('div', { class: 'burbuja suya pensando' }, el('p', {}, 'Pensando…')) : null),
      formulario(),
      conversacion.length ? [U.boton('Borrar la conversación', function () { App.olvidarChat(); repintar(); }, 'ancho discreto'),
        el('p', { class: 'chat-nota' }, 'La conversación queda guardada en este dispositivo.')] : null
    ];
  };

  // Al entrar se vuelve a consultar el gasto del día.
  App.abrirChat = function () {
    servidor = null;
    consultando = false;
    App.ir('chat');
  };
})(this);
