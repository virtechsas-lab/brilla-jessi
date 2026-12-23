// estiramientos.js — Estiramientos suaves para cerrar cada rutina.
// Reglas del agente Yeson (cantidades y selección son criterio suyo).
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;

  var DOBLE_LADO = '2 veces de 25 s por lado';
  var DOBLE = '2 veces de 25 s';
  // id: [nombre, cuánto, técnica, excluye, respaldo]
  var EJERCICIOS = {
    E01: ['Frente del muslo de pie', DOBLE_LADO, 'Con apoyo, lleva el talón hacia el glúteo y junta las rodillas', 'hom mun cad rod tob sil pie equ', 'E04'],
    E02: ['Atrás del muslo, sentada en silla', DOBLE_LADO, 'Talón en el suelo, inclínate poco desde la cadera con la espalda recta', 'lum cad rod sil', ''],
    E03: ['Pantorrilla en la pared', DOBLE_LADO, 'Pierna de atrás recta y talón en el suelo', 'tob sil pie equ', ''],
    E04: ['Frente de la cadera, arrodillada', DOBLE_LADO, 'Rodilla acolchada, aprieta el glúteo sin arquear la espalda', 'lum cad rod tob sil sue equ', ''],
    E05: ['Glúteo boca arriba, piernas en 4', DOBLE_LADO, 'Cruza un tobillo sobre la otra rodilla y acerca suave', 'hom mun cad rod sil sue', 'E06'],
    E06: ['Glúteo sentada, piernas en 4', DOBLE_LADO, 'Tobillo sobre la rodilla e inclina poco el tronco', 'lum cad rod tob sil', ''],
    E07: ['Cara interna del muslo, sentada en el suelo', DOBLE, 'Junta las plantas y deja caer las rodillas sin empujar', 'lum cad rod tob sil sue', ''],
    E08: ['Costados de la espalda con apoyo', DOBLE, 'Sujeta un apoyo firme y lleva la cadera atrás', 'hom cod mun lum sil pie equ', 'E09'],
    E09: ['Espalda alta, brazos al frente', DOBLE, 'Entrelaza las manos y separa suave los omóplatos', 'cue hom cod mun', ''],
    E10: ['Pecho en pared o marco', DOBLE_LADO, 'Apoya el antebrazo y gira el cuerpo poco a poco', 'hom cod mun sil pie', ''],
    E11: ['Atrás del hombro, brazo cruzado', DOBLE_LADO, 'Acerca el brazo al pecho sin subir el hombro', 'hom cod', ''],
    E12: ['Tríceps tras la cabeza', DOBLE_LADO, 'Dobla el codo y ayuda suave sin empujar el cuello', 'cue hom cod mun', 'E11'],
    E13: ['Bíceps en la pared', DOBLE_LADO, 'Brazo extendido sin trabar el codo, gira el cuerpo suave', 'hom cod mun sil pie', ''],
    E14: ['Antebrazo', 'Por brazo: 25 s palma arriba y 25 s palma abajo', 'Lleva la mano con suavidad usando la otra', 'cod mun', ''],
    E15: ['Abdomen en esfinge', DOBLE, 'Boca abajo sobre los antebrazos, sube solo hasta donde estés cómoda', 'cue hom cod lum sil sue', 'E16'],
    E16: ['Costado del tronco, sentada', DOBLE_LADO, 'Inclínate poco a un lado sin girar', 'cue hom lum', '']
  };

  var MIS_SESIONES = {
    Pierna: ['E01', 'E02', 'E07', 'E03', 'E15'], Espalda: ['E08', 'E09', 'E13', 'E14'], 'Glúteo': ['E05', 'E02', 'E04', 'E15'],
    Hombro: ['E10', 'E11', 'E12', 'E09'], Pecho: ['E10', 'E11', 'E12', 'E01', 'E03']
  };

  // Rutinas nuevas: patrones de ejercicio -> estiramientos candidatos, en orden.
  var ZONAS = [
    ['pierna', 'RD UP FR PA AD', 'E01 E02 E03 E07'], ['glúteo', 'CD AB', 'E05 E04 E02'], ['espalda', 'TH TV', 'E08 E09'],
    ['pecho', 'EH', 'E10 E11'], ['hombro', 'EV HL HP', 'E11 E10 E09'], ['bíceps', 'BI', 'E13'], ['tríceps', 'TR', 'E12'],
    ['antebrazo', 'AN', 'E14'], ['abdomen', 'ZA ZL', 'E15 E16']
  ];

  var POCOS = 'No tenemos suficientes estiramientos para tus indicaciones. Termina suave y consulta a un profesional.';
  var AVISO = 'Estira suave, sin rebotes ni dolor (esfuerzo 2 a 3 de 10). Ayuda a trabajar la flexibilidad; no garantiza menos dolor muscular ni prevenir lesiones.';

  function porZonas(lista, conCardio) {
    var series = new Map();
    lista.forEach(function (x) {
      var e = x.catalogoId ? R.porId(x.catalogoId) : null;
      if (!e) return;
      var i = ZONAS.findIndex(function (z) { return z[1].split(' ').indexOf(e.patron) !== -1; });
      if (i !== -1) series.set(i, (series.get(i) || 0) + x.series);
    });
    var zonas = Array.from(series.keys()).sort(function (a, b) { return series.get(b) - series.get(a); })
      .map(function (i) { return ZONAS[i]; });
    var abdomen = zonas.some(function (z) { return z[0] === 'abdomen'; });
    var resto = zonas.filter(function (z) { return z[0] !== 'abdomen'; }).map(function (z) { return z[2].split(' '); });
    var maximo = abdomen ? 4 : 5;
    var ids = [];
    for (var vuelta = 0; vuelta < 4; vuelta++) {
      resto.forEach(function (candidatos) {
        var id = candidatos[vuelta];
        if (id && ids.length < maximo && ids.indexOf(id) === -1) ids.push(id);
      });
    }
    if (conCardio) {
      var faltan = ['E01', 'E03'].filter(function (id) { return ids.indexOf(id) === -1; });
      var quedan = ids.filter(function (id) { return id !== 'E01' && id !== 'E03'; }).slice(0, maximo - 2);
      ids = quedan.concat(ids.filter(function (id) { return id === 'E01' || id === 'E03'; }), faltan);
    }
    if (abdomen) ids.push('E15');
    return ids;
  }

  // Los estiramientos de un día: {ejercicios: [...], aviso}
  function delDia(estado, dia, perfil) {
    var lista = estado.rutina.filter(function (x) { return x.dia === dia; });
    if (!lista.length) return { ejercicios: [], aviso: null };
    var planDia = estado.plan ? estado.plan.dias.find(function (d) { return d.dia === dia; }) : null;
    var fijos = estado.plan && estado.plan.propia && planDia ? MIS_SESIONES[planDia.titulo.split(' ')[0]] : null;
    var ids = fijos || porZonas(lista, !!(planDia && planDia.cardio));
    var codigos = perfil ? (perfil.limitaciones || []).slice() : [];
    if (codigos.indexOf('sil') !== -1) codigos.push('pie', 'sue');
    if (codigos.indexOf('vis') !== -1) codigos.push('equ');
    if (perfil && perfil.cuestaSuelo) codigos.push('sue');
    function sirve(id) { return !EJERCICIOS[id][3].split(' ').some(function (c) { return codigos.indexOf(c) !== -1; }); }
    var usados = [];
    ids.forEach(function (id) {
      // Se prueba el original y, si no sirve, su cadena de respaldos.
      var opcion = id;
      while (opcion && !(sirve(opcion) && usados.indexOf(opcion) === -1)) opcion = EJERCICIOS[opcion][4];
      if (opcion) usados.push(opcion);
    });
    return {
      ejercicios: usados.map(function (id) {
        var e = EJERCICIOS[id];
        return { id: id, nombre: e[0], dosis: e[1], tecnica: e[2] };
      }),
      aviso: usados.length < 2 ? POCOS : null
    };
  }

  var api = { EJERCICIOS: EJERCICIOS, AVISO: AVISO, delDia: delDia };
  if (enNode) module.exports = api;
  else raiz.Estiramientos = api;
})(this);
