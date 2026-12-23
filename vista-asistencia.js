// vista-asistencia.js — El check de cada día, las horas de ingreso y salida y
// el calendario del mes.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, S = raiz.Sesion, U = raiz.UI, M = raiz.Musculos, el = U.el;

  // Botones para decir qué trabajó. Tocar uno marca también la asistencia de ese día.
  function fichasMusculos(fecha, alCambiar) {
    var marcados = ((App.estado.musculos || {})[fecha] || []).slice();
    var vistos = M.delDia(App.estado, fecha).ejercicios.map(function (x) { return x.zona; });
    return el('div', { class: 'musculos-dia' },
      el('p', { class: 'pregunta-musculos' }, vistos.length ? '¿Trabajaste algo más?' : '¿Qué trabajaste?'),
      el('div', { class: 'fichas-musculo', role: 'group', 'aria-label': 'Músculos trabajados' }, M.ZONAS.concat('cardio').map(function (z) {
        if (vistos.indexOf(z) !== -1) return null;
        var b = U.boton(M.nombre(z), function () {
          var i = marcados.indexOf(z);
          if (i === -1) marcados.push(z); else marcados.splice(i, 1);
          App.intentar(function () {
            App.cambiar(function (s) {
              if (!L.fechasDeGym(s).has(fecha)) L.marcarAsistencia(s, fecha);
              L.ponerMusculos(s, fecha, marcados);
            });
            b.setAttribute('aria-pressed', String(i === -1));
            if (alCambiar) alCambiar();
          });
        }, 'pequeno', { 'aria-pressed': String(marcados.indexOf(z) !== -1) });
        return b;
      })));
  }

  // Lo que hizo ese día: músculos, ejercicios, kilos y cardio.
  function detalleDelDia(fecha) {
    var d = M.delDia(App.estado, fecha);
    if (!d.zonas.length) return null;
    return el('div', { class: 'detalle-dia' },
      el('p', { class: 'trabajaste' }, el('small', {}, 'Trabajaste'), el('b', {}, d.zonas.map(M.nombre).join(' · '))),
      d.ejercicios.length ? el('ul', { class: 'resumen-sesion' }, d.ejercicios.map(function (x) {
        return el('li', {}, el('span', {}, x.nombre), el('b', {}, x.series + ' × ' + x.reps + App.sufijo(x.unidad) + ' · ' + U.num(x.peso) + ' kg'));
      })) : null,
      d.cardio ? el('p', {}, 'Cardio: ' + d.cardio + ' min') : null);
  }

  function botonDescanso(fecha) {
    var descanso = (App.estado.descansos || []).indexOf(fecha) !== -1;
    return U.boton(descanso ? 'Quitar el descanso' : fecha === L.fechaLocal() ? 'Hoy descanso' : 'Ese día descansé', function () {
      App.intentar(function () {
        App.cambiar(function (s) { L.registrarDescanso(s, fecha, !descanso); }, descanso ? 'Quité el descanso.' : 'Descanso anotado.');
      });
    }, 'ancho boton-descanso', { 'aria-pressed': String(descanso) });
  }

  function tarjetaMusculos(mes) {
    var r = M.resumenMes(App.estado, mes);
    if (!r.total) return null;
    var mayor = r.zonas.length ? r.zonas[0].dias.length : 1;
    return U.tarjeta('Lo que trabajé en ' + App.nombreMes(mes),
      r.zonas.map(function (z) {
        return el('details', { class: 'musculo-mes' },
          el('summary', {}, el('span', {}, M.nombre(z.zona)),
            el('progress', { class: 'verde', max: mayor, value: z.dias.length, 'aria-hidden': 'true' }),
            el('b', {}, z.dias.length + (z.dias.length === 1 ? ' día' : ' días'))),
          el('ul', { class: 'resumen-sesion' }, z.dias.map(function (d) {
            var cuales = d.detalle.ejercicios.filter(function (x) { return x.zona === z.zona; }).map(function (x) { return x.nombre; });
            return el('li', {}, el('span', {}, U.fecha(d.fecha)),
              el('b', {}, cuales.length ? cuales.join(', ') : z.zona === 'cardio' && d.detalle.cardio ? d.detalle.cardio + ' min' : 'Anotado a mano'));
          })));
      }),
      r.faltan.length && r.zonas.length ? el('p', { class: 'faltan' }, el('b', {}, 'Sin trabajar este mes: '), r.faltan.map(M.nombre).join(', ') + '.') : null,
      r.sinAnotar ? el('p', { class: 'suave' }, r.sinAnotar + (r.sinAnotar === 1 ? ' día sin músculo anotado.' : ' días sin músculo anotado.') + ' Tócalo en el calendario.') : null);
  }

  // Quitar un día (marcado a mano o con ejercicios) siempre se hace igual: una pregunta y, después, Deshacer.
  function quitarEntreno(fecha) {
    var ejercicios = App.estado.entrenos.filter(function (r) { return r.fecha === fecha && !r.soloPeso; }).length;
    var horas = (App.estado.horarios || {})[fecha];
    var musculos = (App.estado.musculos || {})[fecha];
    var pierde = ['la asistencia',
      horas ? 'las horas (' + horas.entrada + (horas.salida ? ' a ' + horas.salida : '') + ')' : null,
      musculos && musculos.length ? 'los músculos (' + musculos.map(M.nombre).join(', ') + ')' : null,
      ejercicios ? (ejercicios === 1 ? 'el ejercicio guardado, con su peso' : 'los ' + ejercicios + ' ejercicios guardados, con sus pesos') : null].filter(Boolean);
    var lista = pierde.length > 1 ? pierde.slice(0, -1).join(', ') + ' y ' + pierde[pierde.length - 1] : pierde[0];
    var hoja;
    hoja = U.hoja('¿Quitar este día?', [
      el('p', {}, 'Se borra ' + lista + ' del ' + M.fechaBonita(fecha) + '.'),
      el('p', { class: 'suave' }, 'Después puedes deshacerlo desde Asistencia.'),
      U.boton('No, dejarlo', function () { hoja.cerrar(); }, 'principal ancho'),
      U.boton('Sí, quitar este día', function () {
        hoja.cerrar();
        App.intentar(function () {
          var copia;
          App.cambiar(function (s) { copia = L.quitarDia(s, fecha); });
          guardarQuitados(diasQuitados().filter(function (c) { return c.fecha !== fecha; }).concat(copia).slice(-10));
          App.pintar(true);
          U.avisar('Quité el ' + M.fechaBonita(fecha) + '.');
        });
      }, 'ancho peligro')
    ]);
  }

  // Los últimos días quitados, del más antiguo al más reciente. Antes se guardaba uno solo.
  function diasQuitados() {
    var lista = null;
    try { lista = JSON.parse(App.leer(App.CLAVES.diaQuitado)); } catch (e) { lista = null; }
    return [].concat(lista || []).filter(function (c) { return c && L.fechaValida(c.fecha); });
  }
  function guardarQuitados(lista) {
    if (lista.length) App.escribir(App.CLAVES.diaQuitado, JSON.stringify(lista));
    else localStorage.removeItem(App.CLAVES.diaQuitado);
  }

  function tarjetaDeshacerDia() {
    var lista = diasQuitados(), copia = lista.pop();
    if (!copia) return null;
    return el('section', { class: 'tarjeta deshacer', role: 'status' },
      el('span', {}, 'Quitaste el ' + M.fechaBonita(copia.fecha) + '.'),
      el('div', { class: 'fila' },
        U.boton('Deshacer', function () {
          App.intentar(function () {
            App.cambiar(function (s) { L.restaurarDia(s, copia); }, 'Recuperé ese día.');
            guardarQuitados(lista);
            App.pintar(true);
          });
        }, 'pequeno'),
        U.boton('Dejarlo así', function () { App.intentar(function () { guardarQuitados(lista); App.pintar(true); }); }, 'pequeno discreto')));
  }

  function alternarDia(fecha) {
    if (L.fechasDeGym(App.estado).has(fecha)) { quitarEntreno(fecha); return; }
    App.intentar(function () { App.marcarConPuntos(fecha); });
  }

  function duracion(minutos) {
    var h = Math.floor(minutos / 60), m = minutos % 60;
    return (h ? h + ' h ' : '') + (m || !h ? m + ' min' : '');
  }

  function horaActual() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function tieneEntreno(fecha) {
    return App.estado.entrenos.some(function (r) { return r.fecha === fecha && !r.soloPeso; });
  }

  // Campos de ingreso y salida de un día: se escogen en el reloj o se marcan con "Ahora mismo".
  function formularioHoras(fecha, alGuardar, alAhora) {
    var h = (App.estado.horarios || {})[fecha] || {};
    var error = el('p', { class: 'error-formulario', role: 'alert' });
    var entrada = el('input', { type: 'time', name: 'entrada', value: h.entrada || '' });
    var salida = el('input', { type: 'time', name: 'salida', value: h.salida || '' });
    function guardar(despues) {
      error.textContent = '';
      try {
        App.cambiar(function (s) { return L.guardarHorario(s, fecha, { entrada: entrada.value, salida: salida.value }); },
          function (r) { return r ? 'Horas guardadas.' : 'Borré las horas de ese día.'; });
        if (despues) despues();
      } catch (e) { error.textContent = e.message; }
    }
    function columna(nombre, campo) {
      return el('div', { class: 'hora' },
        el('label', { class: 'campo' }, el('span', {}, 'Hora de ' + nombre), campo),
        U.boton([U.icono('reloj'), 'Ahora mismo'], function () { campo.value = horaActual(); guardar(alAhora); }, 'pequeno',
          { 'aria-label': 'Poner la hora actual de ' + nombre }));
    }
    var f = el('form', { class: 'horas', novalidate: true },
      columna('ingreso', entrada), columna('salida', salida),
      el('button', { type: 'submit', class: 'ancho' }, 'Guardar horas'), error);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); guardar(alGuardar); });
    return f;
  }

  function checkDeHoy() {
    var hoy = L.fechaLocal();
    var fue = L.fechasDeGym(App.estado).has(hoy);
    var minutos = L.minutosEnGym((App.estado.horarios || {})[hoy]);
    return U.tarjeta('Mi ingreso de hoy',
      U.boton([el('span', { class: 'circulo' }, U.icono('check')),
        el('span', {}, el('b', {}, fue ? 'Hoy fuiste al gym' : 'Marcar que hoy fui al gym'),
          el('small', {}, fue ? 'Toca para quitar este día' : 'Un toque y queda registrado'))],
      function () { alternarDia(hoy); }, 'check-hoy' + (fue ? ' activo' : ''), { 'aria-pressed': String(fue) }),
      formularioHoras(hoy),
      minutos !== null ? el('p', { class: 'tiempo' }, 'Estuviste ' + duracion(minutos)) : null,
      fue ? [detalleDelDia(hoy), fichasMusculos(hoy)] : botonDescanso(hoy));
  }

  // Al tocar un día del calendario se abre para marcarlo y escribir sus horas.
  function abrirDia(fecha) {
    var hoja;
    function cerrar() { hoja.cerrar(); }
    var marca = el('div', {}), detalle = el('div', {}), descansar = el('div', {});
    // Al tocar un músculo se marca el día: los botones de la ventana se ponen al día.
    function actualizar() {
      var fue = L.fechasDeGym(App.estado).has(fecha);
      marca.replaceChildren(U.boton(fue ? 'Quitar este día' : 'Sí fui este día', function () { cerrar(); alternarDia(fecha); },
        fue ? 'ancho peligro' : 'ancho principal'));
      var d = detalleDelDia(fecha);
      detalle.replaceChildren.apply(detalle, d ? [d] : []);
      var b = fue ? null : botonDescanso(fecha);
      if (b) b.addEventListener('click', cerrar);
      descansar.replaceChildren.apply(descansar, b ? [b] : []);
    }
    actualizar();
    hoja = U.hoja(U.fecha(fecha, true), [
      marca, detalle, fichasMusculos(fecha, actualizar), descansar,
      formularioHoras(fecha, cerrar, function () { cerrar(); abrirDia(fecha); })
    ]);
  }

  function tablaDeHoras(mes) {
    var h = L.horasDelMes(App.estado, mes);
    if (!h.visitas.length) return null;
    return el('details', {}, el('summary', {}, 'Mis horas del mes'),
      h.promedio !== null ? el('p', {}, 'Total: ' + duracion(h.total) + ' · Promedio por visita: ' + duracion(h.promedio)) : null,
      U.tabla(['Día', 'Ingreso', 'Salida', 'Tiempo'], h.visitas.slice().reverse().map(function (v) {
        return [U.fecha(v.fecha), v.entrada, v.salida || '—', v.minutos === null ? '—' : duracion(v.minutos)];
      })));
  }

  function calendario() {
    var mes = App.ui.mes;
    var m = L.mesDeGym(App.estado, mes);
    var actual = mes === L.fechaLocal().slice(0, 7);
    function mover(delta) {
      App.ui.mes = L.mesAnterior(mes, -delta);
      App.pintar(true);
    }
    var casillas = [];
    for (var i = 0; i < m.vacios; i++) casillas.push(el('span', {}));
    m.dias.forEach(function (d) {
      var zonas = d.fue ? M.delDia(App.estado, d.fecha).zonas : [];
      var marca = d.fue ? (zonas.length ? [el('span', { class: 'larga' }, M.nombre(zonas[0])), el('span', { class: 'corta', 'aria-hidden': 'true' }, M.nombre(zonas[0]).slice(0, 3))] : null) : d.descanso ? U.icono('luna') : d.pausa ? 'Pausa' : null;
      var estado = d.fue ? ': fuiste' + (zonas.length ? ', ' + zonas.map(M.nombre).join(', ') : '')
        : d.descanso ? ': descanso' : d.pausa ? ': pausa' : ': sin marcar';
      casillas.push(U.boton(marca ? [el('small', {}, String(d.numero)), d.fue ? marca : el('span', {}, marca), zonas.length > 1 ? el('i', {}, '+' + (zonas.length - 1)) : null]
        : d.fue ? [el('small', {}, String(d.numero)), U.icono('check')] : String(d.numero),
        function () { abrirDia(d.fecha); },
        'casilla-dia' + (d.fue ? ' fue' : '') + (d.descanso ? ' dia-descanso' : '') + (d.pausa ? ' pausa' : '') +
        (d.esHoy ? ' hoy' : '') + (d.planeado ? ' planeado' : ''),
        { disabled: d.futuro, 'aria-pressed': String(d.fue), 'aria-label': U.fecha(d.fecha, true) + estado }));
    });
    return U.tarjeta('Mi asistencia',
      el('div', { class: 'mes-resumen' },
        el('div', {},
          el('p', {}, el('b', {}, (actual ? 'Este mes' : 'Ese mes') + ' fuiste ' + m.asistidos + (m.asistidos === 1 ? ' día' : ' días'))),
          m.planeados ? el('p', { class: 'suave' }, 'Tu plan tiene ' + m.planeados + ' días en el mes') : null)),
      el('div', { class: 'mes-cabeza' },
        U.boton(U.icono('atras'), function () { mover(-1); }, 'redondo', { 'aria-label': 'Mes anterior' }),
        el('b', {}, App.nombreMes(mes, true)),
        U.boton(U.icono('adelante'), function () { mover(1); }, 'redondo', { 'aria-label': 'Mes siguiente', disabled: actual })),
      el('div', { class: 'calendario' }, L.DIAS.map(function (d) { return el('small', {}, d.slice(0, 2)); }), casillas),
      el('p', { class: 'nota', 'data-titulo': 'Cómo se usa el calendario' }, 'Toca un día para ver qué trabajaste, marcarlo o escribir sus horas. Los días con ejercicios registrados se marcan solos. El borde indica un día planeado y la luna un descanso.'),
      tablaDeHoras(mes));
  }

  App.vistas.asistencia = function () {
    return [tarjetaDeshacerDia(), App.tarjetaAusencia(), checkDeHoy(), calendario(), tarjetaMusculos(App.ui.mes), App.tarjetaPuntos(), App.tarjetaLogros(),
      App.tarjetaCuantosDias(), App.tarjetaPausas()];
  };
})(this);
