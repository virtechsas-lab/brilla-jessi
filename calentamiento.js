// calentamiento.js — Qué hacer antes de las pesas de cada día, según la zona.
// Reglas del agente Yeson (cantidades y porcentajes son criterio suyo).
// No cuenta como cardio ni se registra.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var L = enNode ? require('./logica.js') : raiz.Logica;

  // id: [nombre, cuánto, técnica, equipo ('' ninguno, BD banda, MQ máquina), excluye, respaldos]
  var EJERCICIOS = {
    W01: ['Stairmaster suave', '5 min', 'Postura erguida sin colgarte', 'MQ', 'cad rod tob sil pie equ', 'W03 W21'],
    W02: ['Caminadora o bicicleta suave', '5 min', 'Ritmo cómodo en el que puedas hablar', 'MQ', 'cad rod tob sil pie equ', 'W03 W21'],
    W03: ['Marcha en el puesto con braceo', '5 min', 'Sube las rodillas a una altura cómoda', '', 'cad rod tob sil pie equ', 'W21'],
    W04: ['Círculos de cadera', '10 por sentido', 'Manos en la cintura, círculos amplios sin dolor', '', 'lum cad sil pie equ', ''],
    W05: ['Balanceo de piernas con apoyo', '10 adelante y atrás y 10 de lado, por pierna', 'Sujétate y no arquees la espalda', '', 'lum cad rod tob sil pie equ', 'W04'],
    W06: ['Rodilla a la pared', '10 por lado', 'Lleva la rodilla al frente sin levantar el talón', '', 'rod tob sil pie equ', ''],
    W07: ['Círculos de hombros y brazos', '10 adelante y 10 atrás', 'Empieza pequeño y amplía sin dolor', '', 'cue hom', ''],
    W08: ['Rotación de espalda alta de pie', '8 por lado', 'Gira el pecho con la cadera quieta', '', 'cue lum sil pie equ', 'W07'],
    W09: ['Sentarse y pararse de una silla', '2 vueltas de 10', 'Pies firmes y baja con control', '', 'cad rod tob sil pie', 'W10'],
    W10: ['Puente de glúteo', '2 vueltas de 12', 'Sube la cadera sin arquear la espalda', '', 'cue cad sue sil', 'W12'],
    W11: ['Pasos laterales con banda', '2 vueltas de 10 pasos por lado', 'Rodillas algo dobladas, banda siempre tensa', 'BD', 'lum cad rod tob sil pie equ', 'W12'],
    W12: ['Abrir pierna de lado con apoyo', '2 vueltas de 10 por lado', 'Tronco quieto, sin impulso', '', 'cad tob sil pie equ', 'W10'],
    W13: ['Elevación de talones', '2 vueltas de 15', 'Sube y baja lento, con apoyo', '', 'tob sil pie equ', ''],
    W14: ['Bicho muerto', '6 por lado', 'Boca arriba, brazo y pierna contrarios, espalda apoyada', '', 'cad sue sil', ''],
    W15: ['Juntar omóplatos', '2 vueltas de 12', 'Hombros atrás y abajo, suave', '', 'hom', ''],
    W16: ['Aperturas con banda', '2 vueltas de 12', 'Brazos al frente y ábrelos sin encoger los hombros', 'BD', 'cue hom cod mun', 'W15'],
    W17: ['Ángeles en la pared', '10', 'Desliza los brazos solo hasta donde no duela ni se arquee la espalda', '', 'cue hom sil pie', 'W07'],
    W18: ['Rotación externa de hombro con banda', '2 vueltas de 12 por lado', 'Codo pegado al cuerpo, banda liviana', 'BD', 'hom cod mun', 'W19 W15'],
    W19: ['Flexiones contra la pared', '2 vueltas de 10', 'Cuerpo en línea, sin llegar al cansancio', '', 'hom cod mun sil pie', 'W15'],
    W20: ['Movilidad de muñecas', '10 círculos por sentido y 10 flexiones', 'Movimiento suave, sin forzar', '', 'cod mun', ''],
    W21: ['Braceo sentado', '5 min', 'Mueve los brazos a ritmo suave, espalda erguida', '', 'hom cod', '']
  };

  // Listas fijas de su rutina propia, según el nombre de la sesión.
  var MIS_SESIONES = {
    Pierna: ['W01', 'W04', 'W06', 'W09', 'W10'], Espalda: ['W02', 'W07', 'W20', 'W15', 'W16'], 'Glúteo': ['W01', 'W05', 'W04', 'W10', 'W11'],
    Hombro: ['W02', 'W07', 'W17', 'W16', 'W18'], Pecho: ['W02', 'W07', 'W08', 'W18', 'W19']
  };

  // Para rutinas nuevas: zona -> [patrones, movilidad, activación]
  var ZONAS = {
    pierna: ['RD UP FR PA AD', 'W04 W06', 'W09 W10'], 'glúteo': ['CD AB', 'W05 W04', 'W10 W11'],
    espalda: ['TH TV', 'W07 W08', 'W15 W16'], pecho: ['EH', 'W07 W08', 'W19 W18'], hombro: ['EV HL HP', 'W07 W17', 'W16 W18'],
    brazos: ['BI TR AN', 'W07 W20', 'W19 W15'], abdomen: ['ZA ZL', 'W08 W04', 'W14 W10']
  };

  var POCOS = 'Haz movimientos suaves sin dolor y las series de aproximación. Consulta si no sabes cuáles son adecuados.';

  function codigosDe(perfil) {
    if (!perfil) return [];
    var c = (perfil.limitaciones || []).slice();
    if (c.indexOf('sil') !== -1) c.push('pie', 'sue');
    if (c.indexOf('vis') !== -1) c.push('equ');
    if (perfil.cuestaSuelo) c.push('sue');
    return c;
  }

  // Zonas del día, de la que más series tiene a la que menos.
  function zonasDe(lista) {
    var series = new Map();
    lista.forEach(function (x) {
      var e = x.catalogoId ? R.porId(x.catalogoId) : null;
      if (!e) return;
      var zona = Object.keys(ZONAS).find(function (z) { return ZONAS[z][0].split(' ').indexOf(e.patron) !== -1; });
      if (zona) series.set(zona, (series.get(zona) || 0) + x.series);
    });
    var zonas = Array.from(series.keys()).sort(function (a, b) { return series.get(b) - series.get(a); });
    if (zonas.length > 1) zonas = zonas.filter(function (z) { return z !== 'abdomen'; });
    return zonas;
  }

  function porZonas(zonas) {
    if (!zonas.length) zonas = ['hombro', 'pierna'];
    var dos = zonas.slice(0, 2);
    var ids = [dos[0] === 'pierna' || dos[0] === 'glúteo' ? 'W01' : 'W02'];
    [1, 2].forEach(function (columna) {
      var elegidos = [];
      [0, 1].forEach(function (vuelta) {
        dos.forEach(function (z) {
          var id = ZONAS[z][columna].split(' ')[vuelta];
          if (elegidos.length < 2 && elegidos.indexOf(id) === -1 && ids.indexOf(id) === -1) elegidos.push(id);
        });
      });
      ids = ids.concat(elegidos);
    });
    return ids;
  }

  // El calentamiento de un día: {ejercicios: [...], aviso}
  function delDia(estado, dia, perfil) {
    var lista = estado.rutina.filter(function (x) { return x.dia === dia; });
    if (!lista.length) return { ejercicios: [], aviso: null };
    var suyo = estado.plan && estado.plan.propia ? estado.plan.dias.find(function (d) { return d.dia === dia; }) : null;
    var fijos = suyo ? MIS_SESIONES[suyo.titulo.split(' ')[0]] : null;
    var ids = fijos || porZonas(zonasDe(lista));
    var codigos = codigosDe(perfil);
    function sirve(id) {
      var e = EJERCICIOS[id];
      if (perfil && e[3] && (perfil.equipo || []).indexOf(e[3]) === -1) return false;
      return !e[4].split(' ').some(function (c) { return codigos.indexOf(c) !== -1; });
    }
    var usados = [];
    var ejercicios = [];
    ids.forEach(function (id, posicion) {
      var opciones = [id].concat(EJERCICIOS[id][5].split(' ').filter(Boolean));
      var elegido = opciones.find(function (o) { return sirve(o) && usados.indexOf(o) === -1; });
      if (!elegido) return;
      usados.push(elegido);
      var e = EJERCICIOS[elegido];
      ejercicios.push({
        id: elegido, nombre: e[0], dosis: e[1], tecnica: e[2],
        parte: posicion === 0 ? 'Entrar en calor' : posicion < 3 ? 'Movilidad' : 'Activar los músculos'
      });
    });
    var ademas = ejercicios.filter(function (e) { return e.parte !== 'Entrar en calor'; }).length;
    return { ejercicios: ejercicios, aviso: ademas < 2 ? POCOS : null };
  }

  // Dos series livianas del primer ejercicio con pesas. No se registran.
  // pesoHoy: en un día suave las series livianas se calculan con el peso reducido.
  function aproximacion(estado, dia, pesoHoy) {
    var x = estado.rutina.find(function (r) { return r.dia === dia && r.unidad !== 's'; });
    if (!x) return null;
    var piramide = x.reps.indexOf(',') !== -1;
    var porcentajes = piramide ? [40, 60] : [50, 75];
    var ultimo = L.ultimoEntreno(estado, x.nombre);
    var base = 0, tope = 0;
    if (ultimo) {
      var clave = L.claveEjercicio(x.nombre);
      var pesos = estado.entrenos.filter(function (r) { return r.fecha === ultimo.fecha && L.claveEjercicio(r.ejercicio) === clave; })
        .map(function (r) { return r.peso; });
      base = Math.max.apply(null, pesos);
      tope = Math.min.apply(null, pesos); // nunca más que la primera serie de trabajo
    }
    if (pesoHoy !== null && pesoHoy !== undefined) base = tope = pesoHoy;
    return {
      ejercicio: x.nombre,
      series: [10, 6].map(function (reps, i) {
        var kg = base ? Math.min(Math.floor(base * porcentajes[i] / 100 / 2.5) * 2.5, tope) : 0;
        return { reps: reps, porcentaje: porcentajes[i], kg: kg || null };
      })
    };
  }

  var api = { EJERCICIOS: EJERCICIOS, delDia: delDia, aproximacion: aproximacion };
  if (enNode) module.exports = api;
  else raiz.Calentamiento = api;
})(this);
