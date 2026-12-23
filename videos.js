// videos.js — Un video de YouTube por ejercicio. Los buscó el agente Yeson.
// Se comprobó que cada enlace existe; NADIE ha visto todavía el contenido.
// Para cambiar uno: reemplaza el código de 11 letras (lo que va después de "v=").
(function (raiz) {
  'use strict';

  var CODIGOS = {
    SQ3: 'hl-EJUQ2yuc', SQ2: '7l8LyvpXpLs', SQ1: '5fcd0pPWLEQ', KE1: 'rf5Nxw0vaOc',
    CD3: '9j_L1KgpK8Y', CD2: 'DWD6HHrjkfY', CD1: 'v_9dS-l3GWU', CD4: 'Xhs5Gd5GTBA',
    FR1: 'btw83p9ffTU', FR3: 'r1d15V1DnwY', FR2: 'a8myR_qk94I', UP1: '3Z12H2yWscE',
    AB1: '-shiGYORAyQ', AB2: '59dYC94WZao', AB3: 'RxUaWWcZ18c', PA1: 'xDrezw4UkoE',
    PA2: 'IcdCg5ITwJo', EH1: 'iBAUNsrwWdI', EH3: 'tMWD5mGs8tE',
    EH2: 'YKyMIfh153w', EV2: 'quCgndXL8i8', EV1: 'SYA1r1J49R8', EV3: 'I0bj7b1niNs',
    TH1: 'DGapn0fjq_g', TH3: '2-MNPKxwfcE', TH2: 'ZUYem2mnVMU', TH4: '7QE-BUxNmfg',
    TV1: 'eSlKErmf5WU', TV2: 'cX1AoSUeIwg', HP1: 'LoBBo1dtY6I', BI1: '4WHmyIbyT0c',
    BI2: '2PbsGMc9iKc', TR2: 'VGKGSCleN5k', ZA1: 'XkTtXA3-IqU', ZA2: 'crBjNBJd_hE',
    ZA3: 'QU45oICbzPM', ZL2: 'uFGC71vklC8', ZL1: 'T5XO-I_BVYM', BL1: 'sLhdz-cGz3U',
    CA2: 'xmbDumiVYQo', CA1: 'm-JEQ9tzaso', CA3: 'RrphLKih470',
    PV1: '185GJymQ378', HK1: 'hglQExHCM9Q', AD1: 'gm8oEdCQg4o', PA3: 'wLs8vDWin88', ZA5: 'LsuqpN04CJ0',
    ZA6: 'bm3htOT4HY0', TV3: '6PfI66KWEH4', TV4: 'wi9cpIbasgE', TH5: 'roFws-EW4Xo', BI3: 'P1L6CD-tSnE',
    BI4: 'ZzjMo9mzrHg', AN1: 's5lhlt5FeP4', AN2: '-IT2RyH7QdM', GL5: '1iAwgAX072M',
    GL6: 'qZSjBF4VWxg', FR4: 'sRMO3SbTqjk', HK2: 'P1QoJd94UmQ', AB4: 'm_zMmqB6Rp0', EV4: 'Ovl1ryf457s',
    HL1: '_m3AH8r7FzI', TR3: '8RLk6v8t7Y0', TR4: 'vBcwbSlu8hE', EH5: 'rSJH048CjVs', EH6: 'RkveusFgV30',
    EH7: 'zzBmactxyN8', HL2: 'SyX9QF76-c8',
    GL4: 'gdUC0EFGWfQ', PV2: 'SM01C5dg_rY', EH4: 'jWnGhz1f5D4', ZA4: 'XH24b_IKT64', CA4: 'lmCHfTPVfH0',
    // Calentamiento
    W01: 'h7OQg-rKQU8', W02: 'm-JEQ9tzaso', W03: 'WNthYRB9QX4', W04: 'vK5p7UP9E2M', W05: 'HrsqHjjNGV4', W06: 'n98Bs5yrkGw', W07: '_KYR1fB7NqQ', W08: 'HVFZKuo7W1E', W09: '5fcd0pPWLEQ', W10: 'v_9dS-l3GWU', W11: 'HgUZkJs1qeM', W12: 'EIJoNxtY1gg', W13: 'xDrezw4UkoE', W14: 'XkTtXA3-IqU', W15: '7QE-BUxNmfg', W16: 'LoBBo1dtY6I', W17: 'kLu2mBnhP2w', W18: 'vBTl2e-hSd4', W19: 'YKyMIfh153w', W20: 'TU_X1Q5mRwM', W21: 'fnNBLhZPtBs',
    // Estiramientos
    E01: 'w2n_Hf-q76w', E02: 'XloPsNNKags', E03: '1-uPT7huss0', E04: 'xOPxtKzFzzk', E05: 'HfWa2Gf-T7c', E06: 'FcHu8mjKVV4', E07: 'NatR1CMhbRU', E08: '8VCcMDQytdk', E09: 'TgY8Rrtd8JY', E10: 'D1W8Zkk68WE', E11: 'jKzHLtTBaE8', E12: 'oMwZKNy4vA8', E13: 'Z8Am_g1AWKk', E14: 'XM95p4DoQUs', E15: 'quCM4IZ1k4E', E16: 'aUPZZTs9uFY'
  };
  var EN_INGLES = ['EH3', 'HP1', 'ZL2', 'CA2', 'HK1', 'W16', 'W17', 'E06', 'E11', 'E13'];

  // Si no hay video elegido, abre la búsqueda de YouTube para ese ejercicio.
  function video(catalogoId, nombre) {
    var codigo = CODIGOS[catalogoId];
    if (codigo) {
      return {
        url: 'https://www.youtube.com/watch?v=' + codigo,
        titulo: 'Ver video' + (EN_INGLES.indexOf(catalogoId) !== -1 ? ' (en inglés)' : ''),
        propio: true
      };
    }
    return {
      url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(nombre + ' técnica correcta'),
      titulo: 'Buscar video en YouTube', propio: false
    };
  }

  var api = { CODIGOS: CODIGOS, video: video };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Videos = api;
})(this);
