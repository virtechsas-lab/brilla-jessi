// sesion.js — El "modo entrenamiento": preparar la sesión, marcar series y
// guardarla en el historial. No toca la pantalla.
(function (raiz) {
  'use strict';

  var L = typeof require === 'function' && typeof module !== 'undefined' ? require('./logica.js') : raiz.Logica;

  function planVigente(estado, hoy) {
    if (!estado.plan) return false;
    return L.numeroDeDia(hoy) - L.numeroDeDia(estado.plan.fecha) < 14;
  }

  // En las primeras dos semanas de una rutina sugerida se hacen menos series.
  function seriesDe(estado, x, hoy) {
    return x.series12 && planVigente(estado, hoy || L.fechaLocal()) ? x.series12 : x.series;
  }

  function segundosDeDescanso(x) {
    var m = /\d+/.exec(x.descanso || '');
    return m ? Number(m[0]) : 90;
  }

  function crear(estado, dia, hoy) {
    hoy = hoy || L.fechaLocal();
    var lista = estado.rutina.filter(function (x) { return x.dia === dia; });
    if (!lista.length) throw new Error('Ese día no tiene ejercicios.');
    var delPlan = estado.plan ? estado.plan.dias.find(function (d) { return d.dia === dia; }) : null;
    var minutos = delPlan && /\d+/.exec(delPlan.cardio);
    return {
      fecha: hoy,
      dia: dia,
      actual: 0,
      cardio: delPlan && delPlan.cardio ? { texto: delPlan.cardio, minutos: minutos ? Number(minutos[0]) : 20 } : null,
      ejercicios: lista.map(function (x) {
        var antes = L.ultimasSeries(estado, x.nombre);
        var metas = x.reps.split(',').map(function (t) { var m = /\d+/.exec(t); return m ? Number(m[0]) : 10; });
        var piramide = metas.length > 1;
        var series = [];
        for (var i = 0; i < seriesDe(estado, x, hoy); i++) {
          var previa = antes.length ? antes[Math.min(i, antes.length - 1)] : null;
          var peso = previa ? previa.peso : x.pesoObjetivo;
          // En pirámide mandan las repeticiones de la rutina; si no, las de la última vez.
          var reps = piramide ? metas[Math.min(i, metas.length - 1)] : previa && previa.reps !== null ? previa.reps : metas[0];
          series.push({ peso: peso === null || peso === undefined ? 0 : peso, reps: reps, hecha: false });
        }
        return {
          ejercicioId: x.id, nombre: x.nombre, objetivo: x.reps, unidad: x.unidad === 's' ? 's' : 'r',
          porLado: x.porLado === true, catalogoId: x.catalogoId || null, piramide: piramide, nota: x.nota || '',
          descanso: segundosDeDescanso(x), series: series
        };
      })
    };
  }

  // La sesión que propone "Hoy te toca", con sus series, pesos y cardio ya ajustados.
  function desdeDecision(estado, d, hoy) {
    var rutina = d.ejercicios.map(function (x) {
      return Object.assign({}, x.ejercicio, { dia: d.dia, series: x.series, series12: undefined });
    });
    var sesion = crear({ rutina: rutina, entrenos: estado.entrenos, plan: estado.plan }, d.dia, hoy);
    d.ejercicios.forEach(function (x, i) {
      if (x.peso === null || x.peso === undefined) return;
      sesion.ejercicios[i].series.forEach(function (s) { s.peso = x.peso; });
    });
    sesion.cardio = d.cardio ? { texto: 'Cardio suave: unos ' + d.cardio + ' minutos.', minutos: d.cardio } : null;
    sesion.suave = !!d.suave;
    return sesion;
  }

  // Marca o desmarca una serie. Al marcar, revisa que los números tengan sentido.
  function marcar(sesion, i, j) {
    var e = sesion.ejercicios[i];
    var s = e.series[j];
    if (s.hecha) { s.hecha = false; return false; }
    var prueba = L.estadoVacio();
    L.registrarEntreno(prueba, {
      ejercicio: e.nombre, fecha: sesion.fecha, peso: s.peso, reps: s.reps, series: 1, unidad: e.unidad
    }, sesion.fecha);
    s.peso = prueba.entrenos[0].peso;
    s.reps = prueba.entrenos[0].reps;
    s.hecha = true;
    // Las series que faltan arrancan con los mismos números. En una pirámide
    // cada serie conserva sus repeticiones y solo se completa el peso vacío.
    e.series.slice(j + 1).forEach(function (otra) {
      if (otra.hecha) return;
      if (!e.piramide) { otra.peso = s.peso; otra.reps = s.reps; }
      else if (!Number(otra.peso)) otra.peso = s.peso;
    });
    return true;
  }

  function avance(sesion) {
    var total = 0, hechas = 0;
    sesion.ejercicios.forEach(function (e) {
      e.series.forEach(function (s) { total += 1; if (s.hecha) hechas += 1; });
    });
    return { total: total, hechas: hechas };
  }

  // Pasa al historial solo las series marcadas. Series iguales se juntan.
  function terminar(estado, sesion, hoy) {
    hoy = hoy || L.fechaLocal();
    var resumen = { ejercicios: 0, series: 0, kilos: 0, records: [] };
    sesion.ejercicios.forEach(function (e) {
      var hechas = e.series.filter(function (s) { return s.hecha; });
      if (!hechas.length) return;
      var clave = L.claveEjercicio(e.nombre);
      var antes = L.mejorMarca(L.serieEjercicio(estado, clave));
      var grupos = new Map();
      hechas.forEach(function (s) {
        var k = s.peso + '|' + s.reps;
        if (!grupos.has(k)) grupos.set(k, { peso: s.peso, reps: s.reps, series: 0 });
        grupos.get(k).series += 1;
      });
      grupos.forEach(function (g) {
        L.registrarEntreno(estado, {
          ejercicioId: e.ejercicioId, ejercicio: e.nombre, fecha: sesion.fecha,
          peso: g.peso, reps: g.reps, series: g.series, unidad: e.unidad
        }, hoy);
      });
      resumen.ejercicios += 1;
      resumen.series += hechas.length;
      if (e.unidad === 'r') {
        hechas.forEach(function (s) { resumen.kilos += s.peso * s.reps * (e.porLado ? 2 : 1); });
      }
      var maximo = Math.max.apply(null, hechas.map(function (s) { return s.peso; }));
      if (antes && maximo > antes.valor) resumen.records.push(e.nombre);
    });
    if (sesion.cardioMinutos) {
      L.registrarCardio(estado, { fecha: sesion.fecha, minutos: sesion.cardioMinutos }, hoy);
      resumen.cardio = sesion.cardioMinutos;
    }
    if (!resumen.series) throw new Error('Marca al menos una serie antes de guardar.');
    if (estado.descansos) L.registrarDescanso(estado, sesion.fecha, false, hoy); // entrenó: ya no fue descanso
    resumen.kilos = Math.round(resumen.kilos);
    return resumen;
  }

  // Los 7 días de esta semana: qué estaba planeado y qué se hizo.
  function semana(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var p = hoy.split('-').map(Number);
    var posicion = L.diaDeSemana(new Date(p[0], p[1] - 1, p[2]));
    var dias = [];
    var fechas = L.fechasDeGym(estado);
    for (var i = 0; i < 7; i++) {
      var fecha = L.fechaLocal(new Date(p[0], p[1] - 1, p[2] - posicion + i));
      var fuente = L.diaFuente(estado, i, fecha);
      var tieneEjercicios = estado.rutina.some(function (x) { return x.dia === fuente; });
      var suave = !tieneEjercicios && !!(estado.plan && estado.plan.dias.some(function (d) { return d.dia === fuente; }));
      dias.push({
        dia: i, fecha: fecha, numero: Number(fecha.slice(8)), esHoy: fecha === hoy,
        planeado: tieneEjercicios,
        suave: suave,
        hecho: fechas.has(fecha)
      });
    }
    return dias;
  }

  // Semanas seguidas con al menos un entreno. La semana en curso no rompe la racha.
  function racha(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var p = hoy.split('-').map(Number);
    var lunes = L.numeroDeDia(hoy) - L.diaDeSemana(new Date(p[0], p[1] - 1, p[2]));
    var semanas = new Set(Array.from(L.fechasDeGym(estado)).map(function (f) {
      return Math.floor((L.numeroDeDia(f) - lunes) / 7);
    }));
    var cuenta = semanas.has(0) ? 1 : 0;
    for (var s = -1; semanas.has(s); s--) cuenta += 1;
    return cuenta;
  }

  var api = {
    seriesDe: seriesDe, crear: crear, desdeDecision: desdeDecision, marcar: marcar, avance: avance,
    terminar: terminar, semana: semana, racha: racha
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Sesion = api;
})(this);
