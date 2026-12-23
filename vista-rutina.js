// vista-rutina.js — La pantalla principal: toca un día y ves la rutina de ese
// día, agrupada por músculo.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, R = raiz.Rutinas, S = raiz.Sesion, C = raiz.Calentamiento, X = raiz.Estiramientos;
  var U = raiz.UI, E = raiz.Entreno, el = U.el;

  // Palabra corta para el botón del día: "Pierna + Abdomen" -> "Pierna".
  var CORTOS = { 'Día': 'Suave', Tren: 'Torso', Accesorios: 'Extra', Movilidad: 'Estirar' };
  function nombreCorto(dia) {
    var plan = App.diaDelPlan(dia);
    var primero = App.estado.rutina.find(function (x) { return x.dia === dia; });
    if (plan) {
      var palabra = plan.titulo.split(' ')[0];
      return CORTOS[palabra] || palabra;
    }
    return primero ? (primero.grupo || 'Entreno').split(' ')[0] : 'Libre';
  }

  function selectorDeDias(propuesta) {
    return el('div', { class: 'dias', role: 'group', 'aria-label': 'Día de la semana' }, S.semana(App.estado).map(function (d) {
      var fuente = L.diaFuente(App.estado, d.dia, d.fecha);
      var corto = fuente === null ? 'Libre'
        : d.esHoy && propuesta && d.planeado && L.DIAS.indexOf(propuesta) === -1 ? propuesta.split(' ')[0] : nombreCorto(fuente);
      // Sin escoger un día, se resalta solo el de hoy.
      var elegido = App.ui.verDia ? d.dia === App.ui.pill : d.esHoy;
      return U.boton([
        el('small', {}, L.DIAS[d.dia].slice(0, 3)),
        el('b', {}, String(d.numero)),
        el('span', {}, corto),
        d.hecho ? el('i', { class: 'marca-hecho' }, U.icono('check')) : null
      ], function () {
        App.ui.pill = d.dia; App.ui.dia = fuente === null ? -1 : fuente;
        App.ui.verDia = true; App.ui.abierto = null; App.ui.quitado = null;
        var abajo = !!this.closest('.semana-abajo');
        App.pintar(true);
        if (abajo) window.scrollTo(0, 0); // el día escogido se muestra arriba
      },
      'dia' + (elegido ? ' elegido' : '') + (d.esHoy ? ' hoy' : '') + (d.planeado ? '' : ' libre'),
      { 'aria-pressed': String(elegido), 'aria-label': L.DIAS[d.dia] + ': ' + corto + (d.hecho ? ', ya fuiste' : '') });
    }));
  }

  // Cambiar el día libre solo por esta semana: se elige qué día descansar y dónde va su rutina.
  function cambiarDiaLibre() {
    var hoy = L.diaDeSemana();
    var restantes = [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return d >= hoy; });
    function tieneRutina(d) { return App.estado.rutina.some(function (x) { return x.dia === d; }); }
    var semana = S.semana(Object.assign({}, App.estado, { cambioSemana: undefined }));
    var conRutina = restantes.filter(function (d) { return tieneRutina(d) && !semana[d].hecho; });
    var libres = restantes.filter(function (d) { return !tieneRutina(d) && !semana[d].hecho; });
    var cuerpo = el('div', {});
    var hoja = U.hoja('Cambiar mi día libre', [cuerpo]);
    function poner(hijos) { cuerpo.replaceChildren.apply(cuerpo, hijos); }
    if (!conRutina.length || !libres.length) {
      poner([el('p', {}, 'Esta semana ya no quedan días para intercambiar.'),
        U.boton('Entendido', function () { hoja.cerrar(); }, 'principal ancho')]);
      return;
    }
    function paso1() {
      poner([el('p', {}, el('b', {}, '1. ¿Qué día quieres libre?'))].concat(conRutina.map(function (d) {
        return U.boton(L.DIAS[d] + ' · ' + nombreCorto(d), function () { paso2(d); }, 'ancho');
      })));
    }
    function paso2(libre) {
      poner([el('p', {}, el('b', {}, '2. ¿Qué día haces ' + nombreCorto(libre).toLowerCase() + ' a cambio?'))].concat(libres.map(function (d) {
        return U.boton(L.DIAS[d], function () {
          App.intentar(function () {
            App.ui.verDia = false;
            App.cambiar(function (s) { L.cambiarDiaLibre(s, libre, d); },
              'Solo esta semana: libre ' + L.DIAS[libre].toLowerCase() + ', ' + nombreCorto(libre).toLowerCase() + ' el ' + L.DIAS[d].toLowerCase() + '.');
            hoja.cerrar();
          });
        }, 'ancho');
      }), U.boton('Volver', paso1, 'ancho discreto')));
    }
    paso1();
  }

  function cambioDeDia() {
    var c = L.cambioDeSemana(App.estado);
    if (!c) return U.boton([U.icono('cambio'), 'Cambiar mi día libre esta semana'], cambiarDiaLibre, 'cambio-dia', { 'aria-label': 'Cambiar mi día libre esta semana' });
    return el('div', { class: 'cambio-activo' },
      el('span', {}, 'Solo esta semana: libre ' + L.DIAS[c.libre].toLowerCase() + ', entrenas el ' + L.DIAS[c.trabaja].toLowerCase() + '.'),
      U.boton('Deshacer', function () {
        App.intentar(function () { App.cambiar(L.quitarCambioDeDia, 'Volviste a tus días de siempre.'); });
      }, 'pequeno'));
  }

  function formularioEjercicio(ejercicio) {
    var e = ejercicio || { nombre: '', series: 3, reps: '10', pesoObjetivo: null };
    var elegido = ejercicio ? e.dia : App.ui.dia >= 0 ? App.ui.dia : App.ui.pill;
    var dia = el('select', { name: 'dia' }, L.DIAS.map(function (d, i) {
      return el('option', { value: i, selected: i === elegido }, d);
    }));
    return U.formulario([
      U.campo('Ejercicio', 'nombre', { value: e.nombre, maxlength: 60 }),
      el('label', { class: 'campo' }, el('span', {}, 'Día'), dia),
      U.campoNumero('Series', 'series', e.series),
      U.campo('Repeticiones', 'reps', { value: e.reps, maxlength: 20 }),
      U.campoNumero('Peso objetivo, kg (opcional)', 'pesoObjetivo', e.pesoObjetivo)
    ], ejercicio ? 'Guardar cambios' : 'Agregar', function (d) {
      App.cambiar(function (s) {
        L.guardarEjercicio(s, d, ejercicio && ejercicio.id);
        App.ui.modo = null; App.ui.dia = Number(d.dia);
      }, 'Rutina guardada.');
    });
  }

  function formularioRegistro(x, ultimo) {
    var detalle = ultimo && !ultimo.soloPeso ? ultimo : null;
    var repsSugeridas = detalle ? detalle.reps : (/^\d+/.exec(x.reps) || [''])[0];
    return U.formulario([
      U.campo('Fecha', 'fecha', { type: 'date', value: L.fechaLocal(), max: L.fechaLocal() }),
      U.campoNumero('Peso, kg (0 si es sin peso)', 'peso', ultimo ? ultimo.peso : x.pesoObjetivo),
      U.campoNumero('Series', 'series', detalle ? detalle.series : S.seriesDe(App.estado, x)),
      U.campoNumero(x.unidad === 's' ? 'Segundos' : 'Repeticiones', 'reps', repsSugeridas)
    ], 'Guardar', function (d) {
      App.cambiar(function (s) {
        L.registrarEntreno(s, Object.assign(d, { ejercicioId: x.id, ejercicio: x.nombre, unidad: x.unidad }));
        App.ui.modo = null;
      }, 'Registrado: ' + x.nombre + '.');
    });
  }

  function formularioVideo(x) {
    var propio = L.miVideo(App.estado, x.nombre);
    return el('details', { class: 'mi-video' }, el('summary', {}, propio ? 'Cambiar mi video' : 'Poner mi propio video'),
      U.formulario([U.campo('Enlace de YouTube', 'enlace', { type: 'url', value: propio || '', placeholder: 'https://...' })],
        'Guardar video', function (d) {
          App.cambiar(function (s) { return L.guardarVideo(s, x.nombre, d.enlace); }, function (r) {
            return r ? 'Tu video quedó guardado.' : 'Quité tu video.';
          });
        }),
      el('p', { class: 'nota' }, 'Para quitarlo, borra el enlace y guarda.'));
  }

  // Abre o cierra una fila sin redibujar la pantalla: así no salta ni se corta el video.
  function plegarFila(fila, id, hueco, video, alAbrir) {
    if (App.ui.abierto === id) hueco.replaceChildren(video());
    fila.addEventListener('toggle', function () {
      if (!fila.open) {
        hueco.replaceChildren();
        if (App.ui.abierto === id) App.ui.abierto = null;
        return;
      }
      if (!hueco.firstChild) hueco.replaceChildren(video());
      if (App.ui.abierto === id) return;
      App.ui.abierto = id;
      if (alAbrir) alAbrir();
      var antes = fila.getBoundingClientRect().top;
      document.querySelectorAll('main details.con-video[open]').forEach(function (otra) {
        if (otra === fila) return;
        otra.open = false;
        otra.querySelector('.hueco').replaceChildren();
      });
      window.scrollBy(0, fila.getBoundingClientRect().top - antes);
    });
  }

  // Fila compacta que se abre al tocarla. "hoy" trae las series y el peso ajustados.
  function filaEjercicio(x, numero, hoy) {
    var ultimo = L.ultimoEntreno(App.estado, x.nombre);
    var info = x.catalogoId ? R.porId(x.catalogoId) : null;
    var hechoHoy = ultimo && ultimo.fecha === L.fechaLocal();
    var abierto = App.ui.abierto === x.id;
    var extra = el('div', {});
    function pintarExtra() {
      var contenido = null;
      if (App.ui.abierto === x.id && App.ui.modo === 'registrar') contenido = formularioRegistro(x, ultimo);
      else if (App.ui.abierto === x.id && App.ui.modo === 'editar') {
        contenido = el('div', {},
          el('p', { class: 'nota' }, 'Ojo: si cambias el nombre, los registros anteriores pasan al nombre nuevo. Para cambiar de ejercicio, quita este y agrega otro.'),
          formularioEjercicio(x));
      }
      extra.replaceChildren.apply(extra, contenido ? [contenido] : []);
    }
    function alternar(modo) {
      App.ui.abierto = x.id;
      App.ui.modo = App.ui.modo === modo ? null : modo;
      pintarExtra();
    }
    // Un ejercicio cambiado solo por hoy no se edita: es un reemplazo del de la rutina.
    var original = App.estado.rutina.find(function (r) { return r.id === x.id; });
    var cambiado = !original || original.nombre !== x.nombre;
    var meta = hoy ? hoy.series + ' × ' + x.reps + App.sufijo(x.unidad) + (x.porLado ? ' por lado' : '') +
      (hoy.peso !== null && hoy.peso !== undefined ? ' · hoy ' + U.num(hoy.peso) + ' kg' : ultimo ? ' · último ' + U.num(ultimo.peso) + ' kg' : '')
      : App.textoEjercicio(x) + (ultimo ? ' · último ' + U.num(ultimo.peso) + ' kg' : '');
    var hueco = el('div', { class: 'hueco' });
    var series = hoy ? hoy.series : S.seriesDe(App.estado, x);
    var fila = el('details', { class: 'ejercicio con-video' + (hechoHoy ? ' listo' : ''), open: abierto },
      el('summary', {},
        el('span', { class: 'foto' }, App.miniatura(x.catalogoId, x.nombre),
          el('span', { class: 'numero' }, hechoHoy ? U.icono('check') : String(numero))),
        el('span', { class: 'texto' }, el('h3', {}, x.nombre), el('span', { class: 'meta' }, meta)),
        el('span', { class: 'flecha' }, U.icono('adelante'))),
      el('div', { class: 'cuerpo' },
        hueco,
        info ? el('p', { class: 'tecnica' }, info.tecnica + '.') : null,
        x.nota ? el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), 'Mis notas'), el('p', { class: 'mi-nota' }, x.nota)) : null,
        R.chocaCon(x.catalogoId, App.perfil)
          ? el('p', { class: 'revisar' }, 'Marcaste una limitación que puede afectar este ejercicio. Revísalo con tu profesional.') : null,
        x.descanso ? el('p', { class: 'nota' }, 'Descanso: ' + x.descanso +
          (x.pesoObjetivo !== null ? ' · peso objetivo: ' + U.num(x.pesoObjetivo) + ' kg' : '')) : null,
        el('p', { class: 'nota' }, App.textoUltimaVez(x.nombre) || 'Sin registros todavía'),
        !hoy && App.consejoDeSubida(x, series) ? el('p', { class: 'consejo' }, App.consejoDeSubida(x, series)) : null,
        cambiado ? null : [
          el('div', { class: 'fila' },
            U.boton('Registrar', function () { alternar('registrar'); }),
            U.boton([U.icono('editar'), 'Editar'], function () { alternar('editar'); })),
          extra,
          formularioVideo(x),
          U.botonSeguro('Quitar de la rutina', function () {
            App.intentar(function () {
              var posicion = App.estado.rutina.findIndex(function (r) { return r.id === x.id; });
              App.ui.quitado = { ejercicio: original, posicion: posicion };
              App.cambiar(function (s) { L.quitarEjercicio(s, x.id); });
            });
          }, 'ancho')
        ]));
    pintarExtra();
    plegarFila(fila, x.id, hueco, function () { return App.reproductor(x.catalogoId, x.nombre); },
      function () { App.ui.modo = null; });
    return fila;
  }

  // ---------- Calentamiento ----------
  // Las marcas de "hecho" son solo una ayuda del momento: no se guardan.
  var calentados = {};

  // Una fila de calentamiento o de estiramiento: se marca como hecha y se abre.
  function filaSuave(e, numero, tipo, alMarcar) {
    var clave = L.fechaLocal() + App.ui.dia + e.id;
    var id = 'suave-' + e.id;
    var hueco = el('div', { class: 'hueco' });
    var marca = U.boton(calentados[clave] ? U.icono('check') : String(numero), function (ev) {
      ev.preventDefault();
      calentados[clave] = !calentados[clave];
      marca.replaceChildren(calentados[clave] ? U.icono('check') : String(numero));
      marca.setAttribute('aria-pressed', String(!!calentados[clave]));
      fila.classList.toggle('listo', !!calentados[clave]);
      alMarcar();
    }, 'numero', { 'aria-pressed': String(!!calentados[clave]), 'aria-label': 'Marcar ' + tipo + ' hecho: ' + e.nombre });
    var fila = el('details', { class: 'calienta con-video es-' + tipo + (calentados[clave] ? ' listo' : ''), open: App.ui.abierto === id },
      el('summary', {}, marca,
        el('span', { class: 'texto' }, el('h3', {}, e.nombre), el('span', { class: 'meta' }, e.dosis)),
        App.miniatura(e.id, e.nombre)),
      el('div', { class: 'cuerpo' }, hueco, el('p', { class: 'tecnica' }, e.tecnica + '.')));
    plegarFila(fila, id, hueco, function () { return App.reproductor(e.id, e.nombre); });
    return fila;
  }

  // Bloque que se abre y se cierra, y recuerda cómo estaba.
  function plegable(nombre, clase, titulo, detalle, contenido) {
    var caja = el('details', { class: 'bloque ' + clase, open: !!App.ui.abiertos[nombre] },
      el('summary', {}, el('span', { class: 'texto' }, el('h2', {}, titulo), el('span', {}, detalle)),
        el('span', { class: 'flecha' }, U.icono('adelante'))),
      el('div', {}, contenido));
    caja.addEventListener('toggle', function () { App.ui.abiertos[nombre] = caja.open; });
    return caja;
  }

  function hechos(lista) {
    var n = lista.filter(function (e) { return calentados[L.fechaLocal() + App.ui.dia + e.id]; }).length;
    return lista.length + (lista.length === 1 ? ' ejercicio' : ' ejercicios') + (n ? ' · ' + n + (n === 1 ? ' hecho' : ' hechos') : '');
  }
  // Actualiza el contador del encabezado del bloque sin redibujar.
  function recontar(nombre, antes, lista) {
    var texto = document.querySelector('details.' + nombre + ' > summary .texto > span');
    if (texto) texto.textContent = antes + hechos(lista);
  }

  function estiramientos() {
    var s = X.delDia(App.estado, App.ui.dia, App.perfil);
    if (!s.ejercicios.length && !s.aviso) return null;
    return plegable('estirar', 'estiramientos', 'Para terminar, estira', s.ejercicios.length ? '6 a 10 min · ' + hechos(s.ejercicios) : 'Lee esto antes de estirar', [
      s.ejercicios.map(function (e, i) {
        return filaSuave(e, i + 1, 'estiramiento', function () { recontar('estiramientos', '6 a 10 min · ', s.ejercicios); });
      }),
      s.aviso ? el('p', {}, s.aviso) : null,
      el('p', { class: 'nota' }, X.AVISO + ' Con poco tiempo, hazlos una sola vez.')
    ]);
  }

  App.textoAproximacion = function (a) {
    return a.series.map(function (s) {
      return s.reps + ' repeticiones ' + (s.kg ? 'con ' + U.num(s.kg) + ' kg' : 'con un peso muy liviano') +
        (s.kg ? ' (cerca del ' + s.porcentaje + ' %)' : '');
    });
  };

  function calentamiento(pesoHoy) {
    var c = C.delDia(App.estado, App.ui.dia, App.perfil);
    var a = C.aproximacion(App.estado, App.ui.dia, pesoHoy);
    if (!c.ejercicios.length && !c.aviso) return null;
    var parte = null;
    return plegable('calentar', 'calentamiento', 'Primero, calienta', '13 a 15 min · ' + hechos(c.ejercicios), [
      c.ejercicios.map(function (e, i) {
        var titulo = e.parte !== parte ? el('p', { class: 'parte' }, e.parte) : null;
        parte = e.parte;
        return [titulo, filaSuave(e, i + 1, 'calentamiento', function () { recontar('calentamiento', '13 a 15 min · ', c.ejercicios); })];
      }),
      c.aviso ? el('p', {}, c.aviso) : null,
      a ? el('div', { class: 'aproximacion' },
        el('p', { class: 'parte' }, 'Series livianas antes de empezar'),
        el('b', {}, a.ejercicio),
        el('ol', {}, App.textoAproximacion(a).map(function (t) { return el('li', {}, t); })),
        el('p', { class: 'nota' }, 'Descansa 60 segundos entre ellas. Si tu peso de trabajo ya es muy liviano, basta una. No se registran.')) : null,
      el('p', { class: 'nota' }, 'No cuenta como cardio. Esfuerzo suave, 3 a 4 de 10. Si algo duele, detente y consulta si persiste.')
    ]);
  }

  // Los ejercicios en su orden, con un título cada vez que cambia el músculo.
  function porMusculo(lista, ajustes) {
    var anterior = null;
    return lista.map(function (x, i) {
      var info = x.catalogoId ? R.porId(x.catalogoId) : null;
      var grupo = x.grupo || (info ? App.grupoDe(info.patron) : 'Otros');
      var titulo = grupo !== anterior && !(grupo === 'Otros' && anterior === null) ? el('h4', { class: 'musculo' }, grupo) : null;
      anterior = grupo;
      return [titulo, filaEjercicio(x, i + 1, ajustes ? ajustes[i] : null)];
    });
  }

  var PATRONES = {
    RD: 'Cuádriceps', CD: 'Glúteo', FR: 'Femoral', UP: 'Pierna', AB: 'Glúteo medio', AD: 'Aductor', PA: 'Pantorrilla',
    EH: 'Pecho', EV: 'Hombro', HL: 'Hombro', TR: 'Tríceps', TH: 'Espalda', TV: 'Espalda', HP: 'Hombro', BI: 'Bíceps',
    AN: 'Antebrazo', ZA: 'Abdomen', ZL: 'Abdomen', BL: 'Equilibrio'
  };
  App.grupoDe = function (patron) { return PATRONES[patron] || 'Otros'; };

  // Aviso para recuperar el ejercicio que se acaba de quitar.
  function deshacerQuitar() {
    var q = App.ui.quitado;
    if (!q) return null;
    return el('div', { class: 'tarjeta deshacer', role: 'status' },
      el('span', {}, 'Quitaste "' + q.ejercicio.nombre + '". Su historial se conserva.'),
      U.boton('Deshacer', function () {
        App.intentar(function () {
          App.ui.quitado = null;
          App.cambiar(function (s) { L.restaurarEjercicio(s, q.ejercicio, q.posicion); }, 'Ejercicio recuperado.');
        });
      }, 'pequeno'));
  }

  App.vistas.rutina = function () {
    var estado = App.estado, frenado = App.frenado();
    var d = App.decision();
    var parado = !!frenado || d.tipo === 'no'; // salud, dolor o pausa: no se ofrece entrenar
    // Sin escoger un día, se muestra lo que la app decidió para hoy.
    var deHoy = !App.ui.verDia && !frenado;
    var ajustes = null;
    if (!App.ui.verDia) {
      App.ui.dia = d.tipo === 'entrenar' ? d.dia : d.tipo === 'preguntar' ? d.sesion.dia
        : d.tipo === 'continuar' ? E.pendiente().dia : d.tipo === 'descanso' && d.hecho !== null ? d.hecho : L.diaDeSemana();
    }
    var dia = App.ui.dia;
    var lista = estado.rutina.filter(function (x) { return x.dia === dia; });
    if (deHoy && d.tipo === 'entrenar') {
      lista = d.ejercicios.map(function (x) { return x.ejercicio; });
      ajustes = d.ejercicios;
    } else if (deHoy && (d.tipo === 'descanso' || d.tipo === 'no' || d.tipo === 'aclarar')) lista = [];
    var plan = estado.plan;
    var delDia = App.diaDelPlan(dia);
    var diaCalendario = App.ui.verDia ? App.ui.pill : L.diaDeSemana();
    var esHoy = diaCalendario === L.diaDeSemana();
    var titulo = delDia ? delDia.titulo : lista.length ? 'Entrenamiento' : 'Descanso';

    var cabeza = !App.ui.verDia ? null : el('section', { class: 'portada' },
      el('small', { class: 'sobre' }, L.DIAS[diaCalendario] + (esHoy ? ' · hoy' : '')),
      el('h2', {}, titulo),
      el('p', {}, lista.length
        ? lista.length + (lista.length === 1 ? ' ejercicio' : ' ejercicios') + (delDia && delDia.minutos ? ' · unos ' + delDia.minutos + ' min' : '')
        : delDia ? 'Día sin pesas.' : 'El músculo también se construye mientras descansas.'),
      lista.length && !parado
        ? U.boton([U.icono('play'), 'Empezar entrenamiento'], function () { App.entrenar(dia); }, 'principal grande ancho') : null,
      d.tipo === 'no' && !frenado ? el('p', {}, d.texto) : null);

    var ejemplo = estado.rutinaEsEjemplo
      ? U.tarjeta('Esta es una rutina de ejemplo',
        el('p', {}, 'Crea la tuya con tu perfil, o vacíala y escribe la que te dio tu entrenador.'),
        U.botonSeguro('Vaciar y empezar la mía', function () {
          App.intentar(function () { App.cambiar(L.vaciarRutina, 'Rutina vacía. Agrega tus ejercicios.'); });
        }, 'ancho'))
      : null;

    function paso(nombre, texto) {
      return texto ? el('div', { class: 'paso' }, el('b', {}, nombre), el('span', {}, texto)) : null;
    }

    // En el celular, primero lo de hoy y los ejercicios; la semana y los ajustes van después.
    // Si ella escogió un día, la semana se queda arriba para poder cambiar a otro.
    var semanaAbajo = !App.esAncha() && !App.ui.verDia && lista.length > 0;
    var semana = [
      el('p', { class: 'parte mi-semana' }, 'Mi semana sugerida'),
      selectorDeDias(App.ui.verDia || parado ? null : d.tipo === 'entrenar' ? d.titulo : d.tipo === 'preguntar' ? d.sesion.titulo : null), cambioDeDia()
    ];
    var lateral = [
      App.ui.verDia ? null : App.saludo(), App.ui.verDia ? null : App.tarjetaPersonaliza(), App.tarjetaMensualidad(), App.tarjetaAlerta(), App.tarjetaRevision(),
      App.ui.verDia ? U.boton([U.icono('atras'), 'Volver a lo de hoy'], function () { App.ui.verDia = false; App.ui.abierto = null; App.pintar(); }, 'volver-hoy')
        : frenado ? null : App.tarjetaHoy(d),
      semanaAbajo ? null : semana, cabeza, App.tarjetaAusencia(d.tipo !== 'descanso')
    ];
    var centro = [
      deshacerQuitar(), App.tarjetaMiRutina(), semanaAbajo ? null : ejemplo,
      lista.length && !parado ? calentamiento(ajustes && ajustes[0] ? ajustes[0].peso : null) : null,
      lista.length ? el('h2', { class: 'ahora-pesas' }, 'Ahora, tu rutina') : null,
      porMusculo(lista, ajustes),
      App.ui.verDia && delDia ? [paso('Cardio', delDia.cardio), paso(lista.length ? 'Cierre' : 'Movilidad', delDia.cierre)] : null,
      (lista.length || (deHoy && d.hecho !== null && d.hecho !== undefined)) && !parado ? estiramientos() : null,
      semanaAbajo ? [el('div', { class: 'semana-abajo' }, semana), ejemplo] : null,
      App.tarjetaRespaldo(),
      el('h4', { class: 'musculo' }, 'Ajustes de la rutina'),
      U.boton([el('span', {}, L.nombreDeRutina(estado)), el('b', {}, 'Mis rutinas'), U.icono('adelante')],
        function () { App.ir('rutinas'); }, 'enlace-rutinas'),
      plan ? el('details', { class: 'tarjeta' }, el('summary', {}, 'Indicaciones'),
        plan.propia ? null : [
          el('p', {}, 'Semana ' + R.semana(plan) + '. Esfuerzo: ' + R.esfuerzo(plan) + ' de 10. Nunca hasta no poder más.'),
          el('p', {}, 'Cuando completes el tope de repeticiones en todas las series, con buena técnica y sin dolor, sube el menor salto de peso disponible.')
        ],
        el('ul', {}, plan.avisos.map(function (a) { return el('li', {}, a); }))) : null,
      el('details', { class: 'tarjeta' }, el('summary', {}, 'Cómo progresar'),
        el('p', {}, 'Cuando completes el tope de repeticiones en todas las series, con buena técnica y sin dolor, sube el menor salto de peso disponible. La app te avisa en cada ejercicio.')),
      el('details', { class: 'tarjeta', open: !estado.rutina.length }, el('summary', {}, 'Agregar un ejercicio'), formularioEjercicio(null)),
      U.boton('Tengo dolor o algo cambió', function () { App.reportarDolor(); }, 'ancho discreto')
    ];
    // En computador son dos columnas; en celular quedan una debajo de la otra.
    return [
      el('div', { class: 'col-lateral' }, lateral.flat(Infinity).filter(Boolean)),
      el('div', { class: 'col-centro' }, centro.flat(Infinity).filter(Boolean))
    ];
  };
})(this);
