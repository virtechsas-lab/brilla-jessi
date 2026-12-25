// decidir.js — "¿Qué entreno hoy?" La app elige por ti según tu historial.
// Primero lo que dice su semana; si no se puede, lo pendiente (reglas de Yeson). Los umbrales
// y porcentajes son criterio suyo, no un protocolo validado.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var Salud = enNode ? require('./salud.js') : raiz.Salud;
  var Metas = enNode ? require('./metas.js') : raiz.Metas;
  var Extras = enNode ? require('./ejercicios-extra.js') : raiz.Extras;
  var S = enNode ? require('./sesion.js') : raiz.Sesion;
  var M = enNode ? require('./musculos.js') : raiz.Musculos;
  var V = enNode ? require('./videos.js') : raiz.Videos;

  var ZONA_DE = M.ZONA_DE;
  // Zonas que también trabajan de forma secundaria.
  var SECUNDARIAS = { pierna: ['glúteo'], 'glúteo': ['pierna'], espalda: ['hombro'], pecho: ['brazos'] };
  var ZONAS = ['pierna', 'glúteo', 'espalda', 'pecho', 'hombro', 'brazos', 'abdomen'];

  var RESPUESTAS = [
    ['bien', 'Bien', ''],
    ['cansada', 'Cansada', 'Sin dolor, con poca energía.'],
    ['agujetas', 'Agujetas', 'Dolor muscular parejo de 1 a 3 días que mejora al moverte. Si hay hinchazón fuerte u orina oscura, ve a urgencias.'],
    ['tiempo', 'Poco tiempo', 'Unos 45 minutos.'],
    ['dolor', 'Dolor o enferma', 'Punzante, en articulación, con hinchazón u hormigueo, empezó entrenando o empeora; fiebre o malestar.']
  ];

  var TEXTO_DOLOR = 'Hoy no entrenes. Si hay dolor en el pecho, falta de aire, desmayo, pérdida de fuerza, hinchazón fuerte u orina oscura, ve a urgencias. Si no mejora, consulta.';

  function sumar(fecha, dias) { return Metas.sumarDias(fecha, dias); }
  function entre(a, b) { return L.numeroDeDia(b) - L.numeroDeDia(a); }
  function diaDe(fecha) { var p = fecha.split('-').map(Number); return L.diaDeSemana(new Date(p[0], p[1] - 1, p[2])); }
  // Sin código (rutina de ejemplo o escrita a mano) se reconoce por el nombre.
  function patron(x) { var e = R.porId(x.catalogoId || V.idDe(x.nombre)); return e ? e.patron : null; }

  // Las sesiones son los días de la rutina que tienen ejercicios.
  function sesiones(estado) {
    var lista = [];
    [0, 1, 2, 3, 4, 5, 6].forEach(function (dia) {
      var ejercicios = estado.rutina.filter(function (x) { return x.dia === dia; });
      if (!ejercicios.length) return;
      var zonas = [];
      ejercicios.forEach(function (x) {
        var z = ZONA_DE[patron(x)];
        if (z && z !== 'abdomen' && zonas.indexOf(z) === -1) zonas.push(z);
      });
      var secundarias = [];
      zonas.forEach(function (z) {
        (SECUNDARIAS[z] || []).forEach(function (s) { if (zonas.indexOf(s) === -1) secundarias.push(s); });
      });
      var plan = estado.plan ? estado.plan.dias.find(function (d) { return d.dia === dia; }) : null;
      lista.push({
        dia: dia, ejercicios: ejercicios, zonas: zonas, secundarias: secundarias,
        titulo: (plan ? plan.titulo : L.DIAS[dia]).replace(/\s*\+\s*Cardio$/i, ''), cardio: !!(plan && plan.cardio),
        series: ejercicios.reduce(function (t, x) { return t + x.series; }, 0)
      });
    });
    return lista;
  }

  // Qué sesiones se hicieron cada fecha, según los ejercicios registrados o la asistencia.
  function historial(estado, lista) {
    var porFecha = new Map();
    function de(fecha) {
      if (!porFecha.has(fecha)) porFecha.set(fecha, new Map());
      return porFecha.get(fecha);
    }
    var conRegistros = new Set();
    var sueltos = [];
    estado.entrenos.forEach(function (r) {
      if (r.soloPeso) return;
      conRegistros.add(r.fecha);
      var clave = L.claveEjercicio(r.ejercicio);
      var s = lista.find(function (x) { return x.ejercicios.some(function (e) { return e.id === r.ejercicioId; }); });
      if (!s) {
        var posibles = lista.filter(function (x) { return x.ejercicios.some(function (e) { return L.claveEjercicio(e.nombre) === clave; }); });
        if (posibles.length === 1) s = posibles[0];
        else { sueltos.push({ r: r, posibles: posibles }); return; }
      }
      de(r.fecha).set(s.dia, (de(r.fecha).get(s.dia) || 0) + r.series);
    });
    // Un ejercicio que está en dos días va a la sesión dominante de esa fecha.
    sueltos.forEach(function (x) {
      var dia = de(x.r.fecha);
      var dominante = Array.from(dia).sort(function (a, b) { return b[1] - a[1]; })[0];
      var destino = dominante ? dominante[0] : x.posibles.length ? x.posibles[0].dia : null;
      if (destino !== null) dia.set(destino, (dia.get(destino) || 0) + x.r.series);
    });
    // Asistencia sin ejercicios: cuenta lo que ella dijo que trabajó, nunca el día de la semana.
    Object.keys(estado.musculos || {}).forEach(function (f) {
      if (conRegistros.has(f)) return;
      lista.forEach(function (s) { if (estado.musculos[f].indexOf(s.zonas[0]) !== -1) de(f).set(s.dia, s.series); });
    });
    return porFecha;
  }

  function hecha(s, series) { return series >= Math.min(10, Math.ceil(s.series / 2)); }
  function cargada(series) { return series >= 6; }

  function edad(porFecha, s, hoy) {
    var ultimas = Array.from(porFecha).filter(function (p) { return p[0] < hoy && p[1].has(s.dia) && hecha(s, p[1].get(s.dia)); })
      .map(function (p) { return p[0]; }).sort();
    return ultimas.length ? entre(ultimas[ultimas.length - 1], hoy) : 999;
  }

  // El hueco largo más reciente y en qué semana de la vuelta se está.
  function vuelta(estado, hoy) {
    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f < hoy; }).sort().concat(hoy);
    for (var i = fechas.length - 1; i > 0; i--) {
      var n = entre(fechas[i - 1], fechas[i]);
      if (n < 8) continue;
      var semana = Math.floor(entre(fechas[i], hoy) / 7) + 1;
      var tabla = n < 14 ? [{ menos: 1 }] : n < 28 ? [{ factor: 0.8, maximo: 2 }, { factor: 0.9, maximo: 3 }]
        : [{ factor: 0.7, maximo: 2 }, { factor: 0.8, maximo: 3 }, { factor: 0.9 }];
      return tabla[semana - 1] ? Object.assign({ dias: n, hasta: fechas[i - 1] }, tabla[semana - 1]) : null;
    }
    return null;
  }

  function pesoHasta(estado, nombre, fecha) {
    var clave = L.claveEjercicio(nombre);
    var lista = estado.entrenos.filter(function (r) { return L.claveEjercicio(r.ejercicio) === clave && (!fecha || r.fecha <= fecha); });
    if (!lista.length) return null;
    var ultima = lista[lista.length - 1].fecha;
    return Math.max.apply(null, lista.filter(function (r) { return r.fecha === ultima; }).map(function (r) { return r.peso; }));
  }

  function reducir(peso, factor) {
    if (peso === null) return null;
    var r = Math.floor(peso * factor / 2.5) * 2.5;
    return r < 2.5 && peso >= 2.5 ? 2.5 : r;
  }

  // Primero uno de cada grupo y luego los demás, hasta 14 series.
  function versionCorta(lista) {
    var grupos = [], elegidos = [], total = 0;
    function series(x) { return Math.min(3, x.series); }
    lista.forEach(function (x) {
      var g = x.grupo || patron(x) || x.nombre;
      if (grupos.indexOf(g) === -1 && total + series(x) <= 14) { grupos.push(g); elegidos.push(x); total += series(x); }
    });
    var resto = lista.filter(function (x) { return elegidos.indexOf(x) === -1; });
    for (var i = 0; i < resto.length && total + series(resto[i]) <= 14; i++) { elegidos.push(resto[i]); total += series(resto[i]); }
    return lista.filter(function (x) { return elegidos.indexOf(x) !== -1; });
  }

  // Cambia lo que choque con una limitación por un sustituto permitido.
  function permitidos(lista, perfil) {
    var usados = lista.map(function (x) { return x.catalogoId; });
    return lista.map(function (x) {
      if (!x.catalogoId || !R.chocaCon(x.catalogoId, perfil)) return x;
      var otro = (Extras.sustitutos(x.catalogoId) || []).find(function (id) { return !R.chocaCon(id, perfil) && usados.indexOf(id) === -1; });
      if (!otro) return null;
      usados.push(otro);
      var e = R.porId(otro);
      return Object.assign({}, x, { catalogoId: otro, nombre: e.nombre, nota: undefined, unidad: e.unidad });
    }).filter(Boolean);
  }

  function descanso(texto, hecho) { return { tipo: 'descanso', texto: texto, hecho: hecho === undefined ? null : hecho }; }
  function unir(lista) { return lista.length < 2 ? lista.join('') : lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1]; }

  // Cuántos días seguidos y en la última semana lleva, antes de hoy.
  function carga(estado, hoy) {
    var gym = L.fechasDeGym(estado);
    var seguidos = 0;
    while (gym.has(sumar(hoy, -1 - seguidos))) seguidos += 1;
    var enSeis = [1, 2, 3, 4, 5, 6].filter(function (i) { return gym.has(sumar(hoy, -i)); }).length;
    return { seguidos: seguidos, enSeis: enSeis, mucha: seguidos >= 4 || enSeis >= 5 };
  }
  function esBaja(s) { return s.zonas.indexOf('pierna') !== -1 || s.zonas.indexOf('glúteo') !== -1; }
  // ¿Ayer se trabajó fuerte esa sesión (o la otra de pierna y glúteo)?
  function chocaConAyer(porFecha, lista, s, hoy) {
    var ayer = porFecha.get(sumar(hoy, -1)) || new Map();
    return lista.some(function (t) {
      return ayer.has(t.dia) && cargada(ayer.get(t.dia)) && (t.dia === s.dia || (esBaja(s) && esBaja(t)));
    });
  }

  // Para cuando quiere ir aunque tocara descansar: sus sesiones ordenadas, la mejor primero.
  function opciones(estado, perfil, hoy, respuesta) {
    hoy = hoy || L.fechaLocal();
    var lista = sesiones(estado);
    var porFecha = historial(estado, lista);
    var c = carga(estado, hoy);
    var posibles = lista.filter(function (s) { return permitidos(s.ejercicios, perfil).length >= 3; }).map(function (s) {
      var dias = edad(porFecha, s, hoy);
      var choca = chocaConAyer(porFecha, lista, s, hoy);
      return {
        dia: s.dia, titulo: s.titulo, dias: dias, choca: choca,
        razon: choca ? 'Ayer trabajaste esa zona: mejor otra'
          : dias === 999 ? 'Aún no la has registrado' : dias === 1 ? 'La hiciste ayer' : 'Hace ' + dias + ' días que no la haces'
      };
    });
    // Si ya dijo cómo llega, se prueba cada sesión con las mismas reglas que la aceptan o la rechazan.
    var aviso = null;
    if (respuesta) {
      var zonas = respuesta.respuesta === 'agujetas' ? respuesta.zonas || [respuesta.zona] : [];
      posibles.forEach(function (p) {
        var prueba = Object.assign({}, estado, { eleccion: { fecha: hoy, dia: p.dia } });
        var d = decidir(prueba, perfil, null, hoy, respuesta);
        if (d.tipo === 'entrenar') return;
        var s = lista.find(function (x) { return x.dia === p.dia; });
        var duele = zonas.some(function (z) { return s.zonas.indexOf(z) !== -1; });
        p.imposible = true;
        p.razon = zonas.indexOf('varias') !== -1 ? 'Hoy no: agujetas en todo el cuerpo'
          : duele ? 'Hoy no: tienes agujetas en esa zona' : 'Hoy no se puede';
        if (!duele) aviso = d.texto;
      });
    }
    var fuente = L.diaFuente(estado, diaDe(hoy), hoy);
    posibles.forEach(function (p) {
      p.deHoy = p.dia === fuente;
      p.nombreDia = L.DIAS[p.dia];
    });
    function primero(p) { return p.deHoy && p.dias >= 3 ? 1 : 0; }
    posibles.sort(function (a, b) { return !!a.imposible - !!b.imposible || a.choca - b.choca || primero(b) - primero(a) || b.dias - a.dias || a.dia - b.dia; });
    if (posibles.length && !posibles[0].choca && !posibles[0].imposible) posibles[0].recomendada = true;
    return { sesiones: posibles, aviso: aviso, seguidos: c.seguidos, enSeis: c.enSeis, mucha: c.mucha };
  }

  // respuesta: null (aún no se pregunta) o {respuesta, zona}
  // Devuelve {tipo: 'preguntar' | 'entrenar' | 'continuar' | 'descanso' | 'no', ...}
  function decidir(estado, perfil, pendiente, hoy, respuesta) {
    hoy = hoy || L.fechaLocal();
    var alerta = Salud.alerta(perfil, hoy);
    if (alerta && (alerta.total || estado.rutina.some(function (x) { return x.origen === 'sugerida'; }))) {
      return { tipo: 'no', texto: alerta.mensaje, salud: true };
    }
    if (Metas.enPausa(estado, hoy)) return { tipo: 'no', texto: 'Estás en pausa. Hoy no te propongo entrenar.', pausa: true };
    // Si hoy marcó dolor, no se entrena ni se continúa lo que estaba a medias.
    if (respuesta && respuesta.respuesta === 'dolor') return { tipo: 'no', texto: TEXTO_DOLOR };
    var dolores = (estado.chequeos || []).filter(function (c) { return c.respuesta === 'dolor' && c.fecha <= hoy && entre(c.fecha, hoy) <= 14; });
    if (dolores.length >= 2 && !(perfil && perfil.confirmado > dolores[dolores.length - 1].fecha)) {
      return { tipo: 'no', texto: 'Reportaste dolor o malestar varias veces. Consulta antes de volver y actualiza tu salud.', salud: true };
    }
    if (pendiente && pendiente.fecha === hoy) return { tipo: 'continuar', texto: 'Tienes un entrenamiento a medias.' };

    var entrenoHoy = estado.entrenos.some(function (r) { return r.fecha === hoy && !r.soloPeso; });
    // Si hoy escogió una sesión, eso manda sobre los descansos (no sobre dolor, pausa ni salud).
    var suya = estado.eleccion && estado.eleccion.fecha === hoy ? estado.eleccion.dia : null;
    if (!entrenoHoy && suya === null && (estado.descansos || []).indexOf(hoy) !== -1) {
      return Object.assign(descanso('Elegiste descansar. Tu rutina te espera.'), { elegido: true });
    }
    var cambio = L.cambioDeSemana(estado, hoy);
    if (!entrenoHoy && suya === null && cambio && diaDe(hoy) === cambio.libre) {
      return Object.assign(descanso('Es tu día libre: lo cambiaste por esta semana.'), { cambiado: true });
    }

    var lista = sesiones(estado);
    if (!lista.length) return descanso('Aún no tienes ejercicios en tu rutina.');
    var porFecha = historial(estado, lista);
    var deHoy = porFecha.get(hoy) || new Map();
    var registrosHoy = estado.entrenos.filter(function (r) { return r.fecha === hoy && !r.soloPeso; });
    var parcial = null;
    if (registrosHoy.length) {
      var lograda = lista.find(function (s) { return deHoy.has(s.dia) && hecha(s, deHoy.get(s.dia)); });
      if (lograda) return descanso('Hoy descansas. Ya entrenaste.', lograda.dia);
      parcial = lista.find(function (s) { return deHoy.has(s.dia); }) || null;
    }

    var c = carga(estado, hoy);
    var escogida = suya === null ? null : lista.find(function (s) { return s.dia === suya; }) || null;
    if (!parcial && !escogida && c.mucha) return descanso('Hoy descansas. Ya has entrenado suficientes días seguidos o esta semana.');

    function bloqueada(s) { return chocaConAyer(porFecha, lista, s, hoy); }
    var sinHistorial = !Array.from(porFecha.keys()).some(function (f) { return f < hoy; });
    var diaHoy = diaDe(hoy);
    // Qué dice su semana para hoy (con el cambio de día, si lo hizo).
    var fuenteHoy = L.diaFuente(estado, diaHoy, hoy);
    var delPlan = lista.find(function (s) { return s.dia === fuenteHoy; }) || null;
    if (!parcial && !escogida && !delPlan) {
      return Object.assign(descanso('Hoy descansas. Es tu día libre.'), { libre: true });
    }

    // Una sesión que con sus limitaciones queda casi vacía no se propone.
    var viables = lista.filter(function (s) { return permitidos(s.ejercicios, perfil).length >= 3; });
    if (!viables.length && !parcial) return descanso('Con lo que marcaste en tu salud no quedan ejercicios suficientes. Consulta antes de entrenar.');
    // Se explica por qué alguna sesión no aparece.
    var fuera = lista.filter(function (s) { return viables.indexOf(s) === -1; }).map(function (s) { return s.titulo; });
    var aviso = fuera.length ? 'Por lo que marcaste en salud no te propongo ' + unir(fuera) + '. Consúltalo.' : null;

    function elegir(excluidas) {
      var libres = viables.filter(function (s) { return excluidas.indexOf(s.dia) === -1; });
      // Lo de hoy en su semana va primero, salvo que lo acabe de hacer o choque con ayer.
      var hoyToca = delPlan && libres.indexOf(delPlan) !== -1 ? delPlan : null;
      if (hoyToca && edad(porFecha, hoyToca, hoy) >= 3 && !bloqueada(hoyToca)) {
        return { s: hoyToca, motivo: cambio && diaHoy === cambio.trabaja ? 'cambio' : 'plan' };
      }
      if (sinHistorial) {
        for (var i = 0; i < 7; i++) {
          var d = L.diaFuente(estado, (diaHoy + i) % 7, sumar(hoy, i));
          var s = libres.find(function (x) { return x.dia === d; });
          if (s) return { s: s, motivo: 'primero' };
        }
        return null;
      }
      var pendientes = libres.filter(function (s) { return edad(porFecha, s, hoy) >= 5; });
      var candidatas = pendientes.filter(function (s) { return !bloqueada(s); });
      if (!candidatas.length) return null;
      candidatas.sort(function (a, b) { return edad(porFecha, b, hoy) - edad(porFecha, a, hoy) || a.dia - b.dia; });
      return { s: candidatas[0], motivo: pendientes.length > candidatas.length ? 'bloqueo' : 'rotacion' };
    }

    var eleccion = parcial ? { s: parcial, motivo: 'rotacion' }
      : escogida && viables.indexOf(escogida) !== -1 ? { s: escogida, motivo: 'tuya' } : elegir([]);
    if (!eleccion) return descanso('Hoy descansas. Tus músculos necesitan recuperarse.');
    if (!respuesta) return { tipo: 'preguntar', sesion: eleccion.s, aviso: aviso };

    var r = respuesta.respuesta;
    var sinAbdomen = false, agujetas = null, ignorar = false;
    if (r === 'agujetas') {
      var zonas = respuesta.zonas || [respuesta.zona];
      if (zonas.indexOf('varias') !== -1) return descanso('Hoy descansas. Tus músculos necesitan recuperarse.');
      sinAbdomen = zonas.indexOf('abdomen') !== -1;
      var musculos = zonas.filter(function (z) { return z !== 'abdomen'; });
      // Si ese músculo no se trabaja hace más de 4 días, ya no parecen agujetas.
      for (var m = 0; m < musculos.length; m++) {
        var zona = musculos[m];
        var usos = Array.from(porFecha).filter(function (p) {
          return p[0] < hoy && lista.some(function (s) {
            return p[1].has(s.dia) && cargada(p[1].get(s.dia)) && (s.zonas.indexOf(zona) !== -1 || s.secundarias.indexOf(zona) !== -1);
          });
        }).map(function (p) { return p[0]; })
          .concat(Object.keys(estado.musculos || {}).filter(function (f) { return f < hoy && estado.musculos[f].indexOf(zona) !== -1; }))
          .sort();
        var dias = usos.length ? entre(usos[usos.length - 1], hoy) : 0;
        if (dias > 4) {
          // Si ella misma escogió esa sesión, manda lo que escogió: no eran agujetas.
          if (escogida && escogida.zonas.indexOf(zona) !== -1) { ignorar = true; break; }
          // No es un bloqueo: la respuesta no cuadra con su historial y se le aclara.
          return { tipo: 'aclarar', zona: zona, dias: dias, texto: 'Dijiste agujetas en ' + zona + ', pero no la trabajas hace ' + dias +
            ' días, así que no parecen agujetas. Si querías entrenarla, toca "Quiero entrenar otra cosa". Si te duele algo, hoy no entrenes y consulta si no mejora.' };
        }
      }
      if (ignorar) r = 'bien';
      else {
      var conZona = lista.filter(function (s) { return musculos.some(function (z) { return s.zonas.indexOf(z) !== -1; }); })
        .map(function (s) { return s.dia; });
      var cambia = conZona.indexOf(eleccion.s.dia) !== -1;
      if (cambia && eleccion.motivo === 'tuya') {
        return descanso('Tienes agujetas en ' + unir(musculos) + '. Escoge otra sesión o descansa.');
      }
      if (cambia) {
        eleccion = elegir(conZona);
        if (!eleccion) return descanso('Hoy descansas. Dejamos recuperar: ' + unir(musculos) + '.');
      }
      if (cambia) agujetas = { zona: unir(zonas), cambia: true };
      else if (sinAbdomen) agujetas = { zona: 'abdomen', cambia: true };
      else agujetas = { zona: unir(zonas), cambia: false };
      }
    }

    var s = eleccion.s;
    var reciente = (estado.chequeos || []).some(function (c) { return c.respuesta === 'dolor' && c.fecha < hoy && entre(c.fecha, hoy) <= 7; });
    // Si escogió ir cuando tocaba descansar, va suave.
    var exigida = eleccion.motivo === 'tuya' && (c.mucha || bloqueada(s));
    var cansada = r === 'cansada' || reciente || exigida;
    var regreso = vuelta(estado, hoy);
    var corta = r === 'tiempo';

    var elegidos = permitidos(s.ejercicios, perfil);
    if (sinAbdomen) elegidos = elegidos.filter(function (x) { return ZONA_DE[patron(x)] !== 'abdomen'; });
    if (parcial) {
      var hechos = new Set(registrosHoy.map(function (x) { return L.claveEjercicio(x.ejercicio); }));
      elegidos = elegidos.filter(function (x) { return !hechos.has(L.claveEjercicio(x.nombre)); });
      if (!elegidos.length) return descanso('Hoy descansas. Ya entrenaste.', parcial.dia);
    } else if (elegidos.length < 3) {
      return descanso('Con lo que marcaste no quedan ejercicios suficientes. Consulta antes de entrenar.');
    }
    if (corta) elegidos = versionCorta(elegidos);

    var ejercicios = elegidos.map(function (x) {
      var series = S.seriesDe(estado, x, hoy);
      if (cansada) series = Math.max(Math.min(2, series), series - 1);
      if (regreso && regreso.menos) series = Math.min(series, Math.max(Math.min(2, x.series), x.series - regreso.menos));
      if (regreso && regreso.maximo) series = Math.min(series, regreso.maximo);
      if (corta) series = Math.min(series, 3);
      var factor = Math.min(cansada ? 0.9 : 1, regreso && regreso.factor ? regreso.factor : 1);
      var peso = factor < 1 ? reducir(pesoHasta(estado, x.nombre, regreso && regreso.factor ? regreso.hasta : null), factor) : null;
      return { ejercicio: x, series: series, peso: peso };
    });

    var lunes = sumar(hoy, -diaHoy);
    var conCardio = (estado.cardios || []).some(function (c) { return c.fecha >= lunes && c.fecha <= hoy; });
    var cardio = !corta && !conCardio && lista.some(function (x) { return x.cardio; }) && (s.cardio || diaHoy >= 5)
      ? (cansada || regreso ? 20 : 25) : null;

    var t = s.titulo, texto;
    if (corta) texto = 'Hoy: ' + t + ' corta. Va lo principal.';
    else if (regreso) texto = 'Hoy: ' + t + ', más suave. Vuelves tras ' + regreso.dias + ' días.';
    else if (r === 'cansada') texto = 'Hoy: ' + t + ', más suave por tu cansancio.';
    else if (reciente) texto = 'Hoy: ' + t + ', más suave porque reportaste dolor hace poco.';
    else if (exigida) {
      texto = 'Hoy: ' + t + ', más suave porque ' + (c.mucha ? 'llevas varios días entrenando.' : 'ayer trabajaste esa zona.');
    } else if (eleccion.motivo === 'tuya') texto = 'Hoy: ' + t + '. La escogiste tú.';
    else if (agujetas) {
      texto = agujetas.cambia ? 'Hoy: ' + t + '. Dejamos descansar ' + agujetas.zona + '.'
        : 'Hoy: ' + t + '. Tus agujetas de ' + agujetas.zona + ' no frenan esta sesión.';
    } else if (eleccion.motivo === 'bloqueo') {
      var ayerZonas = M.delDia(estado, sumar(hoy, -1)).zonas.filter(function (z) { return z !== 'cardio' && z !== 'abdomen'; });
      var baja = ayerZonas.indexOf('pierna') !== -1 || ayerZonas.indexOf('glúteo') !== -1;
      texto = 'Hoy: ' + t + '. ' + (ayerZonas.length ? 'Ayer entrenaste ' + unir(ayerZonas.map(function (z) { return z.toLowerCase(); })) + '. ' : '') +
        (baja || !ayerZonas.length ? 'Pierna y glúteo necesitan un día entre sí.' : 'Esa zona descansa hoy.');
    }
    else if (eleccion.motivo === 'cambio') texto = 'Hoy: ' + t + '. Es el día que moviste esta semana.';
    else if (eleccion.motivo === 'plan') texto = 'Hoy: ' + t + '. Es la de tu semana.';
    else if (eleccion.motivo === 'primero') texto = 'Hoy: ' + t + '. Empezamos según tu semana.';
    else texto = 'Hoy: ' + t + '. Es lo pendiente desde hace más tiempo.';

    // La tarjeta ya muestra el nombre de la sesión: aquí va solo el motivo.
    var razon = texto.slice(('Hoy: ' + t).length).replace(/^ corta\./, 'Sesión corta.').replace(/^[.,]\s*/, '');
    razon = razon.charAt(0).toUpperCase() + razon.slice(1);

    return {
      tipo: 'entrenar', dia: s.dia, titulo: t, texto: texto, razon: razon, aviso: aviso, suya: eleccion.motivo === 'tuya', ejercicios: ejercicios, cardio: cardio,
      suave: !!(cansada || regreso), empieza: ejercicios[0].ejercicio.grupo || s.zonas[0] || t
    };
  }

  var api = { RESPUESTAS: RESPUESTAS, ZONAS: ZONAS, sesiones: sesiones, historial: historial, vuelta: vuelta, opciones: opciones, decidir: decidir };
  if (enNode) module.exports = api;
  else raiz.Decidir = api;
})(this);
