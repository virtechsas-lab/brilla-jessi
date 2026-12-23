// dibujos.js — Ilustraciones propias de los platos y del mercado, dibujadas con
// figuras (SVG). Son imágenes de referencia: no pesan, no cuestan y se ven sin internet.
(function (raiz) {
  'use strict';

  var U = raiz.UI;

  function p(etiqueta, atributos) { return U.svg(etiqueta, atributos); }
  function circulo(x, y, r, color, extra) { return p('circle', Object.assign({ cx: x, cy: y, r: r, fill: color }, extra || {})); }
  function ovalo(x, y, rx, ry, color, giro) {
    return p('ellipse', { cx: x, cy: y, rx: rx, ry: ry, fill: color, transform: 'rotate(' + (giro || 0) + ' ' + x + ' ' + y + ')' });
  }
  function caja(x, y, w, h, r, color, extra) { return p('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: r, fill: color }, extra || {})); }
  function forma(d, color, extra) { return p('path', Object.assign({ d: d, fill: color }, extra || {})); }
  function linea(d, color, grueso) { return p('path', { d: d, fill: 'none', stroke: color, 'stroke-width': grueso, 'stroke-linecap': 'round' }); }
  // Puntitos repartidos siempre igual (sin azar) para arroz, granos y semillas.
  function regar(n, rx, ry, pintar) {
    var lista = [];
    for (var i = 0; i < n; i++) {
      var r = Math.sqrt((i + 0.5) / n), a = i * 2.39996;
      lista.push(pintar(Math.cos(a) * r * rx, Math.sin(a) * r * ry, i));
    }
    return lista;
  }

  // Cada alimento se dibuja centrado en (0, 0), dentro de unos 50 x 50.
  var PIEZAS = {
    huevo: function () {
      return [forma('M-20 -2C-22 -16 -6 -20 4 -17C18 -20 24 -6 19 4C22 16 6 21 -4 17C-17 20 -24 10 -20 -2Z', '#fffdf6', { stroke: '#e6ddc8', 'stroke-width': 1.5 }),
        circulo(1, 0, 8.5, '#ffb41f'), circulo(-1.5, -2.5, 2.6, '#ffd978')];
    },
    huevoCocido: function () { return [ovalo(0, 0, 15, 19, '#fffdf6', 20), circulo(1, 2, 8, '#ffb41f')]; },
    huevos: function () {
      return [-14, 0, 14, -7, 7].map(function (x, i) { return ovalo(x, i < 3 ? 6 : -9, 9, 12, i % 2 ? '#e9c39b' : '#f3d4b0', i * 9 - 18); });
    },
    pericos: function () {
      return [ovalo(-8, 2, 15, 11, '#ffd23e', -15), ovalo(9, -3, 14, 10, '#ffc92b', 20), ovalo(4, 9, 14, 9, '#ffdd62'), ovalo(-3, -8, 11, 8, '#ffd23e'),
        regar(9, 17, 12, function (x, y, i) { return caja(x - 2, y - 2, 4.5, 4.5, 1, i % 3 ? '#e4523b' : '#6fa83a'); })];
    },
    arepa: function () {
      return [circulo(0, 0, 21, '#f1d28b', { stroke: '#d9ac58', 'stroke-width': 2 }),
        ovalo(-8, -6, 5, 3.5, '#cf9a45', 30), ovalo(7, 5, 7, 4, '#cf9a45', -20), ovalo(8, -9, 3.5, 2.5, '#d9ac58')];
    },
    arroz: function () {
      return [forma('M-24 12C-24 -8 -12 -17 0 -17S24 -8 24 12C14 18 -14 18 -24 12Z', '#f7f3e6', { stroke: '#e3dcc4', 'stroke-width': 1.2 }),
        regar(34, 19, 12, function (x, y, i) { return ovalo(x, y, 2.6, 1.2, i % 4 ? '#fffefa' : '#ded6bb', i * 47); })];
    },
    frijoles: function () {
      return [ovalo(0, 2, 23, 15, '#6b2b1f'), regar(22, 18, 11, function (x, y, i) { return ovalo(x, y + 1, 4.6, 3, i % 3 ? '#8b3a28' : '#4f1d15', i * 53); })];
    },
    lentejas: function () {
      return [ovalo(0, 2, 23, 15, '#8a6a2c'), regar(34, 19, 11, function (x, y, i) { return circulo(x, y + 1, 2.6, i % 3 ? '#b08a3e' : '#6f5421'); })];
    },
    pollo: function () {
      return [forma('M-23 4C-22 -12 -2 -19 12 -13C26 -7 24 9 11 14C-3 20 -22 17 -23 4Z', '#e6a65a', { stroke: '#c07d35', 'stroke-width': 1.5 }),
        linea('M-12 -7L-4 10', '#9c5a24', 3), linea('M0 -10L8 9', '#9c5a24', 3), linea('M11 -8L17 3', '#9c5a24', 3)];
    },
    pechuga: function () { return [PIEZAS.crudo('#f3b3a8', '#d98577')]; },
    crudo: function (c, borde) {
      return forma('M-23 4C-22 -13 -2 -20 12 -14C26 -8 24 10 11 15C-3 21 -22 17 -23 4Z', c, { stroke: borde, 'stroke-width': 2 });
    },
    carne: function () {
      return [PIEZAS.crudo('#8d4327', '#5e2716'), linea('M-13 -5C-6 1 -8 5 -2 10', '#c07a55', 2.5), linea('M3 -9C10 -4 8 2 15 4', '#c07a55', 2.5)];
    },
    carneCruda: function () {
      return [PIEZAS.crudo('#c8453c', '#8f2620'), linea('M-14 -4C-6 2 -8 6 0 10', '#f0b6ac', 3), linea('M4 -9C10 -4 8 1 15 4', '#f0b6ac', 3)];
    },
    molida: function () {
      return [ovalo(0, 3, 22, 13, '#7d3a22'), regar(30, 19, 11, function (x, y, i) { return circulo(x, y + 2, 3.4, i % 3 ? '#99492b' : '#5f2814'); }),
        regar(6, 15, 9, function (x, y, i) { return caja(x, y, 3.5, 3.5, 1, i % 2 ? '#e4523b' : '#f2e3c4'); })];
    },
    maduro: function () {
      return [[-13, -6, -25], [4, -2, -10], [-6, 9, -20], [14, 8, 15]].map(function (v) {
        return [ovalo(v[0], v[1], 12, 7.5, '#b66a16', v[2]), ovalo(v[0], v[1], 9, 5, '#f3a92c', v[2])];
      });
    },
    platano: function () {
      return [forma('M-22 -8C-12 14 12 18 23 4C14 6 -6 4 -14 -14Z', '#f0b52e', { stroke: '#8a5a14', 'stroke-width': 1.5 }),
        linea('M-9 2C0 8 9 8 15 6', '#6d4a12', 2)];
    },
    banano: function () {
      return [forma('M-22 -10C-12 14 12 19 23 3C14 6 -6 3 -15 -15Z', '#ffd93b', { stroke: '#d3a613', 'stroke-width': 1.5 }),
        linea('M-17 -14L-22 -17', '#7a5a10', 4), linea('M-9 -3C-1 6 9 8 16 6', '#e8bd1e', 2)];
    },
    rodajasBanano: function () {
      return [[-13, -4], [3, -9], [14, 2], [-4, 7]].map(function (v) {
        return [circulo(v[0], v[1], 7.5, '#fbeaa6', { stroke: '#e2c35c', 'stroke-width': 1.2 }), circulo(v[0], v[1], 1.8, '#d8b650')];
      });
    },
    tomate: function () {
      return [[-9, -2], [10, 5]].map(function (v) {
        return [circulo(v[0], v[1], 12, '#e4463a'), circulo(v[0], v[1], 8.5, '#ff7d68'),
          [0, 120, 240].map(function (g) { return ovalo(v[0] + Math.cos(g * Math.PI / 180) * 4.2, v[1] + Math.sin(g * Math.PI / 180) * 4.2, 2.6, 1.8, '#ffe0a8', g); })];
      });
    },
    cebolla: function () {
      return [circulo(0, 4, 17, '#c77fb5'), forma('M-6 -11C-2 -18 2 -18 6 -11Z', '#a45f93'), linea('M-9 -5C-14 4 -10 13 -4 18', '#e9bfdf', 2),
        linea('M6 -8C13 2 12 12 5 19', '#e9bfdf', 2)];
    },
    cebollaLarga: function () {
      return [-9, 0, 9].map(function (x) {
        return [linea('M' + x + ' -20L' + (x * 0.5) + ' 6', '#4f9a3b', 5), linea('M' + (x * 0.5) + ' 6L' + (x * 0.3) + ' 19', '#eef3dc', 6)];
      });
    },
    aguacate: function () {
      return [forma('M0 -22C10 -22 12 -10 17 -1C25 14 14 22 0 22S-25 14 -17 -1C-12 -10 -10 -22 0 -22Z', '#4c7a2a'),
        forma('M0 -18C7 -18 9 -8 13 0C19 12 11 18 0 18S-19 12 -13 0C-9 -8 -7 -18 0 -18Z', '#c9e072'), circulo(0, 5, 8.5, '#8b5a2b'), circulo(-2.5, 2.5, 2.5, '#a9733c')];
    },
    pasta: function () {
      return [ovalo(0, 3, 23, 15, '#f2c45a'),
        [-8, -2, 4, 10].map(function (y, i) { return linea('M-19 ' + y + 'C-8 ' + (y - 9) + ' 2 ' + (y + 9) + ' 19 ' + (y - (i % 2) * 4), i % 2 ? '#ffdc82' : '#e3a93a', 3.2); })];
    },
    pastaSeca: function () { return [-12, -6, 0, 6, 12].map(function (x, i) { return linea('M' + x + ' -20L' + (x + 3) + ' 20', i % 2 ? '#f0c04e' : '#e0a830', 4); }).concat(caja(-17, -4, 36, 9, 3, '#d9534f')); },
    atun: function () {
      return [ovalo(0, 2, 20, 12, '#d99f87'), regar(14, 15, 8, function (x, y, i) { return ovalo(x, y + 2, 6, 3, i % 2 ? '#e9b9a3' : '#c9876d', i * 61); })];
    },
    lata: function () {
      return [ovalo(0, 11, 19, 7, '#8d99a6'), caja(-19, -8, 38, 19, 0, '#2f78c4'), ovalo(0, -8, 19, 7, '#cfd6de'), ovalo(0, -8, 13, 4.5, '#aab4be'),
        forma('M-9 4C-4 -2 5 -2 9 4C5 10 -4 10 -9 4M9 4L15 -1V9Z', '#fff')];
    },
    verduras: function () {
      return regar(22, 19, 13, function (x, y, i) { return i % 2 ? circulo(x, y, 4, '#6db33f') : caja(x - 3.5, y - 3.5, 7, 7, 1.5, '#f28a2e'); });
    },
    papa: function () {
      return [ovalo(-5, 2, 18, 14, '#e7c47c', -20), ovalo(10, -4, 13, 11, '#f1d796', 15), circulo(-10, -1, 1.6, '#a97f3d'), circulo(-1, 8, 1.6, '#a97f3d'), circulo(13, -7, 1.4, '#a97f3d')];
    },
    queso: function () {
      return [forma('M-21 -3L8 -15L21 -6L-8 8Z', '#fffbe8'), forma('M-21 -3L-8 8V18L-21 7Z', '#e8dfba'), forma('M-8 8L21 -6V5L-8 18Z', '#f6eecb'),
        circulo(0, -5, 2, '#e8dfba'), circulo(9, 5, 1.8, '#e8dfba')];
    },
    pan: function () {
      return [forma('M-18 -8C-24 -20 -6 -22 0 -19C6 -22 24 -20 18 -8V17Q18 20 15 20H-15Q-18 20 -18 17Z', '#f6d79a', { stroke: '#bd8438', 'stroke-width': 3 }),
        circulo(-7, 0, 1.8, '#e0b768'), circulo(6, 8, 1.8, '#e0b768'), circulo(7, -6, 1.5, '#e0b768')];
    },
    sanduche: function () {
      return [forma('M-24 14L0 -20L24 14Z', '#f6d79a', { stroke: '#bd8438', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
        linea('M-18 8L18 8', '#e4463a', 4), linea('M-14 3L14 3', '#ffd23e', 4), linea('M-21 13L21 13', '#fffdf6', 3)];
    },
    tortilla: function () {
      return [forma('M-4 -21A22 22 0 1 0 22 5L-1 -2Z', '#f4bd3c', { stroke: '#c98c1c', 'stroke-width': 2 }),
        ovalo(-9, 4, 6, 4.5, '#f9dc8a', 20), ovalo(0, 12, 5, 3.5, '#f9dc8a', -15), ovalo(-11, -8, 4, 3, '#d99a22'), circulo(8, 10, 2.4, '#e4523b')];
    },
    avena: function () {
      return regar(24, 17, 11, function (x, y, i) { return ovalo(x, y, 4.4, 2.8, i % 2 ? '#e8cf9c' : '#d6b676', i * 71); });
    },
    mani: function () {
      return [[-11, -6, 30], [8, -8, -35], [-5, 8, -10], [12, 7, 45]].map(function (v) {
        return [ovalo(v[0], v[1], 9, 6, '#d9a362', v[2]), ovalo(v[0], v[1], 5.5, 3, '#eabf84', v[2])];
      });
    },
    mango: function () {
      return [forma('M-4 -17C14 -21 24 -3 17 9C9 22 -17 21 -20 4C-22 -8 -14 -15 -4 -17Z', '#ffa12e'),
        forma('M-4 -17C-14 -15 -22 -8 -20 4C-14 -4 -6 -10 5 -12Z', '#e8503a'), linea('M-4 -17L-1 -23', '#6c4a15', 3), ovalo(8, -19, 8, 3.5, '#4f9a3b', -20)];
    },
    pescado: function () {
      return [forma('M-23 0C-14 -15 6 -15 14 -4L23 -12V12L14 4C6 15 -14 15 -23 0Z', '#9fc4d8', { stroke: '#5d8ba5', 'stroke-width': 1.5 }),
        circulo(-14, -3, 2.4, '#20394a'), linea('M-6 -8C-2 -3 -2 3 -6 8', '#5d8ba5', 2), linea('M2 -7C5 -2 5 2 2 7', '#cfe5f0', 2)];
    },
    pescadoCocido: function () {
      return [forma('M-23 3C-20 -12 4 -17 22 -6C24 6 6 15 -10 14C-18 13 -22 9 -23 3Z', '#f4dfb8', { stroke: '#cf9f55', 'stroke-width': 2 }),
        linea('M-13 -6C-8 0 -9 5 -5 10', '#d9ac62', 2), linea('M0 -9C5 -3 4 3 8 8', '#d9ac62', 2), circulo(12, -3, 2, '#6fa83a'), circulo(-1, 3, 1.7, '#6fa83a')];
    },
    mojarra: function () {
      return [forma('M-20 1C-14 -19 8 -19 15 -3L23 -12V13L15 5C8 20 -14 19 -20 1Z', '#e8806a', { stroke: '#a9452f', 'stroke-width': 1.5 }),
        forma('M-10 -12C-3 -20 6 -18 9 -11Z', '#c4563f'), circulo(-12, -2, 2.8, '#fff'), circulo(-12, -2, 1.4, '#3a1a12'),
        linea('M-4 -9C0 -3 0 4 -4 10', '#a9452f', 1.8), linea('M3 -8L8 8', '#f4ab98', 2), linea('M8 -6L12 4', '#f4ab98', 2)];
    },
    trucha: function () {
      return [forma('M-24 0C-17 -11 6 -11 16 -3L24 -10V10L16 3C6 11 -17 11 -24 0Z', '#8fa9a0', { stroke: '#55706a', 'stroke-width': 1.5 }),
        linea('M-14 1C-4 3 6 3 14 0', '#e79aa0', 3.5), circulo(-17, -2, 1.8, '#20332e'),
        [[-8, -5], [-1, -6], [6, -4], [-4, -3], [10, -2]].map(function (v) { return circulo(v[0], v[1], 1.2, '#3e544e'); })];
    },
    camaron: function () {
      return [forma('M15 -13C2 -24 -20 -14 -18 3C-16 17 2 20 12 12L7 5C0 11 -8 8 -8 0C-8 -8 2 -11 9 -5Z', '#ff9a7a', { stroke: '#d8603f', 'stroke-width': 1.5 }),
        linea('M-10 -13L-4 -6', '#d8603f', 1.8), linea('M-17 -2L-9 0', '#d8603f', 1.8), linea('M-13 11L-6 6', '#d8603f', 1.8),
        forma('M12 12L22 10L19 20L7 5Z', '#ff7a55'), circulo(10, -11, 1.8, '#4a1c10'), linea('M13 -13C19 -19 21 -14 23 -20', '#d8603f', 1.4)];
    },
    quesoCrema: function () {
      return [forma('M-20 -4H20L17 15Q16 18 13 18H-13Q-16 18 -17 15Z', '#f7f9ff', { stroke: '#b9c6e0', 'stroke-width': 1.5 }),
        caja(-19, 2, 38, 9, 0, '#4f86d6'), ovalo(0, -4, 20, 6, '#fffbea'), linea('M-10 -4C-4 -9 4 0 10 -5', '#e9dfb8', 2.5)];
    },
    yogurGriego: function () {
      return [forma('M-18 -8H18L13 19Q12 22 9 22H-9Q-12 22 -13 19Z', '#f4f6fb', { stroke: '#c5cede', 'stroke-width': 1.5 }),
        caja(-16, 1, 32, 11, 0, '#3f7fc2'), ovalo(0, -8, 19, 6, '#fffdf4', 0), forma('M-9 -9C-6 -18 4 -19 3 -13C9 -16 12 -11 8 -8Z', '#fffdf4', { stroke: '#e5ddc4', 'stroke-width': 1 })];
    },
    platanoVerde: function () {
      return [forma('M-22 -8C-12 14 12 18 23 4C14 6 -6 4 -14 -14Z', '#6fa83a', { stroke: '#3f6a1e', 'stroke-width': 1.5 }),
        linea('M-9 2C0 8 9 8 15 6', '#a9d06a', 2)];
    },
    patacon: function () {
      return [[-9, -3, 14], [9, 5, 13]].map(function (v) {
        return [circulo(v[0], v[1], v[2], '#e2a52c', { stroke: '#a8700f', 'stroke-width': 2 }),
          regar(7, v[2] - 4, v[2] - 4, function (x, y, i) { return circulo(v[0] + x, v[1] + y, 2.2, i % 2 ? '#f6cb55' : '#c4861a'); })];
      });
    },
    mandarina: function () {
      return [circulo(0, 3, 17, '#ff8c1a'), circulo(-6, -3, 4.5, '#ffb061'), linea('M0 -13L1 -18', '#6c4a15', 3), ovalo(9, -16, 8, 3.8, '#4f9a3b', -18),
        circulo(6, 8, 1.2, '#d96f05'), circulo(-3, 12, 1.2, '#d96f05')];
    },
    papaya: function () {
      return [forma('M-23 -6C-16 14 16 18 23 -6C10 -12 -10 -12 -23 -6Z', '#f3a021', { stroke: '#5f8a2a', 'stroke-width': 2.5 }),
        forma('M-14 -7C-9 4 9 4 14 -7C5 -10 -5 -10 -14 -7Z', '#ff7a2e'), regar(11, 9, 3.5, function (x, y) { return circulo(x, y - 4, 1.8, '#2f2418'); })];
    },
    melon: function () {
      return [forma('M-23 -7C-16 20 16 20 23 -7Z', '#c9d97a', { stroke: '#8c9c3a', 'stroke-width': 2 }),
        forma('M-18 -7C-12 12 12 12 18 -7Z', '#ffc07a'), [-6, 0, 6].map(function (x) { return ovalo(x, -4, 1.8, 3, '#fbe9b8', x * 4); })];
    },
    pina: function () {
      return [[-10, -4, 10], [0, -7, 12], [10, -4, 10]].map(function (v, i) {
        return forma('M0 -6L' + v[0] + ' ' + (-14 - v[2]) + 'L' + (i - 1) * 3 + ' -8Z', i % 2 ? '#3f8a35' : '#5faa45', { stroke: '#3f8a35', 'stroke-width': 3, 'stroke-linejoin': 'round' });
      }).concat(ovalo(0, 7, 15, 17, '#f5b81f'), linea('M-12 -1L8 20', '#b97d0c', 1.6), linea('M-5 -8L14 10', '#b97d0c', 1.6),
        linea('M12 -1L-8 20', '#b97d0c', 1.6), linea('M5 -8L-14 10', '#b97d0c', 1.6));
    },
    fresas: function () {
      return [[-11, 3], [11, 6], [1, -9]].map(function (v) {
        var x = v[0], y = v[1];
        return [forma('M' + x + ' ' + (y + 13) + 'C' + (x - 13) + ' ' + (y + 3) + ' ' + (x - 11) + ' ' + (y - 10) + ' ' + x + ' ' + (y - 6) +
          'C' + (x + 11) + ' ' + (y - 10) + ' ' + (x + 13) + ' ' + (y + 3) + ' ' + x + ' ' + (y + 13) + 'Z', '#e2344a'),
          ovalo(x - 4, y - 7, 5, 2.2, '#4f9a3b', 25), ovalo(x + 4, y - 7, 5, 2.2, '#4f9a3b', -25),
          circulo(x - 3, y, 1, '#ffe08a'), circulo(x + 4, y + 2, 1, '#ffe08a'), circulo(x, y + 7, 1, '#ffe08a')];
      });
    },
    zanahoria: function () {
      return [forma('M-21 15C-12 2 2 -14 11 -13C16 -12 18 -8 15 -4C7 5 -10 13 -21 15Z', '#f5801f', { stroke: '#c55f0a', 'stroke-width': 1.5 }),
        linea('M-8 4L-3 8', '#c55f0a', 1.8), linea('M2 -5L7 0', '#c55f0a', 1.8), linea('M13 -10L21 -19', '#4f9a3b', 4), linea('M14 -11L14 -22', '#5faa45', 3.5),
        linea('M15 -9L23 -10', '#5faa45', 3.5)];
    },
    habichuela: function () {
      return [-9, 1, 11].map(function (y, i) {
        return [linea('M-20 ' + (y + 4) + 'C-8 ' + (y - 6) + ' 8 ' + (y - 6) + ' 20 ' + y, i % 2 ? '#6fb53f' : '#4f9a3b', 6),
          circulo(-6, y - 2, 1.4, '#b7dd8a'), circulo(7, y - 3, 1.4, '#b7dd8a')];
      });
    },
    ahuyama: function () {
      return [forma('M-22 -3C-20 18 20 18 22 -3C12 -11 -12 -11 -22 -3Z', '#3f7a35'), forma('M-19 -4C-16 13 16 13 19 -4C10 -10 -10 -10 -19 -4Z', '#f7952a'),
        ovalo(0, -4, 11, 4.5, '#ffc46b'), regar(8, 8, 2.8, function (x, y, i) { return ovalo(x, y - 4, 2.2, 1.2, '#fbe9b8', i * 47); })];
    },
    lechuga: function () {
      return [circulo(0, 2, 19, '#5faa45'), [[-9, -6, 9], [9, -5, 9], [0, 8, 11]].map(function (v) { return circulo(v[0], v[1], v[2], '#86c95c'); }),
        circulo(0, -1, 9, '#bfe58f'), linea('M0 16C-1 8 1 2 0 -5', '#eaf7d2', 2.5), linea('M0 8L-7 1', '#eaf7d2', 1.8), linea('M0 5L7 -2', '#eaf7d2', 1.8)];
    },
    pepino: function () {
      return [ovalo(-5, -5, 20, 8.5, '#3f7a35', -28), linea('M-17 3L7 -10', '#6fa84a', 2), circulo(10, 9, 11, '#3f7a35'), circulo(10, 9, 8.5, '#d9efb0'),
        regar(6, 4, 4, function (x, y) { return circulo(10 + x, 9 + y, 1.1, '#9cc06a'); })];
    },
    cilantro: function () {
      return [linea('M0 20L-2 -2', '#4f9a3b', 3), linea('M0 14L-12 0', '#4f9a3b', 2.5), linea('M0 12L12 -2', '#4f9a3b', 2.5),
        [[-14, -4], [-3, -10], [-7, 2], [13, -6], [6, 1], [3, -17], [-13, -14]].map(function (v, i) { return circulo(v[0], v[1], 5.5, i % 2 ? '#6db33f' : '#4f9a3b'); })];
    },
    ajo: function () {
      return [forma('M0 -19C3 -10 19 -6 18 6C17 18 6 19 0 19S-17 18 -18 6C-19 -6 -3 -10 0 -19Z', '#f8f1e4', { stroke: '#c9b89a', 'stroke-width': 1.5 }),
        linea('M0 -10C-8 0 -9 10 -4 18', '#cbb7d4', 1.8), linea('M1 -10C9 0 10 10 5 18', '#cbb7d4', 1.8)];
    },
    limon: function () {
      return [ovalo(-5, -3, 17, 13, '#8cc43a', -20), circulo(-11, -8, 3.5, '#bfe37a'), circulo(9, 8, 12, '#5f9a24'), circulo(9, 8, 9.5, '#e4f3b6'),
        [0, 60, 120].map(function (g) {
          var a = g * Math.PI / 180;
          return linea('M' + (9 - Math.cos(a) * 8) + ' ' + (8 - Math.sin(a) * 8) + 'L' + (9 + Math.cos(a) * 8) + ' ' + (8 + Math.sin(a) * 8), '#a9cf5f', 1.4);
        })];
    },
    // Vasos, tazas y envases
    vaso: function (color) {
      return [forma('M-13 -20H13L10 20Q10 22 8 22H-8Q-10 22 -10 20Z', '#e9f1f7', { stroke: '#b9c9d8', 'stroke-width': 1.5 }),
        forma('M-11.5 -12H11.5L9 19.5H-9Z', color || '#ffffff'), ovalo(0, -12, 11.5, 3, '#fff', 0)];
    },
    leche: function () { return PIEZAS.vaso('#fdfdf9'); },
    batido: function (color) {
      return [linea('M5 -12L13 -26', '#e0527f', 4), PIEZAS.vaso(color || '#f7df93'), circulo(-5, -13, 3, color || '#f7df93')];
    },
    cafe: function () {
      return [linea('M15 -4C26 -4 26 13 13 12', '#d65a8a', 5), forma('M-17 -10H17L14 14Q13 19 8 19H-8Q-13 19 -14 14Z', '#e66a9a'),
        ovalo(0, -10, 17, 5, '#f7c9da'), ovalo(0, -10, 13.5, 3.5, '#b98257'), linea('M-5 -17C-9 -21 -2 -23 -5 -27', '#c9c2d6', 2.5), linea('M5 -17C1 -21 8 -23 5 -27', '#c9c2d6', 2.5)];
    },
    jarraLeche: function () {
      return [forma('M-14 -12L-6 -20H8L14 -12V20Q14 22 12 22H-12Q-14 22 -14 20Z', '#fdfdfb', { stroke: '#b9c9d8', 'stroke-width': 1.5 }),
        caja(-6, -25, 14, 6, 2, '#3d8bd4'), caja(-14, -2, 28, 13, 0, '#6aaee8')];
    },
    yogur: function () {
      return [forma('M-15 -12H15L11 19Q10 22 7 22H-7Q-10 22 -11 19Z', '#f4f6fb', { stroke: '#c5cede', 'stroke-width': 1.5 }),
        caja(-14, -2, 28, 11, 0, '#a77be0'), ovalo(0, -12, 17, 4.5, '#d8cdf0')];
    },
    aceite: function () {
      return [caja(-4, -24, 8, 9, 2, '#3f7a35'), forma('M-6 -16H6L11 -6V19Q11 22 8 22H-8Q-11 22 -11 19V-6Z', '#f2c21b', { stroke: '#bc9208', 'stroke-width': 1.5 }),
        caja(-11, 0, 22, 12, 0, '#fff4c4'), ovalo(0, 6, 3.5, 5, '#6a9a36')];
    },
    bolsa: function (color, dentro) {
      return [forma('M-17 -14L-12 -21H12L17 -14V19Q17 22 14 22H-14Q-17 22 -17 19Z', color), caja(-17, -15, 34, 4, 0, 'rgba(0,0,0,.15)'),
        circulo(0, 5, 11, '#fff'), dentro];
    },
    bolsaArroz: function () { return PIEZAS.bolsa('#4aa6a0', regar(9, 7, 7, function (x, y, i) { return ovalo(x, y + 5, 2.6, 1.2, '#cbbf98', i * 47); })); },
    bolsaFrijol: function () { return PIEZAS.bolsa('#b4533f', regar(7, 7, 7, function (x, y, i) { return ovalo(x, y + 5, 3.4, 2.3, '#6b2b1f', i * 53); })); },
    bolsaLenteja: function () { return PIEZAS.bolsa('#c98f2f', regar(10, 7, 7, function (x, y) { return circulo(x, y + 5, 2.2, '#7d5f22'); })); },
    bolsaAvena: function () { return PIEZAS.bolsa('#7a5fc0', regar(8, 7, 7, function (x, y, i) { return ovalo(x, y + 5, 3.2, 2, '#c9a55f', i * 71); })); }
  };

  // ---------- Platos ----------
  // Cada pieza: [nombre, x, y, tamaño, color]. El lienzo mide 200 x 140.
  var P = 'plato', T = 'tazon';
  var PLATOS = {
    D1: [P, [['patacon', 66, 74, 1.35], ['pericos', 110, 68, 1.1], ['tomate', 112, 102, .6], ['leche', 170, 76, 1.2]]],
    D2: [null, [['batido', 62, 76, 1.65, '#f4b6c2'], ['banano', 122, 92, 1.1], ['fresas', 122, 48, .85], ['avena', 160, 48, .75], ['huevoCocido', 170, 90, .95]]],
    D3: [T, [['avena', 100, 68, 1.9], ['fresas', 80, 62, .85], ['mani', 126, 78, .8]], '#fbf8ef'],
    D4: [T, [['avena', 100, 68, 2.1], ['rodajasBanano', 78, 62, 1], ['mani', 128, 68, .75], ['huevoCocido', 108, 90, .8]]],
    D5: [P, [['papa', 68, 74, 1.35], ['huevo', 108, 62, 1], ['huevo', 106, 94, .9], ['mandarina', 140, 80, .7], ['leche', 172, 76, 1.15]]],
    D6: [T, [['rodajasBanano', 82, 62, 1.1], ['papaya', 118, 66, .85], ['mandarina', 92, 92, .65], ['huevoCocido', 124, 90, .8]], '#fbf8ef'],
    D7: [T, [['huevoCocido', 82, 64, .9], ['huevoCocido', 108, 86, .85], ['papa', 122, 62, .75], ['platanoVerde', 82, 92, .55], ['zanahoria', 128, 90, .55]], '#f1d98a'],
    A1: [P, [['frijoles', 66, 90, 1], ['arroz', 66, 56, .85], ['pollo', 112, 62, 1.1], ['maduro', 122, 98, 1], ['tomate', 148, 76, .75]]],
    A2: [P, [['lentejas', 68, 82, 1.2], ['carne', 112, 58, .95], ['papa', 128, 90, .85], ['maduro', 94, 104, .7], ['tomate', 150, 66, .65]]],
    A3: [P, [['papa', 66, 70, 1.25], ['quesoCrema', 66, 54, .5], ['molida', 108, 86, 1.15], ['maduro', 128, 54, 1]]],
    A4: [P, [['pasta', 92, 74, 2], ['pollo', 88, 64, .8], ['zanahoria', 132, 66, .65], ['tomate', 128, 94, .75]]],
    A5: [P, [['mojarra', 100, 62, 1.6], ['patacon', 64, 96, .85], ['arroz', 106, 102, .65], ['pepino', 146, 90, .65]]],
    A6: [P, [['frijoles', 66, 82, 1.35], ['carne', 112, 58, 1], ['maduro', 118, 96, .95], ['lechuga', 150, 70, .7]]],
    A7: [T, [['pollo', 78, 66, 1.05], ['papa', 120, 66, .95], ['arroz', 90, 92, .55], ['maduro', 124, 90, .6], ['zanahoria', 104, 52, .5]], '#e2893a'],
    M1: [null, [['batido', 78, 74, 1.75, '#efd18d'], ['banano', 134, 96, 1.2], ['mani', 138, 52, 1]]],
    M2: [T, [['pina', 80, 64, .95], ['melon', 120, 66, .95], ['rodajasBanano', 88, 92, .8], ['avena', 122, 92, .6]], '#fbf8ef'],
    M3: [T, [['papaya', 82, 68, 1.2], ['rodajasBanano', 122, 72, .95], ['mani', 104, 96, .7]], '#fbf8ef'],
    M4: [null, [['batido', 78, 74, 1.75, '#f4a6b8'], ['fresas', 136, 90, 1.15], ['avena', 138, 46, .8]]],
    C1: [P, [['patacon', 80, 74, 1.75], ['pollo', 76, 66, .8], ['queso', 108, 82, .6], ['tomate', 140, 78, .8]]],
    C2: [P, [['trucha', 92, 60, 1.6], ['papa', 78, 98, .85], ['lechuga', 128, 92, .85]]],
    C3: [P, [['pescadoCocido', 72, 68, 1.2], ['papa', 114, 60, .9], ['habichuela', 96, 100, .75], ['zanahoria', 126, 98, .6], ['maduro', 146, 70, .75]]],
    C4: [T, [['lentejas', 90, 72, 1.5], ['papa', 120, 62, .75], ['huevo', 82, 88, .6], ['zanahoria', 122, 90, .55]], '#a98030'],
    C5: [P, [['maduro', 88, 74, 1.9], ['molida', 86, 70, .75], ['queso', 114, 78, .75], ['tomate', 144, 70, .65]]],
    C6: [P, [['pollo', 70, 70, 1.25], ['papa', 114, 62, 1.1], ['ahuyama', 122, 96, .95]]],
    C7: [P, [['pasta', 90, 74, 1.9], ['camaron', 80, 62, .8], ['camaron', 108, 80, .75], ['tomate', 136, 90, .7]]]
  };

  function pieza(v) {
    var g = p('g', { transform: 'translate(' + v[1] + ' ' + v[2] + ') scale(' + v[3] + ')' });
    PIEZAS[v[0]](v[4]).flat(Infinity).forEach(function (n) { if (n) g.append(n); });
    return g;
  }

  function lienzo(ancho, alto, nombre, clase) {
    return p('svg', { viewBox: '0 0 ' + ancho + ' ' + alto, class: 'dibujo ' + clase, role: 'img', 'aria-label': 'Imagen de referencia: ' + nombre });
  }

  function plato(codigo, nombre) {
    var d = PLATOS[codigo];
    if (!d) return null;
    var s = lienzo(200, 140, nombre, 'de-plato');
    s.append(caja(0, 0, 200, 140, 0, '#efeeec'), circulo(178, 18, 44, '#e6e4e1', { opacity: .7 }), circulo(14, 132, 38, '#e6e4e1', { opacity: .8 }));
    var piezas = d[1];
    // Con un vaso o una arepa aparte, el plato se corre a la izquierda.
    var aparte = piezas.some(function (v) { return v[1] >= 160; });
    var cx = aparte ? 88 : 100;
    if (d[0] === P) {
      s.append(ovalo(cx, 80, aparte ? 74 : 82, 58, 'rgba(80,30,80,.14)'), ovalo(cx, 74, aparte ? 74 : 82, 58, '#ffffff'), ovalo(cx, 74, aparte ? 62 : 70, 47, '#f3eef7'));
    } else if (d[0] === T) {
      s.append(ovalo(100, 80, 66, 56, 'rgba(80,30,80,.14)'), circulo(100, 72, 60, '#cfccc8'), circulo(100, 72, 52, '#ffffff'), circulo(100, 72, 48, d[2] || '#efe3c6'));
    } else {
      s.append(ovalo(100, 114, 86, 14, 'rgba(80,30,80,.14)'));
    }
    piezas.forEach(function (v) { s.append(pieza(v)); });
    return s;
  }

  function alimento(clave, nombre) {
    var s = lienzo(64, 64, nombre, 'de-alimento');
    s.append(circulo(32, 32, 31, '#efeeec'));
    s.append(pieza([clave, 32, 33, 1]));
    return s;
  }

  raiz.Dibujos = { plato: plato, alimento: alimento, PLATOS: PLATOS, PIEZAS: PIEZAS };
})(this);
