// nutricion.js — Quién puede ver el menú y cómo se ajustan las porciones.
// Reglas del agente Yeson.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var Salud = enNode ? require('./salud.js') : raiz.Salud;
  var Menu = enNode ? require('./menu.js') : raiz.Menu;

  var TEXTOS = {
    falta: 'Completa tu perfil, tu peso y tu estatura para ver el menú.',
    comida: 'Preferimos no mostrarte menús con cantidades. Un profesional en nutrición o psicología puede acompañarte con cuidado.',
    salud: 'No mostramos un plan de alimentación con la información que marcaste. Un médico o nutricionista puede orientarte.',
    suplementos: 'No mostramos dosis de suplementos con lo que marcaste. Consulta con un médico o nutricionista.',
    menu: 'Guía general para adultos sanos, no una dieta formulada por un nutricionista. Cantidades y cifras aproximadas. Si tu salud cambia, estás en embarazo o lactancia, o la comida o el peso te angustian, consulta antes de seguirla.',
    alergias: 'Este menú se preparó sin alergias ni restricciones. Si aparece alguna, no lo sigas sin revisar ingredientes y etiquetas. Ante dificultad para respirar o hinchazón de cara o garganta, llama al 123.',
    opcionales: 'Son opcionales, no reemplazan la comida ni prometen resultados. No los tomes sin consultar si tienes una enfermedad, tomas medicamentos o estás en embarazo o lactancia. Si te sientan mal, suspéndelos y consulta.'
  };

  // nivel: 'completo' (con cifras), 'casero' (sin cifras) o 'nada'.
  function permisos(perfil, estado, hoy) {
    function nada(mensaje, falta) { return { nivel: 'nada', mensaje: mensaje, falta: !!falta, suplementos: false }; }
    var peso = Salud.ultimoPeso(estado);
    if (!perfil || !peso || !perfil.estatura) return nada(TEXTOS.falta, true);
    if (perfil.comida === 'si') return nada(TEXTOS.comida);
    var respuestas = perfil.respuestas || {};
    var anos = Salud.edad(perfil.nacimiento, hoy);
    var marcadas = perfil.limitaciones || [];
    if (R.PREGUNTAS.some(function (p) { return respuestas[p[0]] !== 'no'; }) || perfil.comida !== 'no' ||
        anos === null || anos < 18 || anos > 74 || perfil.lactancia || marcadas.indexOf('sil') !== -1 ||
        marcadas.indexOf('amp') !== -1 || Salud.imc(peso, perfil.estatura) < 18.5) return nada(TEXTOS.salud);
    return { nivel: perfil.ocultar ? 'casero' : 'completo', suplementos: anos <= 64 };
  }

  // "[100 g]" son los gramos: se muestran como "(100 g)" o se quitan.
  function ingrediente(texto, conGramos) {
    return conGramos ? texto.replace('[', '(').replace(']', ')') : texto.replace(/\s*\[[^\]]*\]/g, '');
  }

  var BLOQUES = [
    [1, 'medio maduro asado (90 g en crudo)', 'platano'], [3, 'una papa mediana (140 g en crudo)', 'papa'], [0, 'un banano grande', 'banano'],
    [2, '3 cucharadas de avena (30 g)', 'avena'], [2, 'un puñado pequeño de maní (20 g)', 'mani'], [1, 'una papa mediana (140 g en crudo)', 'papa']
  ];
  var KCAL_BLOQUE = 115;

  // Cambios del día para acercarse a la meta de calorías y al rango de proteína.
  // "bloques" es el ajuste que ella aceptó según la tendencia de su peso.
  function ajuste(platos, cifras, bloques) {
    var kcal = platos.reduce(function (t, p) { return t + p.kcal; }, 0);
    var proteina = platos.reduce(function (t, p) { return t + p.proteina; }, 0);
    var meta = (cifras.calorias[0] + cifras.calorias[1]) / 2 + (cifras.extraMusculo ? 200 : 0) + (bloques || 0) * KCAL_BLOQUE;
    var n = Math.round((meta - kcal) / KCAL_BLOQUE);
    var fuera = n > BLOQUES.length || n < -2;
    n = Math.max(-2, Math.min(BLOQUES.length, n));
    var cambios = [], extras = { platano: 0, papa: 0, banano: 0, avena: 0, mani: 0 };
    for (var i = 0; i < n; i++) {
      cambios.push('Agrega ' + BLOQUES[i][1] + ' en: ' + Menu.COMIDAS[BLOQUES[i][0]].toLowerCase() + '.');
      extras[BLOQUES[i][2]] += 1;
    }
    if (n < 0) cambios.push('Quita del almuerzo una porción pequeña de lo harinoso: medio plátano, una papa o media taza de pasta.');
    if (n < -1) cambios.push('En la merienda quita el maní o la avena.');
    var total = kcal + n * KCAL_BLOQUE;
    var minimo = cifras.proteina[0], maximo = cifras.proteina[1];
    if (proteina < minimo) {
      var extra = Math.ceil((minimo - proteina) / 10);
      cambios.push('Suma ' + extra * 45 + ' g de pechuga de pollo o ' + extra * 50 + ' g de pescado, en crudo, durante el día (unos ' + extra * 10 + ' g de proteína).');
      proteina += extra * 10;
    } else if (proteina > maximo + 10) {
      cambios.push('Quita 30 g de carne, pollo o pescado del almuerzo (peso en crudo).');
      proteina -= 7;
    }
    return { cambios: cambios, fuera: fuera, meta: Math.round(meta / 50) * 50, kcal: total, proteina: proteina, extras: extras };
  }

  // Lo que hay que comprar de más en la semana por las porciones agregadas.
  function extrasDeLaSemana(perfil, estado, hoy) {
    var suma = { platano: 0, papa: 0, banano: 0, avena: 0, mani: 0 };
    for (var dia = 0; dia < 7; dia++) {
      var m = menuDelDia(dia, perfil, estado, hoy);
      if (!m.ajuste) return null;
      Object.keys(suma).forEach(function (k) { suma[k] += m.ajuste.extras[k]; });
    }
    return suma;
  }

  // Propone subir o bajar un bloque según 4 semanas de peso. No repite antes de 3 semanas.
  function consejoDePeso(perfil, estado, hoy) {
    hoy = hoy || L.fechaLocal();
    if (permisos(perfil, estado, hoy).nivel !== 'completo' || perfil.objetivo !== 'musculo') return null;
    var serie = L.seriePeso(estado).filter(function (p) { return p.fecha <= hoy; });
    var ritmo = L.ritmoSemanal(serie);
    if (ritmo === null || L.numeroDeDia(hoy) - L.numeroDeDia(serie[serie.length - 1].fecha) > 14) return null;
    var previo = estado.ajusteComida;
    if (previo && L.numeroDeDia(hoy) - L.numeroDeDia(previo.fecha) < 21) return null;
    var bloques = previo ? previo.bloques : 0;
    if (ritmo <= 0 && bloques < 3) return { cambio: 1, texto: 'Tu peso no ha subido en las últimas 4 semanas. Puedes sumar un banano o medio maduro al día.', boton: 'Sumar a mi menú' };
    if (ritmo > 0.5 && bloques > -2) return { cambio: -1, texto: 'Tu peso está subiendo más de medio kilo por semana. Puedes quitar medio maduro o una papa al día.', boton: 'Quitar de mi menú' };
    return null;
  }

  // El menú de un día (0 = lunes) según lo que la persona puede ver.
  function menuDelDia(dia, perfil, estado, hoy) {
    var p = permisos(perfil, estado, hoy);
    if (p.nivel === 'nada') return { permisos: p, platos: [] };
    var completo = p.nivel === 'completo';
    var platos = Menu.SEMANA[dia].map(function (codigo, i) {
      var d = Menu.PLATOS[codigo];
      return {
        comida: Menu.COMIDAS[i], codigo: codigo, nombre: d[0],
        ingredientes: d[1].map(function (t) { return ingrediente(t, completo); }),
        preparacion: d[2], minutos: d[3], proteina: d[4], kcal: d[5], alergenos: d[6].split(''), sustituto: d[7]
      };
    });
    var r = { permisos: p, platos: platos };
    if (completo) {
      var cifras = Salud.cifras(perfil, estado, hoy);
      r.base = {
        kcal: platos.reduce(function (t, x) { return t + x.kcal; }, 0),
        proteina: platos.reduce(function (t, x) { return t + x.proteina; }, 0)
      };
      r.cifras = cifras;
      r.ajuste = ajuste(platos, cifras, estado.ajusteComida ? estado.ajusteComida.bloques : 0);
    } else {
      platos.forEach(function (x) { delete x.proteina; delete x.kcal; });
    }
    return r;
  }

  // Fecha del último peso si tiene más de 60 días.
  function pesoAntiguo(estado, hoy) {
    if (!estado.peso.length) return null;
    var serie = L.seriePeso(estado);
    var ultima = serie[serie.length - 1].fecha;
    return L.numeroDeDia(hoy || L.fechaLocal()) - L.numeroDeDia(ultima) > 60 ? ultima : null;
  }

  var api = { TEXTOS: TEXTOS, permisos: permisos, ingrediente: ingrediente, ajuste: ajuste, menuDelDia: menuDelDia, pesoAntiguo: pesoAntiguo,
    extrasDeLaSemana: extrasDeLaSemana, consejoDePeso: consejoDePeso };
  if (enNode) module.exports = api;
  else raiz.Nutricion = api;
})(this);
