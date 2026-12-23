// metas.js — Constancia y logros, objetivos, margen de las medidas y el resumen
// en palabras. Reglas del agente Yeson (criterio suyo, no un protocolo validado).
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var Salud = enNode ? require('./salud.js') : raiz.Salud;

  function fechaDeNumero(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
  function sumarDias(fecha, dias) { return fechaDeNumero(L.numeroDeDia(fecha) + dias); }
  function diaSemana(fecha) { return (new Date(L.numeroDeDia(fecha) * 86400000).getUTCDay() + 6) % 7; }
  function lunesDe(fecha) { return sumarDias(fecha, -diaSemana(fecha)); }
  function finDeMes(mes) { return fechaDeNumero(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0) / 86400000); }
  var formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
  function num(n) { return formato.format(n); }
  function conSigno(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n)); }
  function fechaCorta(f) {
    var meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return Number(f.slice(8)) + ' de ' + meses[Number(f.slice(5, 7)) - 1];
  }
  function dias(n) { return n + (n === 1 ? ' día' : ' días'); }

  // ================= Asistencia =================
  function enPausa(estado, fecha) {
    return (estado.pausas || []).some(function (p) { return fecha >= p.desde && fecha <= p.hasta; });
  }

  function tocaba(estado, plan, fecha) {
    var fuente = L.diaFuente(estado, diaSemana(fecha), fecha);
    return fuente !== null && plan.indexOf(fuente) !== -1 && !enPausa(estado, fecha) &&
      (estado.descansos || []).indexOf(fecha) === -1;
  }

  // Días de la semana (0 = lunes) en que la rutina tiene algo planeado.
  function diasDelPlan(estado) {
    var set = new Set(estado.rutina.map(function (x) { return x.dia; }));
    if (estado.plan) estado.plan.dias.forEach(function (d) { set.add(d.dia); });
    return Array.from(set).sort();
  }

  // P: planeados del mes. V: los que cuentan. Pt: planeados hasta hoy. r = V / Pt.
  function constancia(estado, mes, hoy) {
    hoy = hoy || L.fechaLocal();
    var plan = diasDelPlan(estado);
    var fechas = L.fechasDeGym(estado);
    var primera = Array.from(fechas).sort()[0] || null;
    var fin = finDeMes(mes);
    var semanas = new Map();
    var P = 0, Pt = 0, q = 0;
    for (var f = mes + '-01'; f <= fin; f = sumarDias(f, 1)) {
      var semana = lunesDe(f);
      if (!semanas.has(semana)) semanas.set(semana, { planeados: 0, asistidos: 0 });
      var s = semanas.get(semana);
      var planeado = tocaba(estado, plan, f);
      var fue = fechas.has(f);
      if (fue) s.asistidos += 1;
      if (!planeado) continue;
      s.planeados += 1;
      P += 1;
      var desdeElPrimero = !primera || primera.slice(0, 7) !== mes || f >= primera;
      if (desdeElPrimero && (f < hoy || (f === hoy && fue))) Pt += 1;
      if (f > hoy || (f === hoy && !fue)) q += 1;
    }
    var V = 0;
    semanas.forEach(function (s) { V += Math.min(s.asistidos, s.planeados); });
    return { P: P, V: V, Pt: Pt, q: q, r: Pt ? Math.min(1, V / Pt) : null, porSemana: plan.length };
  }

  function nivelesDelMes(c) {
    if (!c.P) return [];
    var bueno = Math.ceil(0.70 * c.P), gran = Math.ceil(0.85 * c.P);
    var niveles = [{ nombre: 'Primer paso', meta: 1, mensaje: 'Ya empezaste este mes.' }];
    if (8 < bueno) niveles.push({ nombre: 'En marcha', meta: 8, mensaje: 'Estás tomando ritmo.' });
    niveles.push({ nombre: 'Buen mes', meta: bueno, mensaje: 'Buen mes de constancia.' },
      { nombre: 'Gran mes', meta: gran, mensaje: 'Gran constancia. El descanso también cuenta.' });
    return niveles.map(function (n) { return Object.assign({ logrado: c.V >= n.meta }, n); });
  }

  // Semanas cumplidas. Una semana floja no suma ni rompe; dos seguidas reinician.
  function rachaSemanas(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var fechas = Array.from(L.fechasDeGym(estado)).sort();
    if (!fechas.length) return 0;
    var porSemana = diasDelPlan(estado).length;
    var minimo = Math.max(2, porSemana - 1);
    var actual = lunesDe(hoy);
    var cuenta = 0, flojas = 0;
    for (var s = lunesDe(fechas[0]); s <= actual; s = sumarDias(s, 7)) {
      var domingo = sumarDias(s, 6);
      var asistidos = fechas.filter(function (f) { return f >= s && f <= domingo; }).length;
      var pausados = 0;
      for (var i = 0; i < 7; i++) if (enPausa(estado, sumarDias(s, i))) pausados += 1;
      var cumple = asistidos >= minimo;
      if (pausados >= 3 && !cumple) continue;
      if (s === actual && !cumple) continue;
      if (cumple) { cuenta += 1; flojas = 0; }
      else { flojas += 1; if (flojas >= 2) cuenta = 0; }
    }
    return cuenta;
  }

  var LOGROS_RACHA = [
    { nombre: 'Dos semanas', meta: 2, mensaje: 'Dos semanas construyendo hábito.' },
    { nombre: 'Un mes constante', meta: 4, mensaje: 'Cuatro semanas cumplidas.' },
    { nombre: 'Hábito firme', meta: 8, mensaje: 'Ocho semanas de constancia.' },
    { nombre: 'Tres meses', meta: 12, mensaje: 'Doce semanas. Gran trabajo.' }
  ];

  function diasSeguidos(estado, hoy) {
    var fechas = L.fechasDeGym(estado);
    var f = fechas.has(hoy) ? hoy : sumarDias(hoy, -1);
    var n = 0;
    while (fechas.has(f)) { n += 1; f = sumarDias(f, -1); }
    return n;
  }

  // ¿La última asistencia llegó después de 14 días o más sin ir?
  function volvio(estado, hoy) {
    var fechas = Array.from(L.fechasDeGym(estado)).sort();
    var n = fechas.length;
    return n > 1 && fechas[n - 1].slice(0, 7) === hoy.slice(0, 7) &&
      L.numeroDeDia(fechas[n - 1]) - L.numeroDeDia(fechas[n - 2]) >= 14;
  }

  function mensajeDelMes(estado, mes, hoy) {
    hoy = hoy || L.fechaLocal();
    var c = constancia(estado, mes, hoy);
    var terminado = mes < hoy.slice(0, 7);
    if (!terminado && enPausa(estado, hoy)) return 'Estás en pausa. Descansa o recupérate; puedes volver cuando estés lista.';
    var seguidos = diasSeguidos(estado, hoy);
    if (!terminado && seguidos >= 7) return 'Llevas ' + seguidos + ' días seguidos. Programa un descanso.';
    if (terminado) {
      return c.P > 0 && c.V < 0.5 * c.P
        ? 'Fue un mes suave: ' + dias(c.V) + ' registrados. Empieza por tu próximo día de rutina.'
        : 'Cerraste el mes con ' + dias(c.V) + ' registrados.';
    }
    if (!c.V) return 'Mes por estrenar. Tu primer día cuenta.';
    var niveles = nivelesDelMes(c);
    if (niveles.length && niveles[niveles.length - 1].logrado) return 'Alcanzaste Gran mes. No necesitas días extra.';
    if (c.Pt >= 10 && c.r < 0.5) return 'El mes va suave. Retoma en tu próximo día; no hace falta recuperar de golpe.';
    var siguiente = niveles.find(function (n) { return !n.logrado; });
    if (siguiente && siguiente.meta - c.V <= c.q) {
      var faltan = siguiente.meta - c.V;
      return 'Te ' + (faltan === 1 ? 'falta ' : 'faltan ') + dias(faltan) + ' para ' + siguiente.nombre + '. ' +
        (c.q === 1 ? 'Queda 1 día' : 'Quedan ' + c.q + ' días') + ' de rutina.';
    }
    return 'Llevas ' + dias(c.V) + ' este mes. Cada sesión suma.';
  }

  // ================= Puntos y ausencias =================
  // Los puntos se calculan de los registros: nunca se restan y los días extra por
  // encima del plan no suman, para no premiar entrenar sin descanso.
  var NIVELES = [['Chispa', 0], ['Brillo', 100], ['Destello', 300], ['Resplandor', 700], ['Aurora', 1500]];
  var VALOR = { dia: 10, semana: 20, objetivo: 50 };

  function puntos(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f <= hoy; }).sort();
    var plan = diasDelPlan(estado);
    var total = 0, deEstaSemana = 0;
    if (fechas.length) {
      for (var s = lunesDe(fechas[0]); s <= lunesDe(hoy); s = sumarDias(s, 7)) {
        var domingo = sumarDias(s, 6);
        var asistidos = fechas.filter(function (f) { return f >= s && f <= domingo; }).length;
        var planeados = plan.length ? plan.filter(function (d) { return !enPausa(estado, sumarDias(s, d)); }).length : 5;
        var valor = Math.min(asistidos, planeados) * VALOR.dia +
          (asistidos >= Math.max(2, plan.length - 1) ? VALOR.semana : 0);
        total += valor;
        if (s === lunesDe(hoy)) deEstaSemana = valor;
      }
    }
    var logrados = (estado.objetivos || []).filter(function (o) { return avance(estado, o, hoy).logrado; }).length;
    total += logrados * VALOR.objetivo;
    var i = NIVELES.length - 1;
    while (total < NIVELES[i][1]) i -= 1;
    var siguiente = NIVELES[i + 1] || null;
    return {
      total: total, semana: deEstaSemana, nivel: NIVELES[i][0],
      siguiente: siguiente ? { nombre: siguiente[0], faltan: siguiente[1] - total } : null,
      fraccion: siguiente ? (total - NIVELES[i][1]) / (siguiente[1] - NIVELES[i][1]) : 1
    };
  }

  // Aviso cuando se han saltado 2 días de rutina o más desde la última visita.
  function ausencia(estado, hoy) {
    hoy = hoy || L.fechaLocal();
    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f <= hoy; }).sort();
    if (!fechas.length || enPausa(estado, hoy)) return null;
    var ultima = fechas[fechas.length - 1];
    var plan = diasDelPlan(estado);
    var faltas = 0;
    for (var f = sumarDias(ultima, 1); f < hoy; f = sumarDias(f, 1)) {
      if (tocaba(estado, plan, f)) faltas += 1;
    }
    if (ultima === hoy || faltas < 2) return null;
    var sin = L.numeroDeDia(hoy) - L.numeroDeDia(ultima);
    return faltas >= 4
      ? { nivel: 'alerta', faltas: faltas, dias: sin, titulo: '¡Te extrañamos!', texto: 'Van ' + faltas + ' días de rutina sin ir (' + sin + ' días). Empieza suave y no intentes recuperar todo de golpe.' }
      : { nivel: 'aviso', faltas: faltas, dias: sin, titulo: 'Tu racha te espera', texto: 'Llevas ' + faltas + ' días de rutina sin ir. Tu próximo entreno vuelve a sumar puntos.' };
  }

  // ================= Medidas =================
  // Un cambio menor que el margen puede ser error de la cinta: se muestra "igual".
  var MARGENES = { brazo: 1, pantorrilla: 1, muslo: 1.5, cintura: 2, cadera: 2, pecho: 2 };
  var INCREMENTOS = { brazo: 1, pantorrilla: 1, muslo: 1.5, cadera: 2, pecho: 2 };

  function cambioDeMedida(clave, antes, ahora) {
    var delta = Math.round((ahora - antes) * 100) / 100;
    var margen = MARGENES[clave];
    return {
      delta: delta, estado: Math.abs(delta) < margen ? 'igual' : delta > 0 ? 'sube' : 'baja',
      confirmar: Math.abs(delta) >= 2.5 * margen
    };
  }

  // ================= Objetivos =================
  var TIPOS = [['asistencia', 'Días en el gym este mes'], ['fuerza', 'Peso en un ejercicio'], ['medida', 'Una medida'], ['peso', 'Peso corporal']];
  var T = {
    bloqueo: 'Con lo que marcaste en tu perfil no proponemos ni seguimos este objetivo. Un profesional puede orientarte.',
    sinPerfil: 'Completa tu perfil para poner objetivos.',
    bajar: 'La app no sigue metas para bajar de peso ni reducir medidas. Consulta a un nutricionista o médico.',
    mayor: 'La meta debe ser mayor que tu punto de partida.',
    rutina: 'La meta supera los días de tu rutina. El descanso también hace parte del progreso.',
    margenAsistencia: 'Es una meta con poco margen. No entrenes enferma ni con dolor para cumplirla.',
    rapido: 'Esa meta pide avanzar demasiado rápido. Prueba una meta menor o más plazo.',
    exigente: 'Es una meta exigente y puede no cumplirse. No sacrifiques técnica, descanso ni bienestar.',
    bajoImc: 'Esa meta queda bajo la referencia. Consulta a un profesional.'
  };

  // {todo: texto} si no se permite ninguna meta; cuerpo: false si no hay metas de peso ni medidas.
  function permisos(perfil, hoy) {
    if (!perfil || !perfil.comida) return { todo: T.sinPerfil, falta: true, cuerpo: false };
    if (perfil.comida === 'si' || Salud.alerta(perfil, hoy)) return { todo: T.bloqueo, cuerpo: false };
    var anos = Salud.edad(perfil.nacimiento, hoy);
    var marcadas = perfil.limitaciones || [];
    return {
      todo: null,
      cuerpo: !perfil.lactancia && !perfil.ocultar && marcadas.indexOf('sil') === -1 && marcadas.indexOf('amp') === -1 &&
        anos >= 18 && anos <= 64
    };
  }

  function ejercicioDeRutina(estado, clave) {
    return estado.rutina.find(function (x) { return L.claveEjercicio(x.nombre) === clave; }) || null;
  }

  function registros(estado, clave) {
    return estado.entrenos.filter(function (r) { return L.claveEjercicio(r.ejercicio) === clave && r.unidad !== 's'; });
  }

  // La mejor marca (más peso, luego más repeticiones) de una lista de registros.
  function mejor(lista) {
    return lista.reduce(function (m, r) {
      var reps = r.soloPeso ? 0 : r.reps;
      return !m || r.peso > m.peso || (r.peso === m.peso && reps > m.reps) ? { peso: r.peso, reps: reps, fecha: r.fecha } : m;
    }, null);
  }

  function recientes(lista, hoy, cuantos) {
    return lista.filter(function (r) { return r.fecha <= hoy && L.numeroDeDia(hoy) - L.numeroDeDia(r.fecha) <= cuantos; });
  }

  function pesoPromedio(estado, hoy) {
    var serie = L.seriePeso(estado).filter(function (p) { return p.fecha <= hoy; });
    if (!serie.length) return null;
    var ultima = serie[serie.length - 1].fecha;
    var r = recientes(serie, ultima, 14);
    return Math.round(r.reduce(function (t, p) { return t + p.valor; }, 0) / r.length * 10) / 10;
  }

  // Valor de hoy para un objetivo ya guardado.
  function valorActual(estado, o, hoy) {
    if (o.tipo === 'asistencia') return constancia(estado, o.clave, hoy).V;
    if (o.tipo === 'medida') {
      var s = L.serieMedida(estado, o.clave);
      return s.length ? s[s.length - 1].valor : o.inicio;
    }
    if (o.tipo === 'peso') return pesoPromedio(estado, hoy) || o.inicio;
    var lista = recientes(registros(estado, o.clave), hoy, 42);
    if (o.modo === 'reps') {
      var reps = lista.filter(function (r) { return !r.soloPeso && r.peso >= o.pesoBase; }).map(function (r) { return r.reps; });
      return reps.length ? Math.max.apply(null, reps) : o.inicio;
    }
    var validos = lista.filter(function (r) { return r.soloPeso || !o.repsBase || r.reps >= o.repsBase; });
    var m = mejor(validos);
    return m ? m.peso : o.inicio;
  }

  function avance(estado, o, hoy) {
    hoy = hoy || L.fechaLocal();
    var actual = valorActual(estado, o, hoy);
    var p = o.tipo === 'asistencia' ? actual / o.meta * 100 : (actual - o.inicio) / (o.meta - o.inicio) * 100;
    p = Math.round(Math.max(0, Math.min(100, p)));
    return { actual: actual, porcentaje: p, logrado: p >= 100, vencido: p < 100 && o.limite < hoy };
  }

  function unidadDe(o) {
    return o.tipo === 'asistencia' ? 'días' : o.tipo === 'medida' ? 'cm' : o.tipo === 'fuerza' && o.modo === 'reps' ? 'reps' : 'kg';
  }

  function activos(estado, hoy) {
    return (estado.objetivos || []).filter(function (o) { var a = avance(estado, o, hoy); return !a.logrado && !a.vencido; });
  }

  // Punto de partida de un objetivo, o el texto de lo que falta.
  function puntoDePartida(estado, tipo, clave, modo, hoy) {
    if (tipo === 'asistencia') return { inicio: 0 };
    if (tipo === 'medida') {
      var s = L.serieMedida(estado, clave);
      return s.length ? { inicio: s[s.length - 1].valor } : { falta: 'esa medida' };
    }
    if (tipo === 'peso') {
      var p = pesoPromedio(estado, hoy);
      return p ? { inicio: p } : { falta: 'tu peso' };
    }
    var m = mejor(recientes(registros(estado, clave), hoy, 42));
    if (!m) return { falta: 'un peso de ese ejercicio en las últimas 6 semanas' };
    if (modo === 'reps') {
      return m.reps ? { inicio: m.reps, pesoBase: m.peso } : { falta: 'las repeticiones de ese ejercicio' };
    }
    return { inicio: m.peso, repsBase: m.reps };
  }

  function nombreDe(estado, tipo, clave, modo) {
    if (tipo === 'asistencia') return 'Días en el gym';
    if (tipo === 'peso') return 'Peso corporal';
    if (tipo === 'medida') return L.MEDIDAS.find(function (m) { return m.clave === clave; }).nombre;
    var x = ejercicioDeRutina(estado, clave);
    var r = registros(estado, clave);
    var nombre = x ? x.nombre : r.length ? r[r.length - 1].ejercicio : clave;
    return nombre + (modo === 'reps' ? ' (repeticiones)' : '');
  }

  // Revisa una meta propia. Devuelve {error} o {objetivo, aviso}.
  // "original" es el objetivo que se está editando: conserva su punto de partida y
  // su fecha de inicio, y el ritmo se juzga sobre todo el plazo.
  function revisar(estado, perfil, d, hoy, original) {
    hoy = hoy || L.fechaLocal();
    var permiso = permisos(perfil, hoy);
    if (permiso.todo) return { error: permiso.todo };
    var tipo = d.tipo;
    if (!TIPOS.some(function (t) { return t[0] === tipo; })) return { error: 'Elige el tipo de objetivo.' };
    if ((tipo === 'medida' || tipo === 'peso') && !permiso.cuerpo) return { error: T.bloqueo };
    var mes = hoy.slice(0, 7);
    var clave = tipo === 'asistencia' ? mes : tipo === 'peso' ? 'peso' : String(d.clave || '');
    if (tipo === 'medida' && !INCREMENTOS[clave]) return { error: T.bajar };
    if (tipo === 'fuerza') {
      var x = ejercicioDeRutina(estado, clave);
      if (x && x.catalogoId && R.chocaCon(x.catalogoId, perfil)) return { error: T.bloqueo };
      if (x && x.unidad === 's') return { error: 'Los ejercicios por tiempo todavía no tienen objetivos.' };
    }
    var modo = tipo === 'fuerza' && d.modo === 'reps' ? 'reps' : null;
    if (original && tipo === 'asistencia') {
      if (original.clave !== mes) return { error: 'Ese mes ya terminó. Crea un objetivo nuevo.' };
    }
    var partida = original ? { inicio: original.inicio, pesoBase: original.pesoBase, repsBase: original.repsBase }
      : puntoDePartida(estado, tipo, clave, modo, hoy);
    if (partida.falta) return { error: 'Faltan datos para esta meta. Registra ' + partida.falta + ' y vuelve.' };
    var meta = L.leerNumero(d.meta);
    if (meta === null || meta <= 0) return { error: 'Escribe tu meta con un número.' };
    if ((tipo === 'medida' || tipo === 'peso') && meta < partida.inicio) return { error: T.bajar };
    var limite = tipo === 'asistencia' ? finDeMes(mes) : String(d.limite || '');
    var semanas = 0;
    if (tipo !== 'asistencia') {
      var minimo = tipo === 'fuerza' ? 4 : 8;
      if (!L.fechaValida(limite)) return { error: 'Elige la fecha límite.' };
      if (limite < hoy) return { error: 'La fecha límite no puede ser anterior a hoy.' };
      semanas = (L.numeroDeDia(limite) - L.numeroDeDia(original ? original.desde : hoy)) / 7;
      if (semanas < minimo || semanas > 52) return { error: 'Elige un plazo entre ' + minimo + ' y 52 semanas.' };
      if (meta <= partida.inicio) return { error: T.mayor };
    }
    var aviso = null;
    if (tipo === 'asistencia') {
      var c = constancia(estado, mes, hoy);
      if (!Number.isInteger(meta)) return { error: 'La meta de días debe ser un número entero.' };
      if (meta > c.P) return { error: T.rutina };
      if (meta > Math.ceil(0.90 * c.P)) aviso = T.margenAsistencia;
    } else if (tipo === 'fuerza' && modo === 'reps') {
      if (!Number.isInteger(meta) || meta > 200) return { error: 'Las repeticiones deben ser un número entero.' };
      if (meta - partida.inicio > 4) aviso = T.exigente;
    } else if (tipo === 'fuerza') {
      if (partida.inicio === 0) return { error: 'Con 0 kg, pon la meta en repeticiones.' };
      var subida = (meta / partida.inicio - 1) / semanas;
      if (subida > 0.04 || meta > 1.5 * partida.inicio) return { error: T.rapido };
      if (subida > 0.015) aviso = T.exigente;
    } else if (tipo === 'medida') {
      var cambio = meta - partida.inicio;
      if (cambio < MARGENES[clave]) return { error: 'Ese cambio no supera el margen de la cinta. Elige al menos ' + num(MARGENES[clave]) + ' cm.' };
      var tope = INCREMENTOS[clave] * Math.max(1, semanas / 16);
      if (cambio > 4 * tope) return { error: T.rapido };
      if (cambio > 2 * tope) aviso = T.exigente;
    } else {
      var imc = Salud.imc(meta, perfil.estatura);
      var porSemana = (meta / partida.inicio - 1) / semanas;
      if (imc < 18.5) return { error: T.bajoImc };
      if (porSemana > 0.005) return { error: T.rapido };
      if (porSemana > 0.0025 || imc >= 25) aviso = T.exigente;
    }
    var otros = activos(estado, hoy).filter(function (o) { return !original || o.id !== original.id; });
    var repetido = otros.some(function (o) { return o.tipo === tipo && o.clave === clave && o.modo === (modo || undefined); });
    if (repetido) return { error: 'Ya tienes un objetivo activo para eso. Edita ese o bórralo.' };
    if (otros.length >= 3) return { error: 'Puedes tener máximo 3 objetivos activos.' };
    var objetivo = {
      tipo: tipo, clave: clave, nombre: nombreDe(estado, tipo, clave, modo), inicio: partida.inicio,
      meta: meta, desde: original ? original.desde : hoy, limite: limite
    };
    if (original) objetivo.nombre = original.nombre;
    if (modo) { objetivo.modo = modo; objetivo.pesoBase = partida.pesoBase; }
    if (partida.repsBase) objetivo.repsBase = partida.repsBase;
    return { objetivo: objetivo, aviso: aviso };
  }

  // Cambiar la meta o la fecha de un objetivo ya guardado.
  function revisarEdicion(estado, perfil, o, cambios, hoy) {
    return revisar(estado, perfil, {
      tipo: o.tipo, clave: o.clave, modo: o.modo, meta: cambios.meta, limite: cambios.limite || o.limite
    }, hoy, o);
  }

  // Objetivos que la app propone según los datos.
  function sugerencias(estado, perfil, hoy) {
    hoy = hoy || L.fechaLocal();
    var permiso = permisos(perfil, hoy);
    if (permiso.todo) return [];
    var mes = hoy.slice(0, 7);
    var lista = [];
    function proponer(d, por) {
      var r = revisar(estado, perfil, d, hoy);
      if (r.objetivo) lista.push({ datos: d, objetivo: r.objetivo, por: por });
    }

    var c = constancia(estado, mes, hoy);
    if (c.P > 0) {
      var primera = Array.from(L.fechasDeGym(estado)).sort()[0];
      var meta = Math.ceil(0.70 * c.P), por = 'El 70 % de los días de tu rutina: un buen mes.';
      if (primera && primera <= L.mesAnterior(mes, 3) + '-01') {
        var promedio = [1, 2, 3].reduce(function (t, i) { return t + constancia(estado, L.mesAnterior(mes, i), hoy).V; }, 0) / 3;
        meta = Math.min(Math.max(Math.round(promedio) + 2, 8), Math.floor(0.85 * c.P));
        por = 'Un poco más que tu promedio de los últimos 3 meses.';
      }
      // Solo se propone si todavía se puede cumplir este mes.
      meta = Math.min(meta, c.P);
      if (meta - c.V > 0 && meta - c.V <= c.q) proponer({ tipo: 'asistencia', meta: meta }, por);
    }

    var propuestas = 0;
    estado.rutina.forEach(function (x) {
      var clave = L.claveEjercicio(x.nombre);
      if (propuestas >= 2 || x.unidad === 's' || lista.some(function (s) { return s.datos.clave === clave; })) return;
      var lista42 = recientes(registros(estado, clave), hoy, 42).filter(function (r) { return !r.soloPeso; });
      var fechas = Array.from(new Set(lista42.map(function (r) { return r.fecha; }))).sort();
      if (fechas.length < 2) return;
      var m = mejor(recientes(registros(estado, clave), hoy, 42));
      var info = x.catalogoId ? R.porId(x.catalogoId) : null;
      var porcentaje = info && (info.patron === 'RD' || info.patron === 'CD') ? 0.08 : 0.05;
      var objetivo = Math.max(Math.round(m.peso * (1 + porcentaje) / 2.5) * 2.5, m.peso + 2.5);
      var limite = sumarDias(hoy, 56);
      var antes = mejor(lista42.filter(function (r) { return r.fecha === fechas[fechas.length - 2]; }));
      var ultimo = mejor(lista42.filter(function (r) { return r.fecha === fechas[fechas.length - 1]; }));
      var cuantas = lista.length;
      if (ultimo.peso < antes.peso && antes.peso === m.peso) {
        proponer({ tipo: 'fuerza', clave: clave, modo: 'reps', meta: m.reps + 2, limite: limite }, 'Primero consolida tu mejor marca.');
      } else if (m.peso === 0 || (objetivo - m.peso) / m.peso > 0.10) {
        if (m.reps) proponer({ tipo: 'fuerza', clave: clave, modo: 'reps', meta: m.reps + 2, limite: limite }, '2 repeticiones más con el mismo peso, en 8 semanas.');
      } else proponer({ tipo: 'fuerza', clave: clave, meta: objetivo, limite: limite }, 'Subida gradual en 8 semanas.');
      if (lista.length > cuantas) propuestas += 1;
    });

    if (permiso.cuerpo && perfil.objetivo === 'musculo') {
      Object.keys(INCREMENTOS).forEach(function (clave) {
        var s = L.serieMedida(estado, clave).filter(function (p) { return p.fecha <= hoy; });
        if (s.length < 2) return;
        var fin = L.numeroDeDia(s[s.length - 1].fecha);
        var separadas = fin - L.numeroDeDia(s[0].fecha) >= 28;
        if (!separadas || L.numeroDeDia(hoy) - fin > 45) return;
        proponer({ tipo: 'medida', clave: clave, meta: s[s.length - 1].valor + INCREMENTOS[clave], limite: sumarDias(hoy, 112) },
          'Crecimiento gradual en 16 semanas.');
      });
      var pesos = recientes(L.seriePeso(estado), hoy, 30);
      var imc = Salud.imc(pesoPromedio(estado, hoy), perfil.estatura);
      if (pesos.length >= 2 && imc >= 18.5 && imc < 25) {
        proponer({ tipo: 'peso', meta: Math.round(pesoPromedio(estado, hoy) * 1.02 * 2) / 2, limite: sumarDias(hoy, 84) },
          'Subir un 2 % en 12 semanas.');
      }
    }
    return lista;
  }

  // ================= Resumen en palabras =================
  function resumen(estado, perfil, mes, hoy) {
    hoy = hoy || L.fechaLocal();
    var alerta = Salud.alerta(perfil, hoy);
    if (alerta) return [alerta.mensaje];
    var terminado = mes < hoy.slice(0, 7);
    if (!terminado && enPausa(estado, hoy)) return ['Estás en pausa; no evaluamos tu avance estos días.'];
    var c = constancia(estado, mes, hoy);
    var ev = L.evaluacionDelMes(estado, mes, hoy);
    var C = ev.suben + ev.igual + ev.bajan, d = C ? ev.bajan / C : 0;
    var constante = c.r !== null && c.r >= 0.7;
    var frases = [];

    if (!c.V && !ev.ejercicios.length) frases.push('Aún no hay registros de entrenamiento este mes.');
    else if (!c.V) frases.push('Hay pesos registrados, pero no asistencia.');
    else if (c.Pt < 4 || C < 3) frases.push('Aún es pronto o faltan datos para evaluar el mes.');
    else if (constante && d <= 0.25 && ev.suben >= 1) frases.push('Vas bien: has sido constante y hay avances en tus registros.');
    else if (constante && d <= 0.25) frases.push('Has sido constante y tus registros se mantienen.');
    else if (constante) frases.push('Has sido constante, aunque varios registros están por debajo de los anteriores.');
    else if (ev.suben > ev.bajan) frases.push('Hay avances en fuerza; la asistencia va por debajo del plan.');
    else frases.push('Por ahora la asistencia está por debajo de tu plan.');

    if (c.V > 0) frases.push('Registraste ' + dias(c.V) + (c.V === 1 ? ' válido de ' : ' válidos de ') + c.Pt + (c.Pt === 1 ? ' planeado' : ' planeados') + (terminado ? '.' : ' hasta hoy.'));

    if (C > 0) {
      frases.push((terminado ? 'En ' : 'Hasta ahora, en ') + C + (C === 1 ? ' ejercicio comparable: ' : ' ejercicios comparables: ') +
        ev.suben + (ev.suben === 1 ? ' sube, ' : ' suben, ') + ev.igual + (ev.igual === 1 ? ' igual y ' : ' iguales y ') +
        ev.bajan + (ev.bajan === 1 ? ' baja.' : ' bajan.'));
    } else if (ev.nuevos > 0) frases.push('Hay ' + ev.nuevos + ' ejercicios sin comparación anterior.');
    else if (!ev.ejercicios.length) frases.push('Registra peso y repeticiones para comparar tu fuerza.');

    if (ev.bajan >= 2 && d > 0.25) {
      var previo = L.evaluacionDelMes(estado, L.mesAnterior(mes), hoy);
      var cp = previo.suben + previo.igual + previo.bajan;
      frases.push(previo.bajan >= 2 && previo.bajan / cp > 0.25
        ? 'Van dos meses con varios registros más bajos. Revisa descanso y carga con un entrenador.'
        : 'Puede influir el cansancio, la máquina o la técnica. Si hay dolor, detente y consulta.');
    }

    var permiso = permisos(perfil, hoy);
    var objetivos = (perfil && permiso.todo) ? [] : (estado.objetivos || []).map(function (o) { return { o: o, a: avance(estado, o, hoy) }; });
    var logrado = objetivos.find(function (x) { return x.a.logrado; });
    var vencido = objetivos.find(function (x) { return x.a.vencido; });
    var activo = objetivos.filter(function (x) { return !x.a.logrado && !x.a.vencido; })
      .sort(function (a, b) { return a.o.limite < b.o.limite ? -1 : 1; })[0];
    if (logrado) frases.push('Lograste tu objetivo: ' + logrado.o.nombre + '.');
    else if (vencido) frases.push(vencido.o.nombre + ': el plazo terminó con ' + vencido.a.porcentaje + ' % de avance. Puedes ajustarlo.');
    else if (activo) frases.push(activo.o.nombre + ': ' + activo.a.porcentaje + ' % de avance; ahora ' + num(activo.a.actual) + ' ' + unidadDe(activo.o) + '.');

    if (!perfil || (perfil.comida !== 'si' && !perfil.ocultar)) {
      var hasta = finDeMes(mes);
      var tomas = estado.medidas.filter(function (m) { return m.fecha <= hasta; });
      if (tomas.length) {
        var ultima = tomas[tomas.length - 1];
        var anterior = tomas.slice(0, -1).reverse().find(function (m) { return L.numeroDeDia(ultima.fecha) - L.numeroDeDia(m.fecha) >= 14; });
        if (!anterior) frases.push('Con otra toma de medidas, separada al menos 14 días, podrás comparar.');
        else {
          var comunes = L.MEDIDAS.filter(function (m) { return anterior[m.clave] !== undefined && ultima[m.clave] !== undefined; });
          var cambios = comunes.map(function (m) {
            var x = cambioDeMedida(m.clave, anterior[m.clave], ultima[m.clave]);
            return x.estado === 'igual' ? null : m.nombre.toLowerCase() + ' ' + conSigno(x.delta) + ' cm';
          }).filter(Boolean);
          var entre = 'Entre el ' + fechaCorta(anterior.fecha) + ' y el ' + fechaCorta(ultima.fecha);
          if (comunes.length) {
            frases.push(cambios.length ? entre + ': ' + cambios.join(', ') + (cambios.length < comunes.length ? '; el resto está igual.' : '.')
              : entre + ' tus medidas están iguales dentro del margen de la cinta.');
          }
        }
      }
      var pesos = L.seriePeso(estado).filter(function (p) { return p.fecha <= hasta; });
      if (pesos.length > 1) {
        var b = pesos[pesos.length - 1];
        var a = pesos.slice(0, -1).reverse().find(function (p) { return L.numeroDeDia(b.fecha) - L.numeroDeDia(p.fecha) >= 28; });
        if (a) {
          frases.push(Math.abs(b.valor - a.valor) < 1
            ? 'Tu peso está estable entre el ' + fechaCorta(a.fecha) + ' y el ' + fechaCorta(b.fecha) + '.'
            : 'Tu peso pasó de ' + num(a.valor) + ' a ' + num(b.valor) + ' kg entre el ' + fechaCorta(a.fecha) + ' y el ' + fechaCorta(b.fecha) + '.');
        }
      }
    }
    return frases.slice(0, 5);
  }

  var api = {
    TIPOS: TIPOS, TEXTOS: T, MARGENES: MARGENES, INCREMENTOS: INCREMENTOS, LOGROS_RACHA: LOGROS_RACHA,
    NIVELES: NIVELES, VALOR: VALOR, puntos: puntos, ausencia: ausencia,
    revisarEdicion: revisarEdicion, constancia: constancia, nivelesDelMes: nivelesDelMes, rachaSemanas: rachaSemanas, mensajeDelMes: mensajeDelMes,
    enPausa: enPausa, volvio: volvio, cambioDeMedida: cambioDeMedida, permisos: permisos, revisar: revisar,
    sugerencias: sugerencias, avance: avance, activos: activos, unidadDe: unidadDe, resumen: resumen, sumarDias: sumarDias
  };
  if (enNode) module.exports = api;
  else raiz.Metas = api;
})(this);
