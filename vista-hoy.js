// vista-hoy.js — La tarjeta "Hoy te toca": la app decide qué entrenar y ella
// solo responde cómo llega, con uno o dos toques.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, S = raiz.Sesion, D = raiz.Decidir, E = raiz.Entreno, M = raiz.Musculos;
  var U = raiz.UI, el = U.el;

  var CARAS = { bien: 'bien', cansada: 'bateria', agujetas: 'fuego', tiempo: 'reloj', dolor: 'dolor' }; // íconos de un solo color

  // Una rutina sin plan solo trae el nombre del día: "Lunes" no dice qué se entrena.
  App.tituloSesion = function (t) { return L.DIAS.indexOf(t) === -1 ? t : 'Tu entreno de hoy'; };

  App.chequeoDeHoy = function () {
    var hoy = L.fechaLocal();
    return (App.estado.chequeos || []).find(function (c) { return c.fecha === hoy; }) || null;
  };

  App.decision = function () {
    return D.decidir(App.estado, App.perfil, E.pendiente(), L.fechaLocal(), App.chequeoDeHoy());
  };

  // Un entrenamiento de otro día no se pregunta: si tiene series, se guarda con su fecha.
  App.resolverPendiente = function () {
    var p = E.pendiente();
    if (!p || p.fecha >= L.fechaLocal()) return;
    if (!S.avance(p).hechas) { E.olvidar(); return; }
    try {
      var copia = JSON.parse(JSON.stringify(App.estado));
      S.terminar(copia, p);
      App.escribir(App.CLAVES.datos, JSON.stringify(copia));
      App.estado = copia;
      E.olvidar();
      U.avisar('Guardé tu entrenamiento del ' + U.fecha(p.fecha) + ' con las series que marcaste.');
    } catch (e) { U.avisar('No pude guardar el entrenamiento anterior: ' + e.message, true); }
  };

  function responder(respuesta, zonas) {
    App.ui.preguntaZona = false;
    App.ui.zonas = [];
    App.intentar(function () {
      App.cambiar(function (s) { L.registrarChequeo(s, { fecha: L.fechaLocal(), respuesta: respuesta, zonas: zonas }); });
    });
    verTarjeta();
  }

  // La respuesta cambia la tarjeta: si su comienzo quedó arriba, fuera de la vista, se vuelve a él.
  function verTarjeta() {
    var t = document.querySelector('.hoy-card');
    if (t && t.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, t.getBoundingClientRect().top + window.scrollY - 12));
  }

  function descansar(activo) {
    App.intentar(function () {
      App.cambiar(function (s) { L.registrarDescanso(s, L.fechaLocal(), activo); },
        activo ? 'Descanso anotado.' : 'Quité el descanso.');
    });
  }
  function botonDescanso() {
    if (L.fechasDeGym(App.estado).has(L.fechaLocal())) return null;
    return U.boton('Hoy descanso', function () { descansar(true); }, 'enlace descansar', { 'aria-label': 'Hoy descanso' });
  }

  // "Quiero ir al gym": se muestran sus sesiones, con la recomendada primero.
  function elegirOtra() {
    var respuesta = chequeo();
    var o = D.opciones(App.estado, App.perfil, L.fechaLocal(), respuesta);
    var ninguna = o.sesiones.length > 0 && o.sesiones.every(function (s) { return s.imposible; });
    var algunaNo = o.sesiones.some(function (s) { return s.imposible; });
    var dias = M.resumenMes(App.estado, L.fechaLocal().slice(0, 7));
    var hoja;
    hoja = U.hoja('¿Qué entrenamos?', [
      ultimoLinea(),
      el('div', { class: 'chips-carga' },
        el('span', {}, o.seguidos + (o.seguidos === 1 ? ' día seguido' : ' días seguidos')),
        el('span', {}, o.enSeis + ' de los últimos 6'),
        dias.faltan.length && dias.zonas.length ? el('span', {}, 'Sin trabajar: ' + dias.faltan.map(M.nombre).join(', ')) : null),
      o.mucha ? el('p', { class: 'consejo-descanso' }, 'Llevas varios días: te conviene descansar. Si vas, será una versión suave.') : null,
      o.aviso ? el('p', { class: 'consejo-descanso' }, o.aviso)
        : ninguna ? el('p', { class: 'consejo-descanso' }, 'Con cómo llegas hoy, lo mejor es descansar.') : null,
      o.sesiones.length ? el('div', { class: 'opciones-sesion' }, o.sesiones.map(function (s) {
        return U.boton([
          s.recomendada ? el('small', {}, U.icono('estrella'), 'Recomendada') : null,
          el('b', {}, s.titulo),
          el('span', {}, s.nombreDia + ' en tu semana · ' + s.razon)
        ], function () {
          hoja.cerrar();
          App.ui.verDia = false;
          App.intentar(function () { App.cambiar(function (e) { L.elegirSesion(e, L.fechaLocal(), s.dia); }); });
          window.scrollTo(0, 0);
        }, 'sesion-opcion' + (s.recomendada ? ' recomendada' : '') + (s.choca ? ' choca' : ''),
        { 'aria-label': s.titulo + '. ' + s.razon + (s.recomendada ? '. Recomendada' : ''), disabled: !!s.imposible });
      })) : el('p', {}, 'Con lo que marcaste en salud no quedan sesiones disponibles. Consulta antes de entrenar.'),
      respuesta && algunaNo ? U.boton('Ya me siento distinto: cambiar mi respuesta', function () {
        hoja.cerrar();
        App.intentar(function () { App.cambiar(function (s) { L.quitarChequeo(s, L.fechaLocal()); }); });
        elegirOtra();
      }, 'enlace') : null
    ]);
  }

  function botonIr() { return U.boton('Quiero ir al gym', elegirOtra, 'ancho quiero-ir', { 'aria-label': 'Quiero ir al gym' }); }

  function botonOtra() { return U.boton('Quiero entrenar otra cosa', elegirOtra, 'ancho otra-cosa', { 'aria-label': 'Quiero entrenar otra cosa' }); }

  function quitarEleccion() {
    return U.boton('Volver a la sugerencia de la app', function () {
      App.intentar(function () { App.cambiar(L.quitarEleccion); });
    }, 'enlace');
  }

  function cambiarRespuesta(corto) {
    return U.boton(corto || 'Cambiar mi respuesta', function () {
      App.intentar(function () { App.cambiar(function (s) { L.quitarChequeo(s, L.fechaLocal()); }); });
    }, 'enlace', { 'aria-label': 'Cambiar mi respuesta' });
  }
  // "Hoy llegas: bien · Cambiar": dice lo que respondió y deja cambiarlo ahí mismo.
  function comoLlega() {
    var c = chequeo(), r = c && D.RESPUESTAS.find(function (x) { return x[0] === c.respuesta; });
    if (!r) return cambiarRespuesta();
    return el('div', { class: 'como-llega' }, U.icono(CARAS[r[0]]),
      el('span', {}, 'Hoy llegas: ', el('b', {}, r[1].toLowerCase())), cambiarRespuesta('Cambiar'));
  }

  // Se pueden marcar varias zonas y luego "Listo".
  function preguntaZonas() {
    var elegidas = App.ui.zonas;
    var listo = U.boton('Listo', function () { responder('agujetas', elegidas.slice()); }, 'principal ancho listo',
      { disabled: !elegidas.length });
    return el('div', { class: 'pregunta' },
      el('p', { class: 'titulo-pregunta' }, '¿Dónde sientes las agujetas?'),
      el('p', { class: 'ayuda' }, 'Puedes marcar varias. ¿Quieres entrenar otra cosa? Toca "Volver" y luego "Quiero entrenar otra cosa".'),
      el('div', { class: 'zonas' }, D.ZONAS.map(function (z) {
        var ultima = M.ultimaVez(App.estado, z, L.fechaLocal());
        var b = U.boton([el('span', {}, z.charAt(0).toUpperCase() + z.slice(1)),
          el('small', {}, ultima ? (ultima.dias === 1 ? 'ayer' : 'hace ' + ultima.dias + ' d') : 'sin registro')], function () {
          var i = elegidas.indexOf(z);
          if (i === -1) elegidas.push(z); else elegidas.splice(i, 1);
          b.setAttribute('aria-pressed', String(i === -1));
          listo.disabled = !elegidas.length;
        }, '', { 'aria-pressed': String(elegidas.indexOf(z) !== -1), 'aria-label': z.charAt(0).toUpperCase() + z.slice(1) });
        return b;
      }), U.boton('Todo el cuerpo', function () { responder('agujetas', ['varias']); })),
      listo,
      el('p', { class: 'ayuda' }, 'Si hay hinchazón fuerte u orina oscura, ve a urgencias.'),
      U.boton('Volver', function () { App.ui.preguntaZona = false; App.ui.zonas = []; App.pintar(true); }, 'enlace'));
  }

  function pregunta() {
    if (App.ui.preguntaZona) return preguntaZonas();
    return el('div', { class: 'pregunta' },
      el('p', { class: 'titulo-pregunta' }, '¿Cómo llegas hoy?'),
      el('div', { class: 'respuestas' }, D.RESPUESTAS.map(function (r) {
        return U.boton([el('span', { class: 'cara', 'aria-hidden': 'true' }, U.icono(CARAS[r[0]])), el('span', {}, r[1])], function () {
          if (r[0] === 'agujetas') { App.ui.preguntaZona = true; App.pintar(true); } else responder(r[0]);
        }, 'respuesta ' + r[0], { 'aria-label': r[1] });
      })),
      el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), '¿Agujetas o dolor?'),
        el('p', {}, el('b', {}, 'Agujetas: '), D.RESPUESTAS[2][2]),
        el('p', {}, el('b', {}, 'Dolor: '), D.RESPUESTAS[4][2])));
  }

  App.entrenarHoy = function () {
    // Se vuelve a decidir al tocar: la app puede llevar abierta desde ayer.
    App.resolverPendiente();
    var d = App.decision();
    if (d.tipo !== 'entrenar') { App.pintar(); return; }
    var sesion;
    App.intentar(function () { sesion = S.desdeDecision(App.estado, d); });
    if (sesion) App.abrirSesion(sesion);
  };

  // Lo último que entrenó, según su asistencia: así lo de Asistencia y lo de hoy van de la mano.
  function ultimoLinea() {
    var texto = M.textoUltimo(App.estado, L.fechaLocal());
    return texto ? el('p', { class: 'ultimo' }, U.icono('reloj'), el('span', {}, texto)) : null;
  }

  // "Rutina sugerida para hoy" + ", Jessi"
  function paraTi(base) {
    var n = App.usuaria().nombre;
    return n ? base + ', ' + n : base;
  }

  var FRASES = ['Empieza la semana con todo.', 'Cada día suma.', 'Tu constancia se nota.', 'Hoy es un buen día para brillar.',
    'Lo estás haciendo muy bien.', 'Disfruta tu sábado.', 'Descansar también es avanzar.'];
  App.saludo = function () {
    var u = App.usuaria();
    if (!u.nombre) return null;
    return el('div', { class: 'saludo' }, App.avatar('m'),
      el('div', {}, el('b', {}, 'Hola, ' + u.nombre), el('small', {}, FRASES[L.diaDeSemana()])));
  };
  // Una sola vez: pide el nombre para personalizar. "Ahora no" lo deja para después.
  App.tarjetaPersonaliza = function () {
    if (App.usuaria().nombre || App.leer(App.CLAVES.hazlaTuya) === '1') return null;
    return U.tarjeta('Hazla tuya',
      el('p', {}, '¿Cómo te llamas?'),
      U.formulario([U.campo('Tu nombre', 'nombre', { maxlength: 20, placeholder: 'Ej. Jessi' })], 'Guardar', function (d) {
        if (!String(d.nombre || '').trim()) throw new Error('Escribe tu nombre o toca "Ahora no".');
        App.ponerNombreUsuaria(d.nombre);
        App.pintar(true);
      }),
      el('div', { class: 'fila' },
        U.boton('Subir mi foto', function () { App.ir('perfil'); }, 'pequeno'),
        U.boton('Ahora no', function () { App.intentar(function () { App.escribir(App.CLAVES.hazlaTuya, '1'); App.pintar(true); }); }, 'pequeno discreto')));
  };

  App.tarjetaHoy = function (d) {
    function tarjeta(clase, hijos) {
      return el('section', { class: 'hoy-card ' + clase, 'aria-live': 'polite' }, hijos);
    }
    var fuenteHoy = L.diaFuente(App.estado, L.diaDeSemana(), L.fechaLocal());
    var hoyLibre = !App.estado.rutina.some(function (x) { return x.dia === fuenteHoy; });
    function libre() { return hoyLibre ? el('p', { class: 'libre' }, 'Es tu día libre: puedes recuperar o descansar.') : null; }
    var suya = !!(App.estado.eleccion && App.estado.eleccion.fecha === L.fechaLocal());
    if (d.tipo === 'preguntar') {
            return tarjeta('pide', [
        el('small', { class: 'sobre' }, suya ? paraTi('Hoy escogiste') : paraTi('Rutina sugerida para hoy')),
        el('h2', {}, App.tituloSesion(d.sesion.titulo)),
        ultimoLinea(),
        libre(),
        d.aviso ? el('p', { class: 'libre' }, d.aviso) : null,
        pregunta(),
        el('div', { class: 'mas-opciones' }, suya ? quitarEleccion() : null, botonOtra(), botonDescanso())
      ]);
    }
    if (d.tipo === 'entrenar') {
      var series = d.ejercicios.reduce(function (t, x) { return t + x.series; }, 0);
      return tarjeta('lista', [
        el('small', { class: 'sobre' }, d.suya ? paraTi('Hoy escogiste') : paraTi('Rutina sugerida para hoy')),
        el('h2', {}, App.tituloSesion(d.titulo)),
        d.razon === 'Es la de tu semana.' ? null : el('p', { class: 'porque' }, d.razon),
        ultimoLinea(),
        libre(),
        d.aviso ? el('p', { class: 'libre' }, d.aviso) : null,
        comoLlega(),
        el('div', { class: 'chips' },
          el('span', {}, d.ejercicios.length + ' ejercicios · ' + series + ' series'),
          d.cardio ? el('span', {}, 'Al final: ' + d.cardio + ' min de cardio') : null),
        U.boton([U.icono('play'), 'Empezar'], App.entrenarHoy, 'principal grande ancho'),
        el('div', { class: 'mas-opciones' }, suya ? quitarEleccion() : null, botonOtra(), botonDescanso())
      ]);
    }
    if (d.tipo === 'continuar') {
      var p = E.pendiente(), a = S.avance(p);
      return tarjeta('lista', [
        el('small', { class: 'sobre' }, 'Hoy'),
        el('h2', {}, 'Sigue donde ibas'),
        el('p', { class: 'porque' }, a.hechas + ' de ' + a.total + ' series hechas.'),
        U.boton([U.icono('play'), 'Continuar'], function () {
          var actual = E.pendiente();
          if (actual && actual.fecha === L.fechaLocal()) App.abrirSesion(actual);
          else { App.resolverPendiente(); App.pintar(); }
        }, 'principal grande ancho')
      ]);
    }
    if (d.tipo === 'descanso' && d.hecho !== null) {
      return tarjeta('descansa', [
        el('span', { class: 'emoji', 'aria-hidden': 'true' }, U.icono('trofeo')),
        el('h2', {}, paraTi('¡Listo por hoy') + '!'),
        el('p', { class: 'porque' }, 'Ya entrenaste. Para cerrar, estira.'),
        U.boton('Estirar', App.irAEstirar, 'principal grande ancho')
      ]);
    }
    if (d.tipo === 'aclarar') {
      // La sesión de ese músculo: un toque y entra directo, sin más preguntas.
      var sesionZona = D.sesiones(App.estado).find(function (s) { return s.zonas.indexOf(d.zona) !== -1; });
      return tarjeta('pide', [
        el('small', { class: 'sobre' }, paraTi('Revisemos tu respuesta')),
        el('h2', {}, '¿Seguro que son agujetas?'),
        el('p', { class: 'porque' }, d.texto),
        ultimoLinea(),
        sesionZona ? U.boton('Sí, entrenar ' + d.zona, function () {
          App.ui.verDia = false;
          App.intentar(function () {
            App.cambiar(function (s) {
              var hoy = L.fechaLocal();
              L.quitarChequeo(s, hoy);
              L.registrarChequeo(s, { fecha: hoy, respuesta: 'bien' }, hoy);
              L.elegirSesion(s, hoy, sesionZona.dia);
            });
          });
          window.scrollTo(0, 0);
        }, 'principal grande ancho entrenar-zona', { 'aria-label': 'Sí, entrenar ' + d.zona }) : null,
        botonOtra(),
        cambiarRespuesta(),
        botonDescanso()
      ]);
    }
    var esDescanso = d.tipo === 'descanso';
    var respondido = chequeo();
    return tarjeta(esDescanso ? 'descansa' : d.pausa ? 'alto en-pausa' : 'alto', [
      el('span', { class: 'emoji', 'aria-hidden': 'true' }, U.icono(esDescanso ? 'luna' : d.pausa ? 'pausa' : 'alto')),
      el('h2', {}, esDescanso ? paraTi('Hoy descansas') : d.pausa ? 'Estás en pausa' : 'Hoy no entrenes'),
      el('p', { class: 'porque' }, d.texto.replace(/^(Hoy (descansas|no entrenes)|Estás en pausa)\.\s*/, '')),
      esDescanso ? ultimoLinea() : null,
      esDescanso ? botonIr() : null,
      d.elegido ? U.boton('Deshacer descanso', function () { descansar(false); }, 'ancho') : null,
      d.cambiado ? U.boton('Deshacer el cambio de día', function () {
        App.intentar(function () { App.cambiar(L.quitarCambioDeDia, 'Volviste a tus días de siempre.'); });
      }, 'ancho') : null,
      respondido && respondido.respuesta === 'dolor'
        ? el('a', { class: 'llamar', href: 'tel:123' }, 'Llamar al 123') : null,
      d.pausa ? U.boton('Terminar la pausa', function () {
        App.intentar(function () { App.cambiar(function (s) { L.terminarPausa(s); }, 'Pausa terminada.'); });
      }, 'ancho') : null,
      d.salud ? U.boton('Actualizar mi salud', function () { App.abrirAsistente(1, 'salud'); }, 'ancho') : null,
      respondido && !d.elegido && !d.cambiado ? cambiarRespuesta() : null,
      suya ? quitarEleccion() : null
    ]);
  };

  function chequeo() { return App.chequeoDeHoy(); }

  App.irAEstirar = function () {
    App.ui.verDia = false;
    App.ui.abiertos.estirar = true;
    App.pintar();
    var bloque = document.querySelector('.estiramientos');
    if (bloque) bloque.scrollIntoView();
  };
})(this);
