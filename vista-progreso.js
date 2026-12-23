// vista-progreso.js — Evaluación de cada mes, fuerza, medidas y peso.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, U = raiz.UI, el = U.el;

  function campoFecha() {
    return U.campo('Fecha', 'fecha', { type: 'date', value: L.fechaLocal(), max: L.fechaLocal() });
  }

  function mesActual() { return L.fechaLocal().slice(0, 7); }

  function irA(seccion) {
    App.ui.progreso = seccion;
    App.pintar();
    window.scrollTo(0, 0);
  }

  function borrar(lista, id) {
    return U.botonSeguro('Borrar', function () {
      App.intentar(function () { App.cambiar(function (s) { L.borrarRegistro(s, lista, id); }, 'Registro borrado.'); });
    }, 'pequeno');
  }

  // Muestra los últimos registros y deja ver el resto si se pide.
  function recortada(nombre, encabezados, filas) {
    var todo = App.ui.verTodo[nombre] || filas.length <= 10;
    return [U.tabla(encabezados, todo ? filas : filas.slice(0, 10)),
      filas.length <= 10 ? null : U.boton(todo ? 'Ver menos' : 'Ver los ' + (filas.length - 10) + ' anteriores',
        function () { App.ui.verTodo[nombre] = !todo; App.pintar(true); }, 'ancho')];
  }

  // Recordatorios de lo que falta anotar este mes.
  function pendientesDelMes() {
    var mes = mesActual(), nombre = App.nombreMes(mes);
    function falta(lista) { return !App.estado[lista].some(function (r) { return r.fecha.slice(0, 7) === mes; }); }
    var sinMedidas = falta('medidas'), sinFuerza = falta('entrenos');
    if (!sinMedidas && !sinFuerza) return null;
    return el('section', { class: 'tarjeta destacada' },
      el('h2', {}, 'Pendiente de ' + nombre),
      sinFuerza ? U.boton('Anotar mis pesos', function () { App.ui.anotar = true; irA('fuerza'); }, 'ancho principal') : null,
      sinMedidas ? U.boton('Tomar mis medidas', function () { irA('medidas'); }, 'ancho') : null);
  }

  // ---------- Evaluación del mes ----------
  var ESTADOS = { sube: ['▲', 'Subiste'], igual: ['=', 'Igual'], baja: ['▼', 'Bajaste'], nuevo: ['•', 'Primer registro'] };

  function frase(ev, nombre) {
    var comparables = ev.suben + ev.igual + ev.bajan;
    if (!ev.ejercicios.length) return 'No hay pesos anotados en ' + nombre + '.';
    if (!comparables) return 'Este es tu punto de partida. El próximo mes podrás comparar.';
    return 'Subiste en ' + ev.suben + ' de ' + comparables + (comparables === 1 ? ' ejercicio' : ' ejercicios') +
      ', ' + ev.igual + ' sin cambio y ' + ev.bajan + ' por debajo.';
  }

  function cardioDelMes(mes) {
    var lista = (App.estado.cardios || []).filter(function (c) { return c.fecha.slice(0, 7) === mes; });
    return { veces: lista.length, minutos: lista.reduce(function (t, c) { return t + c.minutos; }, 0) };
  }

  function evaluacion() {
    var mes = App.ui.mesProgreso;
    var ev = L.evaluacionDelMes(App.estado, mes);
    var nombre = App.nombreMes(mes);
    function mover(delta) { App.ui.mesProgreso = L.mesAnterior(mes, -delta); App.pintar(true); }

    var cabeza = el('div', { class: 'mes-cabeza' },
      U.boton(U.icono('atras'), function () { mover(-1); }, 'redondo', { 'aria-label': 'Mes anterior' }),
      el('b', {}, App.nombreMes(mes, true)),
      U.boton(U.icono('adelante'), function () { mover(1); }, 'redondo', { 'aria-label': 'Mes siguiente', disabled: mes === mesActual() }));

    var resumen = el('div', { class: 'datos' },
      U.dato('Días en el gym', String(ev.asistidos)),
      U.dato('Ejercicios en subida', String(ev.suben)),
      U.dato('Kilos movidos', U.num(ev.kilos), 'de entrenamientos registrados'),
      U.dato('Cardio', cardioDelMes(mes).minutos + ' min', cardioDelMes(mes).veces + (cardioDelMes(mes).veces === 1 ? ' sesión' : ' sesiones')),
      U.dato('Peso corporal', ev.peso ? U.num(ev.peso.ahora.valor) + ' kg' : '—',
        ev.peso && ev.peso.cambio !== null ? U.conSigno(ev.peso.cambio) + ' kg vs. ' + U.fecha(ev.peso.antes.fecha) : ''));

    var fuerza = U.tarjeta('Mi fuerza',
      el('p', { class: 'veredicto' }, frase(ev, nombre)),
      el('ul', { class: 'avances' }, ev.ejercicios.map(function (e) {
        return el('li', {},
          el('span', {}, el('b', {}, e.nombre),
            el('small', {}, (e.antes ? U.num(e.antes.valor) + ' kg → ' : '') + U.num(e.ahora.valor) + ' kg')),
          el('span', { class: 'resultado ' + e.resultado }, ESTADOS[e.resultado][0] + ' ' +
            (e.antes ? App.textoCambio(e.antes, e.ahora) : ESTADOS[e.resultado][1])));
      })),
      el('p', { class: 'nota' }, 'Compara tu mejor marca del mes con la del último mes anterior en que hiciste el ejercicio.'));

    var medidas = ev.medidas.length ? U.tarjeta('Mis medidas',
      el('ul', { class: 'avances' }, ev.medidas.map(function (m) {
        return el('li', {},
          el('span', {}, el('b', {}, m.nombre),
            el('small', {}, (m.antes ? U.num(m.antes.valor) + ' → ' : '') + U.num(m.ahora.valor) + ' cm')),
          m.antes ? App.flecha(m.clave, m.antes.valor, m.ahora.valor) : el('span', { class: 'resultado nuevo' }, 'Primer registro'));
      })),
      el('p', { class: 'nota' }, 'Compara con la medición anterior a ' + nombre + '.'))
      : U.tarjeta('Mis medidas', el('p', {}, 'No hay medidas en ' + nombre + '.'));

    var meses = L.asistenciaPorMes(App.estado, mes, 6);
    var asistencia = U.tarjeta('Días en el gym, últimos 6 meses',
      U.barras(meses.map(function (m) { return { etiqueta: App.nombreMes(m.mes).slice(0, 3), valor: m.dias }; }), 'días', 'Días de asistencia por mes'));

    return [cabeza, App.tarjetaResumen(mes), objetivosActivos(), pendientesDelMes(), resumen, fuerza, medidas, asistencia];
  }

  // Vistazo a los objetivos dentro de "Mi mes".
  function objetivosActivos() {
    var lista = raiz.Metas.permisos(App.perfil).todo ? [] : raiz.Metas.activos(App.estado);
    return el('section', { class: 'tarjeta' }, el('h2', {}, 'Mis objetivos'),
      lista.map(function (o) {
        var a = raiz.Metas.avance(App.estado, o);
        return el('div', { class: 'mini-objetivo' }, el('h3', {}, o.nombre), App.barraObjetivo(o, a));
      }),
      U.boton(lista.length ? 'Ver mis objetivos' : 'Poner un objetivo', function () { irA('objetivos'); }, 'ancho'));
  }

  // ---------- Fuerza ----------
  function anotarPesos() {
    var dias = Array.from(new Set(App.estado.rutina.map(function (x) { return x.dia; }))).sort();
    if (!dias.length) return null;
    if (dias.indexOf(App.ui.diaPesos) === -1) {
      App.ui.diaPesos = dias.indexOf(L.diaDeSemana()) !== -1 ? L.diaDeSemana() : dias[0];
    }
    var lista = App.estado.rutina.filter(function (x) { return x.dia === App.ui.diaPesos; });
    var selector = el('select', { name: 'dia' }, dias.map(function (d) {
      var plan = App.diaDelPlan(d);
      return el('option', { value: d, selected: d === App.ui.diaPesos }, L.DIAS[d] + (plan ? ' · ' + plan.titulo : ''));
    }));
    selector.addEventListener('change', function () { App.ui.diaPesos = Number(selector.value); App.ui.anotar = true; App.pintar(true); });
    var escrito = App.ui.pesos;
    var fecha = el('input', { type: 'date', name: 'fecha', value: escrito.fecha || L.fechaLocal(), max: L.fechaLocal() });
    fecha.addEventListener('input', function () { escrito.fecha = fecha.value; });
    var error = el('p', { class: 'error-formulario', role: 'alert' });
    var casillas = lista.map(function (x) {
      var u = L.ultimoEntreno(App.estado, x.nombre);
      var entrada = el('input', { inputmode: 'decimal', autocomplete: 'off', value: escrito.kg[x.id] || '', placeholder: u ? U.num(u.peso) : 'kg', 'aria-label': 'Kilos en ' + x.nombre });
      entrada.addEventListener('input', function () { escrito.kg[x.id] = entrada.value; });
      return el('label', { class: 'linea-peso' }, el('span', {}, x.nombre), entrada);
    });
    var formulario = el('form', { novalidate: true },
      el('label', { class: 'campo' }, el('span', {}, 'Fecha'), fecha),
      el('label', { class: 'campo' }, el('span', {}, 'Día de la rutina'), selector),
      el('p', { class: 'nota' }, 'Escribe los kilos que alzaste. Deja vacíos los que no hiciste.'),
      casillas,
      el('button', { type: 'submit', class: 'principal ancho' }, 'Guardar mis pesos'), error);
    formulario.addEventListener('submit', function (ev) {
      ev.preventDefault();
      error.textContent = '';
      var filas = lista.map(function (x, i) {
        return { ejercicio: x.nombre, ejercicioId: x.id, peso: casillas[i].querySelector('input').value };
      });
      var antes = null, cuando = fecha.value;
      try {
        App.ui.anotar = false;
        // Solo se limpia lo de este día; lo escrito para otros días se conserva.
        antes = Object.assign({}, escrito.kg);
        lista.forEach(function (x) { delete escrito.kg[x.id]; });
        var quedan = Object.keys(escrito.kg).some(function (id) { return String(escrito.kg[id]).trim(); });
        escrito.fecha = quedan ? cuando : null;
        App.cambiar(function (s) { return L.registrarPesos(s, cuando, filas); }, function (n) {
          return 'Guardé ' + n + (n === 1 ? ' peso' : ' pesos') + ' del ' + U.fecha(cuando) + '.';
        });
      } catch (e) { if (antes) escrito.kg = antes; escrito.fecha = cuando; App.ui.anotar = true; error.textContent = e.message; }
    });
    var caja = el('details', { class: 'tarjeta', open: App.ui.anotar }, el('summary', {}, 'Anotar mis pesos'), formulario);
    caja.addEventListener('toggle', function () { App.ui.anotar = caja.open; });
    return caja;
  }

  function fuerza() {
    var ejercicios = L.ejerciciosConHistorial(App.estado);
    if (!ejercicios.length) {
      return [anotarPesos(), U.tarjeta('Tu gráfica de fuerza',
        el('p', {}, 'Anota tus pesos o termina un entrenamiento y aquí verás cuánto vas alzando.'))];
    }
    if (!ejercicios.some(function (e) { return e.clave === App.ui.ejercicio; })) App.ui.ejercicio = ejercicios[0].clave;
    var serie = L.serieEjercicio(App.estado, App.ui.ejercicio);
    var primero = serie[0], ultimo = serie[serie.length - 1], mejor = L.mejorMarca(serie);
    var lista = el('select', { 'aria-label': 'Ejercicio' }, ejercicios.map(function (e) {
      return el('option', { value: e.clave, selected: e.clave === App.ui.ejercicio }, e.nombre);
    }));
    lista.addEventListener('change', function () { App.ui.ejercicio = lista.value; App.pintar(true); });

    // Mejor marca de cada mes y cuánto cambió frente al mes anterior con datos.
    var porMes = new Map();
    serie.forEach(function (m) {
      var mes = m.fecha.slice(0, 7);
      porMes.set(mes, L.mejorMarca([porMes.get(mes), m].filter(Boolean)));
    });
    var meses = Array.from(porMes);
    var filasMes = meses.map(function (p, i) {
      return [App.nombreMes(p[0], true), App.textoMarca(p[1]), i ? App.textoCambio(meses[i - 1][1], p[1]) : '—'];
    }).reverse();

    var filas = App.estado.entrenos.filter(function (x) { return L.claveEjercicio(x.ejercicio) === App.ui.ejercicio; }).reverse()
      .map(function (x) {
        return [U.fecha(x.fecha, true), U.num(x.peso) + ' kg',
          x.soloPeso ? 'Solo peso' : x.series + ' × ' + x.reps + App.sufijo(x.unidad), borrar('entrenos', x.id)];
      });
    return [
      anotarPesos(),
      U.tarjeta('Elige un ejercicio', lista),
      el('div', { class: 'datos' },
        U.dato('Empezaste en', U.num(primero.valor) + ' kg', U.fecha(primero.fecha, true)),
        U.dato('Última vez', U.num(ultimo.valor) + ' kg', U.fecha(ultimo.fecha, true)),
        U.dato('Mayor peso registrado', U.num(mejor.valor) + ' kg', U.fecha(mejor.fecha, true)),
        U.dato('Cambio total', serie.length > 1 ? App.textoCambio(primero, ultimo) : '—')),
      U.tarjeta('Mi progreso', U.grafica(serie, 'kg', 'Mayor peso levantado por día'),
        el('p', { class: 'nota', 'data-titulo': 'Cómo leer la gráfica' }, 'La gráfica muestra kilos. Subir repeticiones con el mismo peso también es avanzar. En máquinas asistidas es al revés: más peso significa más ayuda.')),
      U.tarjeta('Mes a mes', U.tabla(['Mes', 'Mejor marca', 'Cambio'], filasMes)),
      U.tarjeta('Historial', recortada('fuerza', ['Fecha', 'Peso', 'Series × reps', ''], filas))
    ];
  }

  // ---------- Medidas ----------
  var COMO_MEDIR = {
    cintura: 'Mitad entre la última costilla y el borde superior de la cadera, al soltar el aire.',
    cadera: 'La parte más ancha de los glúteos.',
    pecho: 'A la altura de los pezones, respirando normal.',
    brazo: 'Mitad entre la punta del hombro y la del codo, relajado, siempre el mismo lado.',
    muslo: 'Mitad entre la ingle y el borde superior de la rótula, siempre el mismo lado.',
    pantorrilla: 'La parte más ancha, de pie, siempre la misma pierna.'
  };

  function medidas() {
    var delMes = App.estado.medidas.some(function (r) { return r.fecha.slice(0, 7) === mesActual(); });
    var registrar = el('details', { class: 'tarjeta' + (delMes ? '' : ' destacada'), open: !App.estado.medidas.length },
      el('summary', {}, delMes ? 'Registrar otra medición' : 'Medición de ' + App.nombreMes(mesActual())),
      U.formulario([campoFecha()].concat(L.MEDIDAS.map(function (m) { return U.campoNumero(m.nombre, m.clave); })), 'Guardar medidas',
        function (d) {
          App.cambiar(function (s) { return L.registrarMedidas(s, d); }, function (res) {
            return res === 'actualizado' ? 'Actualicé las medidas de ese día.' : 'Medidas guardadas.';
          });
        }),
      el('p', { class: 'nota' }, 'Llena solo las que tengas. Para corregir un dato, guarda otra vez con la misma fecha.'),
      el('details', {}, el('summary', {}, 'Cómo tomar cada medida'),
        el('p', { class: 'nota', 'data-titulo': 'Cómo medirme bien' }, 'De pie, cinta horizontal y sin apretar, idealmente en la mañana antes de comer, una vez al mes.'),
        el('ul', {}, L.MEDIDAS.map(function (m) { return el('li', {}, el('b', {}, m.nombre + ': '), COMO_MEDIR[m.clave]); }))));
    var agregar = U.boton([U.icono('mas'), 'Agregar medidas'], function () {
      registrar.open = true;
      registrar.scrollIntoView({ block: 'start' });
      var primera = registrar.querySelector('input:not([type="date"])');
      if (primera) primera.focus({ preventScroll: true });
    }, 'principal ancho discreto agregar-medidas');
    if (!App.estado.medidas.length) return [agregar, registrar, U.tarjeta(null, el('p', {}, 'Registra tus primeras medidas para ver tu avance.'))];

    var conDatos = L.MEDIDAS.map(function (m) {
      var serie = L.serieMedida(App.estado, m.clave);
      return serie.length ? { medida: m, serie: serie, r: L.resumenSerie(serie) } : null;
    }).filter(Boolean);

    var actuales = App.tarjetasDeMedidas();
    var graficas = el('div', { class: 'graficas' });
    function dibujar() {
      var elegida = conDatos.find(function (d) { return d.medida.clave === App.ui.medidaGrafica; }) || conDatos[0];
      graficas.replaceChildren(U.tarjeta('Gráfica',
        el('div', { class: 'fichas-medida', role: 'group', 'aria-label': 'Qué medida graficar' }, conDatos.map(function (d) {
          return U.boton(d.medida.nombre, function () { App.ui.medidaGrafica = d.medida.clave; dibujar(); U.dibujarGraficas(); }, 'pequeno',
            { 'aria-pressed': String(d === elegida) });
        })),
        U.grafica(elegida.serie, 'cm', 'Evolución de ' + elegida.medida.nombre)));
    }
    dibujar();
    var filas = App.estado.medidas.slice().reverse().map(function (x) {
      return [U.fecha(x.fecha, true)].concat(L.MEDIDAS.map(function (m) { return x[m.clave] === undefined ? '—' : U.num(x[m.clave]); }),
        borrar('medidas', x.id));
    });
    return [
      agregar, actuales, registrar,
      graficas,
      (function (t) { t.classList.add('ancha-completa'); return t; })(
        U.tarjeta('Historial (cm)', recortada('medidas', ['Fecha'].concat(L.MEDIDAS.map(function (m) { return m.nombre; }), ''), filas)))
    ];
  }

  // ---------- Peso corporal ----------
  function peso() {
    var serie = L.seriePeso(App.estado);
    var r = L.resumenSerie(serie);
    var ritmo = L.ritmoSemanal(serie);
    var registrar = U.tarjeta('Registrar peso', U.formulario(
      [campoFecha(), U.campoNumero('Peso, kg', 'kg')], 'Guardar',
      function (d) {
        App.cambiar(function (s) { return L.registrarPeso(s, d); }, function (res) {
          return res === 'reemplazado' ? 'Ya había un peso ese día: lo reemplacé.' : 'Peso guardado.';
        });
      }));
    if (!r) return [registrar, U.tarjeta(null, el('p', {}, 'Registra tu primer peso para ver tu avance.'))];
    return [
      el('div', { class: 'datos' },
        U.dato('Empezaste en', U.num(r.primero.valor) + ' kg', U.fecha(r.primero.fecha, true)),
        U.dato('Último registro', U.num(r.ultimo.valor) + ' kg', U.fecha(r.ultimo.fecha, true)),
        U.dato('Cambio total', r.cantidad > 1 ? U.conSigno(r.cambioTotal) + ' kg' : '—',
          r.cambioAnterior !== null ? U.conSigno(r.cambioAnterior) + ' kg vs. el anterior' : ''),
        U.dato('Ritmo semanal (estimado)', ritmo === null ? '—' : U.conSigno(ritmo) + ' kg',
          ritmo === null ? 'Necesita 3 registros en 4 semanas, con 14 días o más entre el primero y el último'
            : '4 semanas hasta el ' + U.fecha(r.ultimo.fecha, true))),
      U.tarjeta('Evolución', U.grafica(serie, 'kg', 'Evolución del peso corporal'),
        el('p', { class: 'nota' }, 'El peso sube y baja de un día a otro por el agua y la comida. Mira la tendencia, no un solo día.')),
      registrar,
      U.tarjeta('Historial', recortada('peso', ['Fecha', 'Peso', ''], App.estado.peso.slice().reverse().map(function (x) {
        return [U.fecha(x.fecha, true), U.num(x.kg) + ' kg', borrar('peso', x.id)];
      })))
    ];
  }

  App.vistas.progreso = function () {
    var partes = { mes: evaluacion, objetivos: App.vistaObjetivos, fuerza: fuerza, medidas: medidas, peso: peso };
    return [
      U.segmentos([['mes', 'Mi mes'], ['objetivos', 'Objetivos'], ['fuerza', 'Fuerza'], ['medidas', 'Medidas'], ['peso', 'Peso']], App.ui.progreso,
        function (v) { App.ui.progreso = v; App.pintar(); }, 'Qué avance ver'),
      partes[App.ui.progreso]()
    ];
  };
})(this);
