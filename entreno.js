// entreno.js — Pantalla del modo entrenamiento: un ejercicio a la vez, marcar
// series, cronómetro de descanso, cardio del día y cierre.
(function (raiz) {
  'use strict';

  var U = raiz.UI, S = raiz.Sesion, el = U.el;
  var CLAVE = 'migym.sesion';
  var DESCANSOS = [60, 90, 120];

  // La sesión en curso se guarda aparte: si se cierra el celular, no se pierde.
  function pendiente() {
    try {
      var s = JSON.parse(localStorage.getItem(CLAVE));
      return s && Array.isArray(s.ejercicios) && s.ejercicios.length &&
        s.ejercicios.every(function (e) { return e && Array.isArray(e.series); }) ? s : null; // dañada: se ignora
    } catch (e) { return null; }
  }
  function recordar(s) {
    try { localStorage.setItem(CLAVE, JSON.stringify(s)); }
    catch (e) { U.avisar('No pude guardar la sesión en curso. No cierres la app.', true); }
  }
  function olvidar() { try { localStorage.removeItem(CLAVE); } catch (e) { /* nada que borrar */ } }

  // Sonido corto para el final del descanso. El navegador solo deja crearlo
  // después de un toque, por eso se prepara al marcar una serie.
  var audio = null;
  function prepararSonido() {
    var Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    try {
      if (!audio) audio = new Contexto();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function sonar() {
    if (!audio) return;
    [0, 0.25, 0.5].forEach(function (inicio, i) {
      var tono = audio.createOscillator(), volumen = audio.createGain();
      var t = audio.currentTime + inicio;
      tono.frequency.value = i === 2 ? 1175 : 880;
      volumen.gain.setValueAtTime(0.0001, t);
      volumen.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      tono.connect(volumen);
      volumen.connect(audio.destination);
      tono.start(t);
      tono.stop(t + 0.2);
    });
  }

  // opciones: video, tecnica, ultima, consejo, aviso, antes, alternativas, nombre,
  // reemplazo, guardarDescanso, guardar, alDolor, alEstirar, alCerrar
  function abrir(sesion, opciones) {
    var capa = el('div', { class: 'entreno', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Entrenamiento' });
    var descanso = null; // { fin, total, reloj }
    var candado = null;
    var guardada = false;
    var ultimoToque = {};
    document.body.append(capa);
    document.body.classList.add('entrenando');
    fondoQuieto(true);

    // Evita que la pantalla se apague. El permiso se pierde al salir a otra app
    // (por ejemplo YouTube), así que se vuelve a pedir al regresar.
    function mantenerPantalla() {
      if (!navigator.wakeLock || document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(function (c) { candado = c; }).catch(function () {});
    }
    document.addEventListener('visibilitychange', mantenerPantalla);
    mantenerPantalla();

    // Lo de atrás no se alcanza con el teclado ni con el lector de pantalla.
    function fondoQuieto(si) {
      document.querySelectorAll('body > header, body > main, body > nav').forEach(function (n) { n.inert = si; });
    }

    function cerrar() {
      pararDescanso();
      fondoQuieto(false);
      document.removeEventListener('visibilitychange', mantenerPantalla);
      if (candado) candado.release().catch(function () {});
      capa.remove();
      document.body.classList.remove('entrenando');
      opciones.alCerrar();
    }

    function pararDescanso() {
      if (!descanso) return;
      clearInterval(descanso.reloj);
      descanso = null;
      var p = capa.querySelector('.descanso');
      if (p) p.remove();
    }

    // El descanso es una barra delgada sobre los botones: no tapa nada.
    function empezarDescanso(segundos) {
      pararDescanso();
      var anillo = U.anillo(1, String(segundos), '');
      var panel = el('div', { class: 'descanso', role: 'timer' },
        anillo, el('b', {}, 'Descansa'),
        U.boton('+15 s', function () { descanso.fin += 15000; descanso.total += 15; tic(); }),
        U.boton('Saltar descanso', pararDescanso, 'principal'));
      var pie = capa.querySelector('.entreno-pie');
      if (pie) pie.prepend(panel);
      descanso = { fin: Date.now() + segundos * 1000, total: segundos, reloj: null };
      function tic() {
        if (!descanso) return;
        var quedan = Math.ceil((descanso.fin - Date.now()) / 1000);
        if (quedan <= 0) {
          pararDescanso();
          sonar();
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          U.avisar('¡Listo! A la siguiente serie.');
          return;
        }
        anillo.actualizar(quedan / descanso.total, String(quedan));
      }
      descanso.reloj = setInterval(tic, 250);
    }

    function control(etiqueta, valor, paso, minimo, alCambiar) {
      var entrada = el('input', { inputmode: 'decimal', 'aria-label': etiqueta, value: String(valor).replace('.', ',') });
      entrada.addEventListener('input', function () { alCambiar(entrada.value); });
      function mover(delta) {
        var n = raiz.Logica.leerNumero(entrada.value);
        n = Math.max(minimo, Math.round(((n === null ? minimo : n) + delta) * 100) / 100);
        entrada.value = String(n).replace('.', ',');
        alCambiar(n);
      }
      return el('div', { class: 'control' },
        U.boton(U.icono('menos'), function () { mover(-paso); }, 'redondo', { 'aria-label': 'Bajar ' + etiqueta }),
        entrada,
        U.boton(U.icono('mas'), function () { mover(paso); }, 'redondo', { 'aria-label': 'Subir ' + etiqueta }));
    }

    function filaSerie(e, i, j) {
      var s = e.series[j];
      var unidad = e.unidad === 's' ? 'segundos' : 'repeticiones';
      return el('li', { class: 'serie' + (s.hecha ? ' hecha' : '') },
        el('span', { class: 'numero' }, String(j + 1)),
        el('div', { class: 'controles' },
          el('div', {}, el('small', {}, 'kg'),
            control('kilos serie ' + (j + 1), s.peso, 2.5, 0, function (v) { s.peso = v; s.hecha = false; actualizar(j); })),
          el('div', {}, el('small', {}, e.unidad === 's' ? 'segundos' : 'reps'),
            control(unidad + ' serie ' + (j + 1), s.reps, e.unidad === 's' ? 5 : 1, 1, function (v) { s.reps = v; s.hecha = false; actualizar(j); }))),
        U.boton(U.icono('check'), function () {
          prepararSonido();
          // Un doble toque sin querer no desmarca lo que acaba de marcar.
          var clave = i + '-' + j;
          if (Date.now() - (ultimoToque[clave] || 0) < 500) return;
          try {
            var hecha = S.marcar(sesion, i, j);
            ultimoToque[clave] = Date.now();
            recordar(sesion);
            refrescar();
            U.quitarAviso(); // el error anterior ya no aplica
            var queda = S.avance(sesion);
            if (hecha && queda.hechas < queda.total) empezarDescanso(e.descanso);
            else pararDescanso();
          } catch (err) { U.avisar(err.message, true); }
        }, 'marcar', { 'aria-pressed': String(s.hecha), 'aria-label': 'Serie ' + (j + 1) + ' hecha' }));
    }

    // Cambiar un número desmarca la serie sin redibujar (no se cierra el teclado).
    function actualizar(j) {
      var fila = capa.querySelectorAll('.serie')[j];
      fila.classList.remove('hecha');
      fila.querySelector('.marcar').setAttribute('aria-pressed', 'false');
      recordar(sesion);
    }

    function guardar() {
      try {
        var r = opciones.guardar(sesion);
        olvidar();
        final(r);
      } catch (e) {
        U.avisar(e.message, true);
        pintar();
      }
    }

    // Si el día tiene cardio, se pregunta antes de guardar.
    function terminarSesion() {
      if (sesion.cardio && sesion.cardioMinutos === undefined) pasoCardio();
      else guardar();
    }

    function pasoCardio() {
      pararDescanso();
      var minutos = U.campoNumero('Minutos que hiciste', 'minutos', sesion.cardio.minutos);
      var error = el('p', { class: 'error-formulario', role: 'alert' });
      capa.replaceChildren(el('div', { class: 'final cardio' },
        el('h1', {}, 'Ahora, tu cardio'),
        el('p', {}, sesion.cardio.texto),
        minutos,
        error,
        U.boton('Hice el cardio', function () {
          var n = raiz.Logica.leerNumero(minutos.querySelector('input').value);
          if (n === null || !Number.isInteger(n) || n < 1 || n > 300) { error.textContent = 'Escribe los minutos, entre 1 y 300.'; return; }
          sesion.cardioMinutos = n;
          recordar(sesion);
          guardar();
        }, 'principal ancho'),
        U.boton('Hoy no hice cardio', function () { sesion.cardioMinutos = null; recordar(sesion); guardar(); }, 'ancho'),
        U.boton('Volver a los ejercicios', function () { pintar(); }, 'ancho discreto')));
      capa.scrollTop = 0;
    }

    function final(r) {
      pararDescanso();
      U.quitarAviso();
      guardada = true;
      capa.replaceChildren(el('div', { class: 'final' },
        el('div', { class: 'medalla' }, U.icono('trofeo')),
        el('h1', {}, '¡Entrenamiento guardado!'),
        el('div', { class: 'datos' },
          U.dato('Ejercicios', String(r.ejercicios)), U.dato('Series', String(r.series)),
          U.dato('Kilos movidos', U.num(r.kilos)),
          r.cardio ? U.dato('Cardio', r.cardio + ' min') : null,
          r.puntos ? U.dato('Ganaste', '+' + r.puntos + ' puntos') : null),
        r.records.length ? el('p', { class: 'record' }, 'Nuevo peso máximo en: ' + r.records.join(', ')) : null,
        U.boton('Ver estiramientos', function () { cerrar(); opciones.alEstirar(); }, 'principal ancho'),
        U.boton('Terminar', cerrar, 'ancho')));
      capa.scrollTop = 0;
    }

    var reproductorActual = null;
    function reproductorDe(e, video) {
      var clave = e.catalogoId + '|' + e.nombre;
      if (!reproductorActual || reproductorActual.clave !== clave) {
        reproductorActual = { clave: clave, nodo: raiz.Reproductor.crear(video, e.nombre) };
      }
      return reproductorActual.nodo;
    }

    // Partes de la pantalla que cambian sin tocar el video (así no se reinicia).
    var zonas = null;

    function refrescar() {
      var i = sesion.actual, e = sesion.ejercicios[i], a = S.avance(sesion);
      zonas.cuenta.textContent = a.hechas + '/' + a.total + ' series';
      zonas.barra.max = a.total;
      zonas.barra.value = a.hechas;
      zonas.series.replaceChildren.apply(zonas.series, e.series.map(function (s, j) { return filaSerie(e, i, j); }));
      zonas.ajustes.replaceChildren.apply(zonas.ajustes, [
        el('div', { class: 'fila centrada' },
          U.boton('+ Serie', function () {
            if (e.series.length >= 20) return;
            var b = e.series[e.series.length - 1];
            e.series.push({ peso: b.peso, reps: b.reps, hecha: false });
            recordar(sesion); refrescar();
          }),
          e.series.length > 1 ? U.boton('− Serie', function () {
            if (e.series[e.series.length - 1].hecha) { U.avisar('Desmarca la última serie antes de quitarla.', true); return; }
            e.series.pop(); recordar(sesion); refrescar();
          }) : null),
        el('p', { class: 'parte' }, 'Descanso entre series'),
        U.segmentos(DESCANSOS.map(function (s) { return [s, s + ' s']; }), e.descanso, function (s) {
          e.descanso = s;
          opciones.guardarDescanso(e, s);
          recordar(sesion); refrescar();
        }, 'Descanso entre series'),
        botonCambiar(e, i)
      ].filter(Boolean));
    }

    function pintar() {
      var i = sesion.actual;
      var e = sesion.ejercicios[i];
      var video = opciones.video(e);
      var tecnica = opciones.tecnica(e);
      var aviso = opciones.aviso(e);
      var consejo = opciones.consejo(e);
      var ultimo = i === sesion.ejercicios.length - 1;
      var panel = capa.querySelector('.descanso');
      zonas = {
        cuenta: el('span', {}), barra: el('progress', { 'aria-label': 'Series hechas' }),
        series: el('ol', { class: 'series' }), ajustes: el('div', {})
      };
      var pie = el('div', { class: 'entreno-pie' },
        panel,
        U.boton([U.icono('atras'), 'Anterior'], function () { ir(i - 1); }, '', { disabled: i === 0 }),
        ultimo ? U.boton('Guardar entrenamiento', terminarSesion, 'principal')
          : U.boton(['Siguiente', U.icono('adelante')], function () { ir(i + 1); }, 'principal'));
      capa.replaceChildren(
        el('div', { class: 'entreno-cabeza' },
          U.boton(U.icono('cerrar'), salir, 'redondo', { 'aria-label': 'Salir del entrenamiento' }),
          el('span', {}, 'Ejercicio ' + (i + 1) + ' de ' + sesion.ejercicios.length),
          zonas.cuenta),
        zonas.barra,
        el('div', { class: 'entreno-cuerpo' },
          el('div', { class: 'e-video' },
            el('h1', {}, e.nombre),
            el('p', { class: 'suave meta-serie' }, 'Meta: ' + e.objetivo + (e.unidad === 's' ? ' segundos' : ' repeticiones') +
              (e.porLado ? ' por lado' : '')),
            aviso ? el('p', { class: 'revisar', role: 'alert' }, aviso) : null,
            reproductorDe(e, video)),
          el('div', { class: 'e-lado' },
            i === 0 && opciones.antes(e) ? el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), 'Primero, series livianas'),
              el('p', { class: 'tecnica' }, opciones.antes(e))) : null,
            zonas.series,
            consejo ? el('p', { class: 'consejo' }, consejo) : null,
            el('p', { class: 'nota' }, opciones.ultima(e)),
            e.nota || tecnica ? el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), 'Técnica y notas'),
              tecnica ? el('p', { class: 'tecnica' }, tecnica) : null,
              e.nota ? el('p', { class: 'mi-nota' }, e.nota) : null) : null,
            zonas.ajustes,
            U.boton('Tengo dolor o algo cambió', function () {
              opciones.alDolor(function () { recordar(sesion); cerrar(); });
            }, 'ancho discreto'))),
        pie);
      refrescar();
      capa.scrollTop = 0;
    }

    function ir(i) { U.quitarAviso(); sesion.actual = i; recordar(sesion); pintar(); }

    // Cambiar por otro ejercicio del mismo músculo (por ejemplo, si la máquina está ocupada).
    function botonCambiar(e, i) {
      var usados = sesion.ejercicios.map(function (x) { return x.catalogoId; });
      var otros = opciones.alternativas(e).filter(function (a) { return usados.indexOf(a.id) === -1; });
      if (e.series.some(function (s) { return s.hecha; })) return null;
      if (!otros.length) {
        // Si le puede molestar y no hay cambio posible, al menos se puede saltar.
        if (!opciones.aviso(e) || sesion.ejercicios.length < 2) return null;
        return U.boton('Saltar este ejercicio', function () {
          sesion.ejercicios.splice(i, 1);
          sesion.actual = Math.min(i, sesion.ejercicios.length - 1);
          recordar(sesion); pintar();
        }, 'ancho');
      }
      return U.boton('Cambiar ejercicio', function () {
        var hoja = U.hoja('Cambiar por…', otros.map(function (a) {
          return U.boton(opciones.nombre(a.id), function () {
            sesion.ejercicios[i] = opciones.reemplazo(e, a.id);
            hoja.cerrar(); recordar(sesion); pintar();
          }, 'ancho');
        }));
      }, 'ancho');
    }

    function salir() {
      var hoja = U.hoja('¿Qué hacemos con esta sesión?', [
        U.boton('Seguir entrenando', function () { hoja.cerrar(); }, 'principal ancho'),
        U.boton('Guardar lo hecho y terminar', function () { hoja.cerrar(); terminarSesion(); }, 'ancho'),
        U.boton('Salir y continuar después', function () { hoja.cerrar(); recordar(sesion); cerrar(); }, 'ancho'),
        U.botonSeguro('Descartar sesión', function () { hoja.cerrar(); olvidar(); cerrar(); }, 'ancho')
      ]);
    }

    sesion.actual = Math.min(Math.max(sesion.actual || 0, 0), sesion.ejercicios.length - 1);
    recordar(sesion);
    pintar();
    return { porAtras: function () { if (!guardada) recordar(sesion); cerrar(); } };
  }

  raiz.Entreno = { abrir: abrir, pendiente: pendiente, olvidar: olvidar, recordar: recordar };
})(this);
