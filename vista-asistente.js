// vista-asistente.js — El perfil paso a paso (se llena una sola vez) y la
// vista previa de la rutina sugerida.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, R = raiz.Rutinas, Salud = raiz.Salud, U = raiz.UI, el = U.el;
  var PASOS = ['Sobre ti', 'Tu salud', 'Tus entrenos'];

  function borradorInicial() {
    var p = App.perfil;
    var peso = Salud.ultimoPeso(App.estado);
    // Sin perfil, los días de entreno salen de la rutina que ya usa.
    var mios = App.estado.rutinaEsEjemplo ? [] : Array.from(new Set(App.estado.rutina.map(function (x) { return x.dia; }))).sort();
    var b = p ? JSON.parse(JSON.stringify(p)) : {
      nacimiento: '', estatura: App.estado.estatura || '', sexo: null, lactancia: false, comida: null, ocultar: false,
      respuestas: {}, limitaciones: [], autorizado: false, cuestaSuelo: false,
      objetivo: null, experiencia: null, minutos: 90, dias: mios.length >= 2 && mios.length <= 6 ? mios : [0, 1, 3, 4], equipo: R.EQUIPOS.map(function (e) { return e[0]; })
    };
    b.peso = peso === null ? '' : peso;
    return b;
  }

  // Solo con destino 'sugerida' se propone una rutina. En los demás casos se guarda y ya.
  App.abrirAsistente = function (paso, destino) {
    // Sin perfil siempre se empieza por el principio.
    App.ui.asistente = {
      paso: App.perfil ? paso : 0, inicio: App.perfil ? paso : 0, borrador: borradorInicial(), vioSalud: false, resultado: null, destino: destino || null,
    };
    U.quitarAviso();
    App.pintar();
    window.scrollTo(0, 0);
  };

  // Opciones grandes que se tocan. "multiple" permite varias.
  function opciones(nombre, lista, valor, alCambiar, multiple, clase) {
    return el('div', { class: 'opciones ' + (clase || '') }, lista.map(function (o) {
      var marcada = multiple ? valor.indexOf(o[0]) !== -1 : valor === o[0];
      var entrada = el('input', { type: multiple ? 'checkbox' : 'radio', name: nombre, value: o[0], checked: marcada });
      entrada.addEventListener('change', function () {
        if (!multiple) alCambiar(o[0]);
        else {
          var i = valor.indexOf(o[0]);
          if (entrada.checked && i === -1) valor.push(o[0]);
          if (!entrada.checked && i !== -1) valor.splice(i, 1);
          alCambiar(valor);
        }
      });
      return el('label', { class: 'opcion' }, entrada, el('span', {}, o[1]));
    }));
  }

  function grupo(titulo) {
    return el('fieldset', {}, el('legend', {}, titulo), Array.prototype.slice.call(arguments, 1));
  }

  function entrada(etiqueta, b, clave, atributos, alCambiar) {
    var campo = U.campo(etiqueta, clave, Object.assign({ value: String(b[clave] === null ? '' : b[clave]).replace(/^(\d+)\.(\d+)$/, '$1,$2') }, atributos));
    campo.querySelector('input').addEventListener('input', function (ev) { b[clave] = ev.target.value; if (alCambiar) alCambiar(); });
    return campo;
  }

  function pasoSobreTi(b) {
    var repintar = function () { App.pintar(true); };
    return [
      entrada('Fecha de nacimiento', b, 'nacimiento', { type: 'date', max: L.fechaLocal() }),
      el('div', { class: 'campos' },
        entrada('Peso, kg', b, 'peso', { inputmode: 'decimal' }),
        entrada('Estatura, cm', b, 'estatura', { inputmode: 'decimal' })),
      grupo('Sexo (se usa para estimar calorías)',
        opciones('sexo', Salud.SEXOS, b.sexo, function (v) { b.sexo = v; if (v === 'hombre') b.lactancia = false; repintar(); })),
      b.sexo === 'hombre' ? null : grupo('¿Estás lactando?',
        opciones('lactancia', [['si', 'Sí'], ['no', 'No']], b.lactancia ? 'si' : 'no', function (v) { b.lactancia = v === 'si'; }, false, 'pares')),
      grupo(Salud.PREGUNTA_COMIDA,
        opciones('comida', [['si', 'Sí'], ['no', 'No']], b.comida, function (v) { b.comida = v; }, false, 'pares'))
    ];
  }

  function pasoSalud(b) {
    var anos = Salud.edad(b.nacimiento);
    var imc = Salud.imc(L.leerNumero(b.peso), L.leerNumero(b.estatura));
    var conLimitacion = b.limitaciones.some(function (c) { return c !== 'aud'; }) || anos >= 65;
    var repintar = function () { App.pintar(true); };
    return [
      el('p', { class: 'suave' }, 'Se preguntan una vez y quedan guardadas aquí. Podrás cambiarlas cuando quieras.'),
      R.PREGUNTAS.map(function (p) {
        return grupo(p[2], opciones(p[0], [['si', 'Sí'], ['no', 'No']], b.respuestas[p[0]], function (v) { b.respuestas[p[0]] = v; }, false, 'pares'));
      }),
      grupo('Dolor leve y estable, o lesión antigua, en:', opciones('limitaciones', R.ZONAS, b.limitaciones, repintar, true, 'fichas')),
      grupo('Movilidad y sentidos', opciones('limitaciones', R.MOVILIDAD.concat(R.BLOQUEAN), b.limitaciones, repintar, true, 'fichas')),
      conLimitacion ? grupo('Autorización',
        opciones('autorizado', [['si', 'Un profesional de la salud me autorizó a entrenar y revisaré con él esta rutina']],
          b.autorizado ? ['si'] : [], function (v) { b.autorizado = v.length > 0; }, true)) : null,
      imc !== null && imc >= 35 ? grupo('¿Te cuesta bajar al suelo y levantarte?',
        opciones('suelo', [['si', 'Sí'], ['no', 'No']], b.cuestaSuelo ? 'si' : 'no', function (v) { b.cuestaSuelo = v === 'si'; }, false, 'pares')) : null
    ];
  }

  function pasoEntrenos(b) {
    var repintar = function () { App.pintar(true); };
    var dias = el('div', { class: 'dias-entreno' }, L.DIAS.map(function (nombre, i) {
      var entrena = b.dias.indexOf(i) !== -1;
      return U.boton([el('b', {}, nombre), U.icono(entrena ? 'pesa' : 'luna'), el('small', {}, entrena ? 'Entreno' : 'Descanso')],
        function () {
          if (entrena) b.dias.splice(b.dias.indexOf(i), 1); else b.dias.push(i);
          App.pintar(true);
        }, entrena ? 'activo' : '', { 'aria-pressed': String(entrena), 'aria-label': nombre });
    }));
    return [
      grupo('Toca cada día para elegir: entreno o descanso', dias,
        el('p', { class: 'nota' }, b.dias.length + ' días de entreno y ' + (7 - b.dias.length) + ' de descanso. De 2 a 6 de entreno.')),
      grupo('Tiempo por sesión', opciones('minutos', R.MINUTOS.map(function (m) { return [m, m + ' min']; }), Number(b.minutos),
        function (v) { b.minutos = v; }, false, 'fichas')),
      grupo('Objetivo', opciones('objetivo', R.OBJETIVOS, b.objetivo, function (v) { b.objetivo = v; })),
      grupo('Experiencia', opciones('experiencia', R.EXPERIENCIAS, b.experiencia, function (v) { b.experiencia = v; })),
      grupo('Equipo disponible', opciones('equipo', R.EQUIPOS, b.equipo, function () {}, true, 'fichas'),
        U.boton('Gimnasio completo', function () { b.equipo = R.EQUIPOS.map(function (e) { return e[0]; }); repintar(); }, 'discreto'))
    ];
  }

  // Revisa un paso antes de dejar avanzar.
  function revisarPaso(a) {
    var b = a.borrador;
    if (a.paso === 0) {
      var anos = Salud.edad(b.nacimiento);
      if (anos === null || anos < 10 || anos > 100) throw new Error('Escribe tu fecha de nacimiento.');
      var peso = L.leerNumero(b.peso), estatura = L.leerNumero(b.estatura);
      if (peso === null || peso < 20 || peso > 400) throw new Error('Peso: escribe un número en kilos entre 20 y 400.');
      if (estatura === null || estatura < 100 || estatura > 230) throw new Error('Estatura: escribe un número en centímetros entre 100 y 230.');
      if (!b.sexo) throw new Error('Elige una opción en sexo.');
      if (!b.comida) throw new Error('Responde la pregunta sobre la comida y el peso.');
    }
    if (a.paso === 1) {
      var faltan = R.PREGUNTAS.filter(function (p) { return !b.respuestas[p[0]]; }).length;
      if (faltan) throw new Error('Te faltan ' + faltan + ' preguntas de salud por responder.');
      a.vioSalud = true;
    }
  }

  function terminar(a) {
    var b = a.borrador;
    var hoy = L.fechaLocal();
    var anterior = App.perfil;
    var datos = Object.assign({}, b, {
      estatura: L.leerNumero(b.estatura),
      confirmado: a.vioSalud || !anterior ? hoy : anterior.confirmado,
      revisado: a.vioSalud || !anterior ? hoy : anterior.revisado
    });
    // Primero se valida todo; después se guarda.
    var limpio = Salud.limpiarPerfil(datos);
    var peso = L.leerNumero(b.peso);
    if (peso !== null && peso !== Salud.ultimoPeso(App.estado)) {
      App.cambiar(function (s) { L.registrarPeso(s, { fecha: hoy, kg: peso }); });
    }
    App.guardarPerfil(limpio);
    var alerta = App.alerta();
    if (a.destino !== 'sugerida' && (!alerta || a.destino === 'comida' || a.destino === 'objetivos')) {
      if (a.destino === 'objetivos') App.ui.progreso = 'objetivos';
      App.ir(a.destino === 'objetivos' ? 'progreso' : a.destino === 'comida' ? 'comida' : App.ui.pestana);
      U.avisar('Perfil guardado.');
      return;
    }
    a.resultado = alerta ? { bloqueo: alerta.codigo, mensaje: alerta.mensaje }
      : R.sugerir(Salud.datosParaRutina(App.perfil, App.estado));
    App.pintar();
    window.scrollTo(0, 0);
  }

  function usar(sugerencia) {
    App.intentar(function () {
      // El peso y la estatura ya se guardaron con el perfil.
      App.reemplazarRutina(Object.assign({}, sugerencia, { extras: {} }));
      App.ir('rutina');
      U.avisar('¡Rutina lista!');
    });
  }

  function resultado(a) {
    var s = a.resultado;
    if (s.bloqueo) {
      return [el('section', { class: 'tarjeta alerta bloqueo' },
        el('h2', {}, a.destino === 'sugerida' ? 'No generamos una rutina' : 'Consulta antes de entrenar'),
        el('p', {}, s.mensaje), el('p', { class: 'nota' }, 'Tu perfil quedó guardado.')),
      U.boton('Cambiar mis respuestas', function () { a.resultado = null; App.pintar(); }, 'ancho'),
      U.boton('Volver al inicio', function () { App.ir('rutina'); }, 'principal ancho')];
    }
    return [
      el('h2', {}, 'Tu rutina sugerida'),
      el('ul', { class: 'tarjeta avisos' }, s.plan.avisos.map(function (t) { return el('li', {}, t); })),
      s.plan.dias.map(function (d) {
        var filas = s.rutina.filter(function (x) { return x.dia === d.dia; });
        return U.tarjeta(L.DIAS[d.dia],
          el('p', { class: 'suave' }, d.titulo + (d.minutos ? ' · unos ' + d.minutos + ' min' : '')),
          filas.length ? el('ul', { class: 'resumen-sesion' }, filas.map(function (x) {
            return el('li', {}, el('span', {}, x.nombre),
              el('b', {}, x.series + ' × ' + x.reps + App.sufijo(x.unidad) + (x.porLado ? ' por lado' : '') +
                (x.series12 ? ' (sem. 1 y 2: ' + x.series12 + ' series)' : '')));
          })) : el('p', {}, d.cardio || d.cierre));
      }),
      el('p', {}, 'Al usarla reemplaza tu rutina actual. Tu historial no se borra.'),
      U.boton('Usar esta rutina', function () { usar(s); }, 'principal grande ancho'),
      U.boton('Conservar mi rutina actual', function () { App.ir('rutina'); }, 'ancho')
    ];
  }

  App.vistas.asistente = function () {
    var a = App.ui.asistente;
    var cerrar = U.boton(U.icono('cerrar'), function () { App.ir(App.ui.pestana); }, 'redondo', { 'aria-label': 'Cerrar' });
    if (a.resultado) return [el('div', { class: 'asistente-cabeza' }, el('span', {}, 'Resultado'), cerrar), resultado(a)];

    var error = el('p', { class: 'error-formulario', role: 'alert' });
    function intentar(fn) {
      error.textContent = '';
      try { fn(); } catch (e) { error.textContent = e.message; error.scrollIntoView({ block: 'center' }); }
    }
    var ultimo = a.paso === PASOS.length - 1;
    return [
      el('div', { class: 'asistente-cabeza' }, el('span', {}, 'Paso ' + (a.paso + 1) + ' de ' + PASOS.length), cerrar),
      el('progress', { max: PASOS.length, value: a.paso + 1, 'aria-label': 'Avance del perfil' }),
      el('h2', {}, PASOS[a.paso]),
      el('div', { class: 'tarjeta' }, [pasoSobreTi, pasoSalud, pasoEntrenos][a.paso](a.borrador)),
      error,
      el('div', { class: 'asistente-pie' },
        a.paso ? U.boton('Atrás', function () { a.paso -= 1; App.pintar(); window.scrollTo(0, 0); }) : null,
        ultimo ? U.boton(a.destino === 'comida' ? 'Guardar y ver mi menú' : a.destino === 'sugerida' ? 'Guardar y ver mi rutina' : 'Guardar mi perfil', function () {
          intentar(function () {
            // Se revisan todos los pasos, aunque se haya entrado directo a este.
            var visto = a.vioSalud;
            [0, 1].forEach(function (n) { revisarPaso({ paso: n, borrador: a.borrador }); });
            a.vioSalud = visto;
            terminar(a);
          });
        }, 'principal')
          : U.boton('Siguiente', function () {
            intentar(function () { revisarPaso(a); a.paso += 1; App.pintar(); window.scrollTo(0, 0); });
          }, 'principal'))
    ];
  };
})(this);
