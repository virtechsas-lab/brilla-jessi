// ejercicios-extra.js — Ejercicios de rutinas escritas a mano (no los usa el
// sugeridor) y por cuáles se pueden cambiar. Técnica y exclusiones: agente Yeson.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;

  // Ejercicios que no estaban en el catálogo:
  // id, nombre, patrón, equipo, excluye, unidad, técnica
  R.agregarExtras([
    ['PV1', 'Prensa vertical, pies al centro', 'RD', 'MQ', 'lum cad rod tob sil sue', 'r', 'Zona baja apoyada, sin trabar rodillas, usar seguros'],
    ['PV2', 'Prensa vertical, pies abiertos', 'RD', 'MQ', 'lum cad rod tob sil sue', 'r', 'Rodillas siguen la punta de los pies'],
    ['HK1', 'Hack squat', 'RD', 'MQ', 'cue hom lum cad rod tob sil pie equ', 'r', 'Espalda apoyada, bajar en 3 segundos'],
    ['AD1', 'Aductor en máquina', 'AD', 'MQ', 'cad rod sil', 'r', 'Cerrar y volver con control'],
    ['PA3', 'Elevación de talones en máquina', 'PA', 'MQ', 'lum tob sil pie equ', 'r', 'Recorrido completo, sin rebote'],
    ['ZA5', 'Crunch en polea alta', 'ZA', 'PO', 'cue hom cod mun lum cad rod sue sil', 'r', 'Enrollar el tronco sin tirar con los brazos'],
    ['ZA6', 'Elevación de piernas en banco', 'ZA', 'BA', 'cue hom mun lum cad sil', 'r', 'Bajar lento sin arquear la espalda'],
    ['TV3', 'Jalón agarre cerrado en V', 'TV', 'PO', 'cue hom cod mun sil', 'r', 'Codos hacia las costillas'],
    ['TV4', 'Pull over en polea', 'TV', 'PO', 'cue hom cod mun lum sil pie', 'r', 'Codos casi fijos, sin balanceo'],
    ['TH5', 'Remo sentado en máquina', 'TH', 'MQ', 'hom cod mun lum sil', 'r', 'Codos atrás sin mecer el tronco'],
    ['BI3', 'Curl de bíceps inclinado', 'BI', 'MC BA', 'hom cod mun sil', 'r', 'Codos quietos'],
    ['BI4', 'Curl en polea baja', 'BI', 'PO', 'cod mun sil pie', 'r', 'Subir sin impulso'],
    ['AN1', 'Curl de muñeca con barra', 'AN', 'BR BA', 'cod mun sil', 'r', 'Antebrazos apoyados, mover solo la muñeca'],
    ['AN2', 'Curl de muñeca inverso', 'AN', 'BR BA', 'cod mun sil', 'r', 'Palmas abajo, peso liviano'],
    ['GL4', 'Hip thrust en máquina o con discos', 'CD', 'MQ', 'cue hom lum cad sue sil', 'r', 'Barbilla recogida, pausa de 2 segundos sin arquear'],
    ['GL5', 'Prensa 45°, pies altos y separados', 'CD', 'MQ', 'lum cad rod tob sil', 'r', 'Cadera siempre apoyada'],
    ['GL6', 'Patada trasera en máquina', 'CD', 'MQ', 'hom cod lum cad rod tob sil pie equ', 'r', 'Extender la cadera sin arquear'],
    ['FR4', 'Curl femoral tumbado', 'FR', 'MQ', 'lum cad rod sil', 'r', 'Cadera pegada al banco'],
    ['HK2', 'Hack squat de frente', 'CD', 'MQ', 'cue hom lum cad rod tob sil pie equ', 'r', 'Tronco firme, recorrido sin molestia'],
    ['AB4', 'Abductor de cadera de pie', 'AB', 'MQ', 'cad tob sil pie equ', 'r', 'Pelvis quieta, sin inclinar el tronco'],
    ['EV4', 'Press de hombro sentado con discos', 'EV', 'MQ', 'cue hom cod mun lum sil', 'r', 'Costillas abajo'],
    ['HL1', 'Elevación lateral en polea', 'HL', 'PO', 'cue hom cod mun sil pie', 'r', 'Subir hasta el hombro, sin encogerlo'],
    ['TR3', 'Jalón de tríceps en polea alta', 'TR', 'PO', 'hom cod mun sil pie', 'r', 'Codos pegados'],
    ['TR4', 'Press francés en banco inclinado', 'TR', 'BR BA', 'cue hom cod mun sil', 'r', 'Mover solo los codos'],
    ['EH5', 'Press inclinado con discos', 'EH', 'MQ', 'hom cod mun sil', 'r', 'Espalda apoyada, hombros abajo'],
    ['EH6', 'Press en banco inclinado', 'EH', 'BR BA', 'hom cod mun sil', 'r', 'Bajar con control, usar seguros o ayuda'],
    ['EH7', 'Pec deck', 'EH', 'MQ', 'hom cod mun sil', 'r', 'No llevar los brazos más atrás de lo cómodo'],
    ['HL2', 'Remo al mentón en polea', 'HL', 'PO', 'cue hom cod mun lum sil pie', 'r', 'Codos máximo a la altura del hombro']
  ].map(function (f) {
    return {
      id: f[0], nombre: f[1], patron: f[2], equipo: f[3].split(' '), nivel: 2,
      excluye: f[4].split(' '), unidad: f[5], porLado: false, tecnica: f[6]
    };
  }));

  // Cambios del mismo músculo, sin peso muerto. Una lista vacía = no hay uno bueno.
  var SUSTITUTOS = {
    PV1: 'PV2 SQ3 HK1', PV2: 'PV1 SQ3', HK1: 'PV1 SQ3', KE1: 'SQ3', AD1: '', PA3: 'PA1 PA2', ZA3: 'ZA1 ZA2',
    ZA5: 'ZA6 ZA1', ZA6: 'ZA5 ZA1', TV1: 'TV3 TV2', TV3: 'TV1 TV2', TV4: 'TV1 TV2', TH5: 'TH1 TH3', BI3: 'BI1 BI4',
    BI4: 'BI3 BI2', AN1: '', AN2: '', GL4: 'CD2 GL5', GL5: 'GL4 SQ3', GL6: 'AB4 CD1', FR4: 'FR1 FR3', FR1: 'FR4 FR3',
    HK2: 'GL5 SQ3', AB4: 'AB1 AB2', EV4: 'EV2 EV1', EV2: 'EV4 EV1', HL1: '', TR3: 'TR2 TR4', TR4: 'TR3 TR2',
    EH5: 'EH6 EH4', EH6: 'EH5 EH4', EH7: 'EH1', HL2: 'HL1'
  };

  // null si el ejercicio no es de los propios.
  function sustitutos(id) {
    return Object.prototype.hasOwnProperty.call(SUSTITUTOS, id) ? SUSTITUTOS[id].split(' ').filter(Boolean) : null;
  }

  var api = { sustitutos: sustitutos };
  if (enNode) module.exports = api;
  else raiz.Extras = api;
})(this);
