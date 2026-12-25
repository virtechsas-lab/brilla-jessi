// musculos.js — Qué músculos se trabajaron de verdad: cada día y en todo el mes.
// Sale de los ejercicios registrados y de lo que ella marca a mano. No se deduce
// del día de la semana.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var V = enNode ? require('./videos.js') : raiz.Videos;
  if (enNode) require('./ejercicios-extra.js'); // agrega sus ejercicios al catálogo

  var ZONA_DE = {
    RD: 'pierna', UP: 'pierna', AD: 'pierna', PA: 'pierna', FR: 'pierna', CD: 'glúteo', AB: 'glúteo', TH: 'espalda',
    TV: 'espalda', BI: 'brazos', AN: 'brazos', TR: 'brazos', EV: 'hombro', HL: 'hombro', HP: 'hombro', EH: 'pecho',
    ZA: 'abdomen', ZL: 'abdomen', BL: 'abdomen'
  };
  var ZONAS = ['pierna', 'glúteo', 'espalda', 'pecho', 'hombro', 'brazos', 'abdomen'];

  function nombre(zona) { return zona.charAt(0).toUpperCase() + zona.slice(1); }

  // Busca el ejercicio en la rutina actual, en las anteriores y en el catálogo.
  function zonaDe(estado, registro) {
    var clave = L.claveEjercicio(registro.ejercicio);
    var listas = [estado.rutina].concat((estado.historialRutinas || []).map(function (g) { return g.rutina; }));
    var encontrado = null;
    listas.some(function (lista) {
      encontrado = lista.find(function (x) { return x.id === registro.ejercicioId && x.catalogoId; }) ||
        lista.find(function (x) { return x.catalogoId && L.claveEjercicio(x.nombre) === clave; });
      return !!encontrado;
    });
    var e = encontrado ? R.porId(encontrado.catalogoId)
      : R.CATALOGO.find(function (x) { return L.claveEjercicio(x.nombre) === clave; }) || R.porId(V.idDe(registro.ejercicio));
    return e ? ZONA_DE[e.patron] || null : null;
  }

  function delDia(estado, fecha) {
    var ejercicios = estado.entrenos.filter(function (r) { return r.fecha === fecha && !r.soloPeso; }).map(function (r) {
      return { nombre: r.ejercicio, series: r.series, reps: r.reps, peso: r.peso, unidad: r.unidad, zona: zonaDe(estado, r) };
    });
    var manual = (estado.musculos || {})[fecha] || [];
    var zonas = ZONAS.filter(function (z) {
      return manual.indexOf(z) !== -1 || ejercicios.some(function (x) { return x.zona === z; });
    });
    // El primero es el músculo con el que empezó (el de su sesión), no el que más series sumó:
    // en "Espalda + Bíceps" el día es de espalda. El abdomen, que suele acompañar, va al final.
    var orden = [];
    ejercicios.forEach(function (x) { if (x.zona && orden.indexOf(x.zona) === -1) orden.push(x.zona); });
    function lugar(z) { var i = orden.indexOf(z); return i === -1 ? 100 + ZONAS.indexOf(z) : i; }
    zonas.sort(function (a, b) { return (a === 'abdomen') - (b === 'abdomen') || lugar(a) - lugar(b); });
    var cardio = (estado.cardios || []).find(function (c) { return c.fecha === fecha; });
    if (manual.indexOf('cardio') !== -1 || cardio) zonas.push('cardio');
    return { zonas: zonas, manual: manual, ejercicios: ejercicios, cardio: cardio ? cardio.minutos : null };
  }

  function fechaAntes(hoy, n) {
    var p = hoy.split('-').map(Number);
    return L.fechaLocal(new Date(p[0], p[1] - 1, p[2] - n));
  }
  function fechaBonita(fecha) {
    var p = fecha.split('-').map(Number);
    return new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(p[0], p[1] - 1, p[2], 12));
  }
  // El último día que fue al gym antes de hoy (lo marcado en Asistencia o con ejercicios) y qué trabajó.
  function ultimoDia(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var gym = L.fechasDeGym(estado);
    for (var i = 1; i <= 180; i++) {
      var f = fechaAntes(hoy, i);
      if (gym.has(f)) return { fecha: f, dias: i, zonas: delDia(estado, f).zonas };
    }
    return null;
  }
  // La última vez que trabajó ese músculo.
  function ultimaVez(estado, zona, hoy) {
    hoy = hoy || L.fechaLocal();
    var gym = L.fechasDeGym(estado);
    for (var i = 1; i <= 180; i++) {
      var f = fechaAntes(hoy, i);
      if (gym.has(f) && delDia(estado, f).zonas.indexOf(zona) !== -1) return { fecha: f, dias: i };
    }
    return null;
  }
  // "Ayer entrenaste pierna" o "Tu último entreno fue hace 3 días (viernes 28 nov): espalda".
  function textoUltimo(estado, hoy) {
    var u = ultimoDia(estado, hoy);
    if (!u) return null;
    var zonas = u.zonas.map(function (z) { return z.toLowerCase(); });
    var lista = zonas.length > 1 ? zonas.slice(0, -1).join(', ') + ' y ' + zonas[zonas.length - 1] : zonas[0];
    if (u.dias === 1) return lista ? 'Ayer entrenaste ' + lista + '.' : 'Ayer fuiste al gym.';
    return 'Tu último entreno fue ' + (u.dias === 2 ? 'anteayer' : 'hace ' + u.dias + ' días') + ' (' + fechaBonita(u.fecha) + ')' + (lista ? ': ' + lista : '') + '.';
  }

  function resumenMes(estado, mes) {
    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f.slice(0, 7) === mes; }).sort();
    var dias = fechas.map(function (f) { return { fecha: f, detalle: delDia(estado, f) }; });
    var zonas = ZONAS.concat('cardio').map(function (z) {
      return { zona: z, dias: dias.filter(function (d) { return d.detalle.zonas.indexOf(z) !== -1; }) };
    });
    return {
      total: fechas.length,
      zonas: zonas.filter(function (z) { return z.dias.length; }).sort(function (a, b) { return b.dias.length - a.dias.length; }),
      faltan: zonas.filter(function (z) { return !z.dias.length && z.zona !== 'cardio'; }).map(function (z) { return z.zona; }),
      sinAnotar: dias.filter(function (d) { return !d.detalle.zonas.length; }).length
    };
  }

  var api = { ZONA_DE: ZONA_DE, ZONAS: ZONAS, nombre: nombre, zonaDe: zonaDe, delDia: delDia, resumenMes: resumenMes,
    ultimoDia: ultimoDia, ultimaVez: ultimaVez, textoUltimo: textoUltimo, fechaBonita: fechaBonita };
  if (enNode) module.exports = api;
  else raiz.Musculos = api;
})(this);
