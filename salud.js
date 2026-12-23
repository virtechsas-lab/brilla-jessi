// salud.js — Tu perfil de salud y las cifras que salen de tu peso y estatura.
// Reglas diseñadas por el agente Yeson. Son estimaciones, no órdenes médicas.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;

  var SEXOS = [['mujer', 'Mujer'], ['hombre', 'Hombre'], ['nd', 'Prefiero no decirlo']];
  var PREGUNTA_COMIDA = '¿Alguna vez has tenido un trastorno de la conducta alimentaria, o contar calorías o pesarte te genera angustia?';
  var OCULTO = 'No mostramos cifras con la información que marcaste. Un médico o nutricionista puede orientarte.';

  function edad(nacimiento, hoy) {
    hoy = hoy || L.fechaLocal();
    if (!L.fechaValida(nacimiento) || nacimiento > hoy) return null;
    var anos = Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4));
    return hoy.slice(5) < nacimiento.slice(5) ? anos - 1 : anos;
  }

  function ultimoPeso(estado) {
    return estado.peso.length ? L.seriePeso(estado)[estado.peso.length - 1].valor : null;
  }

  function imc(peso, estatura) {
    if (!peso || !estatura) return null;
    var h = estatura / 100;
    return Math.round(peso / (h * h) * 10) / 10;
  }

  // Convierte el perfil guardado en lo que necesita el sugeridor de rutinas.
  function datosParaRutina(perfil, estado, hoy) {
    return {
      respuestas: perfil.respuestas || {}, edad: edad(perfil.nacimiento, hoy),
      peso: ultimoPeso(estado), estatura: perfil.estatura,
      objetivo: perfil.objetivo, experiencia: perfil.experiencia, minutos: perfil.minutos,
      dias: perfil.dias || [], equipo: perfil.equipo || [], limitaciones: perfil.limitaciones || [],
      autorizado: perfil.autorizado === true, cuestaSuelo: perfil.cuestaSuelo === true
    };
  }

  // ¿Hay algo en la salud guardada que impida entrenar sin consultar?
  // Devuelve {codigo, mensaje, total} o null. "total" frena cualquier rutina.
  function alerta(perfil, hoy) {
    if (!perfil || !perfil.respuestas) return null;
    var codigo = null;
    var si = R.PREGUNTAS.filter(function (p) { return perfil.respuestas[p[0]] === 'si'; });
    if (si.length) codigo = si[0][1];
    else {
      var anos = edad(perfil.nacimiento, hoy);
      var marcadas = perfil.limitaciones || [];
      var cuentan = R.ZONAS.concat(R.MOVILIDAD).filter(function (x) { return x[0] !== 'aud' && marcadas.indexOf(x[0]) !== -1; });
      if (anos !== null && (anos < 18 || anos > 74)) codigo = 'EDAD';
      else if (R.BLOQUEAN.some(function (b) { return marcadas.indexOf(b[0]) !== -1; }) || cuentan.length > 2) codigo = 'LIM';
      else if ((cuentan.length || anos >= 65) && !perfil.autorizado) codigo = 'AUT';
    }
    if (!codigo) return null;
    return { codigo: codigo, mensaje: R.MENSAJES[codigo], total: ['URG', 'NEU', 'PRO'].indexOf(codigo) !== -1 };
  }

  function mas(fechaISO, dias, hoy) { return L.numeroDeDia(hoy) - L.numeroDeDia(fechaISO) > dias; }

  // ¿Toca volver a preguntar? null, 'cambio' (una sola pregunta) o 'completo'.
  function revision(perfil, estado, hoy) {
    hoy = hoy || L.fechaLocal();
    if (!perfil || !perfil.confirmado) return null;
    if (mas(perfil.revisado || perfil.confirmado, 365, hoy)) return 'completo';
    if (mas(perfil.confirmado, 90, hoy)) return 'cambio';
    var ultimo = estado.entrenos.length ? estado.entrenos[estado.entrenos.length - 1].fecha : null;
    if (ultimo && mas(ultimo, 42, hoy) && mas(perfil.confirmado, 42, hoy)) return 'cambio';
    return null;
  }

  function redondearA(n, multiplo) { return Math.round(n / multiplo) * multiplo; }

  // Cifras de nutrición. Devuelve {oculto: texto} cuando no deben mostrarse.
  function cifras(perfil, estado, hoy) {
    if (!perfil) return { oculto: 'Completa tu perfil para ver tus cifras.', falta: true };
    var peso = ultimoPeso(estado);
    var estatura = perfil.estatura;
    if (!peso || !estatura) return { oculto: 'Registra tu peso y tu estatura para ver tus cifras.', falta: true };
    if (perfil.ocultar || perfil.comida === 'si') return { oculto: 'Las cifras están ocultas.' };
    var respuestas = perfil.respuestas || {};
    var sinFiltro = R.PREGUNTAS.some(function (p) { return respuestas[p[0]] !== 'no'; });
    var anos = edad(perfil.nacimiento, hoy);
    var marcadas = perfil.limitaciones || [];
    if (sinFiltro || perfil.comida !== 'no' || anos === null || anos < 18 || anos > 74 || perfil.lactancia ||
        marcadas.indexOf('sil') !== -1 || marcadas.indexOf('amp') !== -1) return { oculto: OCULTO };

    var valor = imc(peso, estatura);
    var linea = valor < 18.5 ? 'Está por debajo de la referencia. Conviene consultarlo con un médico o nutricionista.'
      : valor < 25 ? 'Está dentro de la referencia.'
        : valor < 30 ? 'Está por encima de la referencia. En personas con mucho músculo puede ocurrir sin exceso de grasa.'
          : 'Está por encima de la referencia. Un profesional puede valorarlo junto con otras medidas.';
    var r = {
      imc: valor,
      textoImc: 'La referencia general de la OMS para adultos es 18,5 a 24,9. El IMC relaciona peso y estatura; no distingue músculo de grasa ni mide por sí solo tu salud o tu capacidad para entrenar.',
      lineaImc: linea + (anos >= 65 ? ' En personas mayores la interpretación puede cambiar.' : '')
    };
    if (valor < 18.5) return r;

    var h = estatura / 100;
    var referencia = Math.min(peso, 25 * h * h);
    var factores = perfil.objetivo === 'salud' ? [1.0, 1.2] : anos >= 65 ? [1.2, 1.5] : [1.4, 1.8];
    r.proteina = factores.map(function (f) { return redondearA(referencia * f, 5); });
    r.agua = [30, 35].map(function (ml) { return Math.min(3.5, Math.round(referencia * ml / 100) / 10); });

    var base = 10 * peso + 6.25 * estatura - 5 * anos;
    var actividad = (perfil.dias || []).length >= 4 ? 1.55 : 1.375;
    var mujer = (base - 161) * actividad, hombre = (base + 5) * actividad;
    var bajo = perfil.sexo === 'hombre' ? hombre : mujer;
    var alto = perfil.sexo === 'mujer' ? mujer : hombre;
    r.calorias = [redondearA(bajo * 0.9, 50), redondearA(alto * 1.1, 50)];
    r.sinSexo = perfil.sexo !== 'mujer' && perfil.sexo !== 'hombre';
    r.extraMusculo = perfil.objetivo === 'musculo' && anos <= 64 && valor < 30;
    return r;
  }

  // Revisa lo que viene del formulario o del almacenamiento antes de aceptarlo.
  function limpiarPerfil(d, hoy) {
    hoy = hoy || L.fechaLocal();
    if (!d || typeof d !== 'object') throw new Error('Perfil dañado.');
    var anos = edad(d.nacimiento, hoy);
    if (anos === null || anos < 10 || anos > 100) throw new Error('Revisa tu fecha de nacimiento.');
    var estatura = L.leerNumero(d.estatura);
    if (estatura === null || estatura < 100 || estatura > 230) throw new Error('Estatura: escribe un número en centímetros entre 100 y 230.');
    function de(valor, opciones, nombre) {
      if (!opciones.some(function (o) { return (Array.isArray(o) ? o[0] : o) === valor; })) throw new Error('Elige: ' + nombre + '.');
      return valor;
    }
    function lista(valores, opciones) {
      var validos = opciones.map(function (o) { return o[0]; });
      return (Array.isArray(valores) ? valores : []).filter(function (v) { return validos.indexOf(v) !== -1; });
    }
    var respuestas = {};
    R.PREGUNTAS.forEach(function (p) {
      var v = (d.respuestas || {})[p[0]];
      if (v !== 'si' && v !== 'no') throw new Error('Responde Sí o No en todas las preguntas de salud.');
      respuestas[p[0]] = v;
    });
    if (d.comida !== 'si' && d.comida !== 'no') throw new Error('Responde la pregunta sobre la comida y el peso.');
    var dias = Array.from(new Set((d.dias || []).map(Number)))
      .filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 6; }).sort(function (a, b) { return a - b; });
    if (dias.length < 2 || dias.length > 6) throw new Error('Escoge entre 2 y 6 días de entrenamiento (al menos 1 de descanso).');
    return {
      nacimiento: d.nacimiento, estatura: estatura, sexo: de(d.sexo, SEXOS, 'sexo'),
      lactancia: d.lactancia === true, comida: d.comida, ocultar: d.ocultar === true,
      respuestas: respuestas, limitaciones: lista(d.limitaciones, R.ZONAS.concat(R.MOVILIDAD, R.BLOQUEAN)),
      autorizado: d.autorizado === true, cuestaSuelo: d.cuestaSuelo === true,
      objetivo: de(d.objetivo, R.OBJETIVOS, 'tu objetivo'), experiencia: de(d.experiencia, R.EXPERIENCIAS, 'tu experiencia'),
      minutos: de(Number(d.minutos), R.MINUTOS, 'el tiempo por sesión'), dias: dias,
      equipo: lista(d.equipo, R.EQUIPOS),
      confirmado: L.fechaValida(d.confirmado) ? d.confirmado : hoy,
      revisado: L.fechaValida(d.revisado) ? d.revisado : hoy
    };
  }

  var api = {
    SEXOS: SEXOS, PREGUNTA_COMIDA: PREGUNTA_COMIDA, edad: edad, imc: imc, ultimoPeso: ultimoPeso,
    datosParaRutina: datosParaRutina, alerta: alerta, revision: revision, cifras: cifras,
    limpiarPerfil: limpiarPerfil
  };

  if (enNode) module.exports = api;
  else raiz.Salud = api;
})(this);
