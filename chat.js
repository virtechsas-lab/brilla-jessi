// chat.js — Prepara los datos que acompañan una pregunta y responde gratis (sin
// inteligencia artificial) las consultas básicas. No toca la pantalla.
(function (raiz) {
  'use strict';

  var enNode = typeof require === 'function' && typeof module !== 'undefined';
  var L = enNode ? require('./logica.js') : raiz.Logica;
  var R = enNode ? require('./rutinas.js') : raiz.Rutinas;
  var Salud = enNode ? require('./salud.js') : raiz.Salud;
  var M = enNode ? require('./musculos.js') : raiz.Musculos;
  var D = enNode ? require('./decidir.js') : raiz.Decidir;
  var N = enNode ? require('./nutricion.js') : raiz.Nutricion;
  var Metas = enNode ? require('./metas.js') : raiz.Metas;
  var Menu = enNode ? require('./menu.js') : raiz.Menu;
  var Calentamiento = enNode ? require('./calentamiento.js') : raiz.Calentamiento;
  var Estiramientos = enNode ? require('./estiramientos.js') : raiz.Estiramientos;
  var Extras = enNode ? require('./ejercicios-extra.js') : raiz.Extras;

  function sufijo(unidad) { return unidad === 's' ? ' s' : ''; }

  function chequeoDe(estado, hoy) {
    return (estado.chequeos || []).find(function (c) { return c.fecha === hoy; }) || null;
  }

  function decisionDeHoy(estado, perfil, hoy) {
    return D.decidir(estado, perfil, null, hoy, chequeoDe(estado, hoy));
  }

  // reservado: no ha permitido enviar datos de salud, así que no se dice el motivo.
  function textoDeHoy(estado, perfil, hoy, reservado) {
    var d = decisionDeHoy(estado, perfil, hoy);
    if (reservado && (d.tipo === 'no' || /salud/i.test(d.texto || ''))) {
      return 'La app indica que hoy no se entrene. No propongas entrenar hoy.';
    }
    if (d.tipo === 'preguntar') return 'Hoy te toca ' + d.sesion.titulo + '. Responde en Rutina cómo llegas y te ajusto la sesión.';
    if (d.tipo === 'entrenar') {
      return 'Hoy te toca ' + d.titulo + '. ' + d.razon + '\n' + d.ejercicios.map(function (x) {
        return '• ' + x.ejercicio.nombre + ': ' + x.series + ' × ' + x.ejercicio.reps + sufijo(x.ejercicio.unidad) +
          (x.peso !== null && x.peso !== undefined ? ' con ' + x.peso + ' kg' : '');
      }).join('\n') + (d.cardio ? '\n• Al final: ' + d.cardio + ' min de cardio' : '');
    }
    return d.texto;
  }

  function textoDeSemana(estado, hoy) {
    var p = hoy.split('-').map(Number);
    var posicion = L.diaDeSemana(new Date(p[0], p[1] - 1, p[2]));
    return L.DIAS.map(function (nombre, i) {
      var fecha = L.fechaLocal(new Date(p[0], p[1] - 1, p[2] - posicion + i));
      var fuente = L.diaFuente(estado, i, fecha);
      var lista = estado.rutina.filter(function (x) { return x.dia === fuente; });
      var plan = estado.plan ? estado.plan.dias.find(function (d) { return d.dia === fuente; }) : null;
      return '• ' + nombre + ': ' + (lista.length ? (plan ? plan.titulo : lista[0].grupo || 'entreno') + ' (' + lista.length + ' ejercicios)' : 'libre');
    }).join('\n');
  }

  function textoDelMes(estado, hoy) {
    var r = M.resumenMes(estado, hoy.slice(0, 7));
    if (!r.total) return 'Este mes todavía no hay días registrados.';
    return 'Este mes fuiste ' + r.total + (r.total === 1 ? ' día' : ' días') + '.\n' +
      r.zonas.map(function (z) { return '• ' + M.nombre(z.zona) + ': ' + z.dias.length + (z.dias.length === 1 ? ' día' : ' días'); }).join('\n') +
      (r.sinAnotar ? '\nHay ' + r.sinAnotar + ' sin músculo anotado.' : '');
  }

  function textoDeFaltantes(estado, hoy) {
    var r = M.resumenMes(estado, hoy.slice(0, 7));
    if (!r.zonas.length) return 'Aún no hay músculos anotados este mes.';
    var menos = r.zonas.filter(function (z) { return z.zona !== 'cardio'; }).slice(-1)[0];
    return (r.faltan.length ? 'Este mes no has trabajado: ' + r.faltan.map(M.nombre).join(', ') + '.'
      : 'Este mes ya trabajaste todos los músculos.') +
      (menos ? '\nEl que menos llevas de los trabajados: ' + M.nombre(menos.zona) + ' (' + menos.dias.length + ').' : '');
  }

  // Preguntas que la app responde sola, sin costo.
  var GRATIS = [
    ['hoy', '¿Qué me toca hoy?'], ['semana', 'Mi semana'], ['mes', '¿Cómo voy este mes?'], ['faltan', '¿Qué me falta trabajar?']
  ];
  function responderGratis(clave, estado, perfil, hoy) {
    hoy = hoy || L.fechaLocal();
    if (clave === 'hoy') return textoDeHoy(estado, perfil, hoy);
    if (clave === 'semana') return textoDeSemana(estado, hoy);
    if (clave === 'mes') return textoDelMes(estado, hoy);
    return textoDeFaltantes(estado, hoy);
  }

  function sinTildes(t) { return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // Cómo se escribe en el celular: "q me toca oy" es "que me toca hoy".
  function normalizar(t) {
    return sinTildes(t).replace(/([a-z])\1{2,}/g, '$1').replace(/\b(q|ke|qe|k)\b/g, 'que').replace(/\boy\b/g, 'hoy')
      .replace(/\bago\b/g, 'hago').replace(/\b(xq|pq)\b/g, 'porque').replace(/\bhip ?(trust|trush|thrus|trus)\b/g, 'hip thrust')
      .replace(/\byogurt\b|\byoghurt\b/g, 'yogur').replace(/\s+/g, ' ').trim();
  }

  // ---------- Urgencias ----------
  var SINTOMA_PECHO = /dolor|duele|duelen|doliendo|dolio|chuzon|chuzo|punzad|punzon|pinchazo|presion|opresion|opreso|oprimid|apreton|aprieta|apretad|apretando|cerrado|ardor|arde|quema|peso encima|molestia/;
  // "Press de pecho" o "hago pecho" hablan del entrenamiento, no de un síntoma.
  var PECHO_DE_GIMNASIO = /(press|aperturas?|ejercicios?|dia|rutina|series|fondos|maquina|jalon|entreno)( inclinado| plano| declinado)? (de |para |al |el )?pecho|(hago|hice|haciendo|entreno|entrenar|entrenando|entrene|toca|trabajo|trabaje) (el )?pecho/g;
  var OTRAS_URGENCIAS = new RegExp([
    '(?:falta|faltando|quedo sin|estoy sin|me quede sin) (?:\\w+ ){0,2}?(?:aire|are|ayre|aigre)\\b', 'no puedo respirar', 'no respiro',
    'cuesta (?:\\w+ )?respirar', 'me ahogo', 'ahogando', 'asfix', 'desma(?:y|ll)', 'me desvanec', 'perdi el conocimiento',
    'orin\\w* (?:\\w+ ){0,2}?(?:oscur|cafe|roja|coca)', 'perd\\w* (?:la )?(?:fuerza|sensibilidad)',
    'no (?:me )?siento (?:la|el|las|los|mi|mis|media|medio) (?:mano|brazo|pierna|pie|cara|dedos|lado|cuerpo)',
    'se me durmio (?:la cara|el lado|medio)', 'no puedo mover (?:la|el|las|los|mi|mis) ',
    // Señales de alarma de un derrame o un infarto: cara, un lado del cuerpo, fuerza, vista.
    '\\b(?:cara|rostro|boca) (?!de )(?:\\w+ ){0,3}?(?:dormid|adormec|entumec|caid|torc|tuerc|paraliz|chuec)',
    '(?:durmio|durmiendo|duerme|dormid[ao]|adormec\\w*|entumec\\w*|cayo|torcio|tuerce|paraliz\\w*|hormigue\\w*) (?:\\w+ ){0,3}?(?:cara|rostro|boca)\\b(?! (?:abajo|arriba))',
    '(?:medi[oa] (?:cuerpo|lado|cara)|\\b(?:un|el|mi|todo el) lado(?: izquierdo| derecho)?(?: del cuerpo| de la cara)?) (?:\\w+ )?(?:dormid|adormec|entumec|caid|paraliz)',
    '(?:durmio|duerme|dormid[ao]|adormec\\w*|entumec\\w*|paraliz\\w*|cayo) (?:\\w+ )?(?:un|el|mi|todo el|medio) (?:lado|cuerpo)\\b',
    'debilidad (?:\\w+ ){0,2}?(?:un lado|medio cuerpo|(?:un|el|mi|una|la) (?:brazo|pierna|mano))\\b', 'se (?:me|le) fue la fuerza',
    '(?:dio|dando|da|dar|tengo|tuve|tiene|tuvo) (?:un |una )?(?:pre ?infarto|infarto|derrame(?! (?:articular|de liquido|en (?:la|el|mi) (?:rodilla|tobillo)))|ataque al corazon|convulsi|trombosis)', '^(?:un |una )?(?:infarto|derrame|convulsi)',
    'no (?:veo|ve) (?:\\w+ )?(?:por|de) un ojo', 'vista (?:de|en) un ojo', '\\bveo doble', 'perdi la vista', 'peor dolor de cabeza', '(?:labios|boca) (?:\\w+ )?(?:morad|azul)'
  ].join('|'));
  // No poder hablar es una alarma; quedarse sin aire para hablar mientras corre, no.
  var SIN_HABLA = new RegExp([
    'no (?:puedo|puede|pude|logro|logra) (?:casi |bien )?(?:hablar|pronunciar)\\b', '(?:me|le) cuesta (?:mucho )?hablar\\b', 'no (?:me|le) salen las palabras',
    '\\bhabl(?:o|a|ando) (?:muy |todo )?(?:enred|raro|trabad|arrastr)', '(?:traba|enreda|durmio|duerme) la lengua', 'arrastr\\w* las palabras'
  ].join('|'));
  var HABLA_NORMAL = /\bcorr(?:o|er|iendo)|trot|cardio|\bcinta|caminadora|entrenador|ingles|(?:hablar|cuesta hablar) (?:con|de|en publico|hoy)\b/;
  // Un brazo dormido o que duele puede ser del entreno o una alarma: se dice cómo distinguirlo.
  var BRAZO_DORMIDO = /(?:durmio|duerme|durmiendo|dormid[ao]|adormec\w*|entumec\w*|hormigue\w*) (?:\w+ ){0,3}?(?:brazo|mano)\b|(?:brazo|mano) (?:\w+ ){0,2}?(?:dormid|adormec|entumec)/;
  var BRAZO_DUELE = /(?:dolor|duele|dule|doliendo|dolio|punzad\w*) (?:\w+ ){0,3}?brazo\b/;
  function brazo(q) {
    q = q.replace(PREVENIR, ' ');
    var alarma = BRAZO_DORMIDO.test(q) || (BRAZO_DUELE.test(q) && /brazo izquierdo/.test(q));
    if (/agujetas/.test(q) || !(alarma || BRAZO_DUELE.test(q))) return null;
    return respuesta('Para y fíjate cómo empezó.\n' +
      '• Llama al 123 ya si fue de repente y sin haber trabajado ese brazo, si perdiste fuerza, o si también sientes la cara dormida o caída, te cuesta hablar, te duele el pecho o te falta el aire.\n' +
      '• Si viene del entreno, hoy no lo trabajes. Anótalo en Rutina con "Dolor o enferma" y consulta si no mejora.',
      { urgente: alarma, acciones: [llamar('123'), boton('Anotarlo en Rutina', 'rutina')] });
  }
  function esUrgente(q) {
    q = q.replace(/\b(?:pexo|pehco|pecjo|peccho|petcho|pcho|pechp)\b/g, 'pecho').replace(/\b(?:dule|duel|deule)\b/g, 'duele').replace(/\brr/g, 'r');
    var sinGimnasio = q.replace(PECHO_DE_GIMNASIO, ' ');
    var pecho = /pecho/.test(sinGimnasio) && SINTOMA_PECHO.test(sinGimnasio) && !/agujetas/.test(q);
    return pecho || OTRAS_URGENCIAS.test(q) || (SIN_HABLA.test(q) && !HABLA_NORMAL.test(q));
  }

  // ---------- Crisis emocional ----------
  // Línea 106: nacional, según minsalud.gov.co (consultado en diciembre de 2026).
  // Va antes que todo lo demás. Ante la duda, mejor mostrar ayuda de más que de menos.
  var AYUDA = 'la línea 106 (salud mental: gratis, confidencial, 24 horas)';
  // "Me muero de la risa", "matarme entrenando" o "sin hacerme daño" no hablan de una crisis.
  var EXAGERACION = new RegExp([
    'mori(?:r|rme|r me) de (?:la |el |las |los )?(?:risa|hambre|sed|sueno|calor|frio|pena|verguenza)',
    'mata(?:r|rme) (?:entrenando|haciendo|de (?:la )?risa|a (?:entrenar|hacer)|en (?:el |la )?(?:gym|gimnasio|entreno|rutina|prensa|maquina))',
    '(?:sin|evitar|para no|no quiero|no me quiero|miedo (?:de|a)) (?:hacer(?:me)? dano|lastimar(?:me)?|cortar(?:me)?)',
    'quiero (?:cortarme|cortar me) (?:el |las |un poco (?:el )?)?(?:pelo|cabello|unas)',
    '\\b(?:rutina|entreno|ejercicio|cardio) (?:me )?(?:quiere|va a) matar(?:me)?\\b'
  ].join('|'), 'g');
  var PELIGRO = new RegExp([
    'suicid(?!e\\b|ios\\b)', 'suisid', '(?:quitar|quitarme|quito|quitarse) la vida', 'acabar con (?:mi|su) vida', 'acabar con todo\\b(?! (?:el|la|lo|los|las)\\b)',
    '(?:quiero|quisiera|quiere|ganas de|deseo|desearia|prefiero|preferiria|pienso en|pensando en|pensado en|voy a|va a) (?:morir|matar)(?:me|se)\\b',
    '(?:quiero|quisiera|ganas de|deseo|desearia|prefiero|preferiria) (?:morir\\b|estar muert)', '(?:me|se) (?:quiero|quiere|quisiera|voy a|va a) (?:morir|matar)\\b',
    '(?:no|sin) (?:quiero|quiere|quisiera|ganas de|deseo) (?:seguir )?(?:viv(?:ir|iendo|a|o)\\b|estar viv|existir)', '(?:no tengo|sin) (?:mas )?ganas de vivir',
    'cansad[ao] de (?:vivir|la vida|mi vida|estar viva)', 'no (?:vale la pena|tiene sentido) (?:seguir )?(?:viv|mi vida|la vida)', 'vida (?:ya )?no (?:tiene sentido|vale)',
    '(?:mejor|estaria|estar) (?:mejor )?muerta', 'mejor sin mi\\b', 'ojala (?:me muriera|no despertara|estuviera muerta)', 'dormir(?:me)? y no despertar',
    'dejar de existir', '(?:ir|irme|voy) de este mundo', 'para que (?:seguir|sigo) viv', '(?:me corto|me corte|cortarme) (?:los brazos|las munecas|las piernas) (?:para|cuando|porque)', '(?:me corto|cortarme) (?:los brazos|las munecas)',
    '(?:quiero|quisiera) desaparecer', 'autolesi', 'autoles', 'sobredosis',
    '(?:quiero|quisiera|ganas de|pienso en|pensando en|pensado en|necesito) (?:hacerme dano|lastimarme|cortarme)', 'me quiero (?:hacer dano|lastimar|cortar)\\b',
    '(?:me hago|me hice|me he hecho|se hace) dano a proposito', '(?:me|se) (?:corto|corte|corta|cortado) (?:las venas|a proposito)', 'cortar(?:me|se) las venas',
    '(?:me tome|tomarme|me voy a tomar|se tomo) (?:\\w+ ){0,3}?(?:pastillas|pepas|veneno)'
  ].join('|'));
  var ANGUSTIA = new RegExp([
    'crisis (?:emocional|nerviosa|de (?:ansiedad|panico|nervios|llanto|angustia))', '(?:estoy|entre|entrando|tengo una|tuve una) (?:en )?crisis\\b',
    'ataques? de (?:panico|ansiedad|nervios)', '(?:no paro|no puedo parar|no puedo dejar|no dejo) de llorar', '(?:ganas de|quiero|solo quiero) llorar', '\\bllorando\\b',
    '(?:tengo|siento|me da|me dio|con) (?:mucha |tanta |una )?(?:ansiedad|angustia)(?! (?:de|por) (?:com|dulc|algo dulc|azucar|chocolate))',
    '(?:estoy|me siento|ando|sigo) (?:\\w+ )?(?:triste|deprimid[ao]|desesperad[ao]|angustiad[ao]|destrozad[ao]|hundid[ao]|vaci[ao]|sin esperanza|inutil)',
    'me siento (?:muy |tan |completamente )?sola\\b', '(?:tengo|con) depresion', 'cansada de todo', 'odio mi vida', 'me odio',
    'no (?:puedo|aguanto|doy) mas (?:con )?(?:todo|esto|la vida|mi vida|esta vida)\\b', 'nadie me quiere\\b(?! (?:ver|decir|ensen))', 'no le importo a nadie', '^(?:ya )?no (?:puedo|aguanto|doy) mas[ .!]*$'
  ].join('|'));
  function crisis(q) {
    var t = q.replace(/\b(?:kiero|qiero|qero|kero|quero)\b/g, 'quiero').replace(EXAGERACION, ' ');
    if (PELIGRO.test(t)) {
      return respuesta('Gracias por contarlo. Esto importa mucho más que el entreno, y no hay que pasarlo sola.\n' +
        '• Si hay peligro ahora, o ya hubo una herida o se tomó algo: llama al 123 o ve a urgencias.\n' +
        '• Para hablar con alguien ya: ' + AYUDA + '.\n' +
        '• Busca a una persona de confianza y pídele que se quede contigo. Aleja lo que pueda hacer daño.\n' +
        'Si es por otra persona, no la dejes sola y llama tú.', { urgente: true, sinIA: true, acciones: [llamar('123'), llamar('106')] });
    }
    if (ANGUSTIA.test(t)) {
      return respuesta('Siento que estés pasando por esto. Hoy no tienes que entrenar ni cumplir con nada.\n' +
        '• Respira lento: toma aire en 4 segundos y suéltalo en 6, varias veces.\n' +
        '• Habla con alguien de confianza o con ' + AYUDA + '.\n' +
        '• Si piensas en hacerte daño, o te falta el aire o te duele el pecho, llama al 123.',
        { sinIA: true, acciones: [llamar('106'), llamar('123'), boton('Hoy quiero descansar', 'descansar')] });
    }
    return null;
  }

  // ---------- Sangrado ----------
  // Donar, exámenes o "sudar sangre" no son un sangrado; "ya no sangro" tampoco.
  var SANGRE_AJENA = new RegExp([
    '(?:done|donar|donacion de|dono|done la) sangre', '(?:examen|examenes|prueba|analisis|tipo|grupo|banco|flujo|circulacion|presion) (?:de |en )?(?:la )?sangre',
    '(?:azucar|glucosa|colesterol|oxigeno|hierro) en (?:la )?sangre', 'sud\\w+ sangre', 'mala sangre',
    '\\bno (?:me |he |estoy |tengo |hay |hubo |tuve |veo |es |vuelto a )*(?:sangr\\w*|hemorragia)', '\\bsin (?:sangr\\w*|hemorragia)', 'dejo de sangrar'
  ].join('|'), 'g');
  var SANGRA = /\bsangr(?!ia)|hemorragi|desangr|(?:me corte|cortada|herida) (?:\w+ ){0,4}?no (?:me |se |le )*(?:para|deja)\b/;
  var SANGRADO_GRAVE = new RegExp([
    'desangr', 'hemorragi', '(?:no|sin) (?:me |se |le |he |ha )*(?:para|paro|deja|dejo|dejado|parar|detiene|corta|quita)\\b', 'much[ao]s? sangr|sangr\\w* (?:muchisimo|a chorros|demasiado)', 'chorro',
    '(?:sangr\\w*|herida|cortada) (?:\\w+ ){0,3}?mucho', 'demasiada sangre', '(?:vomit|tos|tosi|escup)\\w* (?:\\w+ ){0,2}?sangre',
    'sangr\\w* (?:\\w+ ){0,3}?(?:orina|popo|heces|recto|ano|oido|vomito|cabeza|ojo)\\b', '(?:orin|popo|heces|cabeza|oido)\\w* (?:\\w+ ){0,4}?sangr',
    'embaraz', 'cort\\w* profund|herida (?:\\w+ )?(?:profunda|abierta)'
  ].join('|'));
  var REGLA = /menstru|periodo|\bregla\b|toallas?\b|tampon|\bcopa\b|coagulo|vaginal|manch/;
  function sangrado(q) {
    var t = q.replace(/\bsngr/g, 'sangr').replace(/hemor+agia/g, 'hemorragia').replace(SANGRE_AJENA, ' ');
    var sangra = SANGRA.test(t);
    var regla = REGLA.test(t) && !/toalla (?:del gym|para el sudor)/.test(t);
    var empapa = /empap|llen/.test(t) && /toallas?\b|tampon|\bcopa\b/.test(t) && /hora|minuto|rato/.test(t);
    var conRiesgo = /embaraz/.test(t) && sangra;
    if (regla && !conRiesgo) {
      if (empapa || (/much|demasiad/.test(t) && /mare|desmay|debil/.test(t)) || (sangra && /much|no (?:me |se )?para|demasiad|coagulo|hemorragi|desangr/.test(t))) {
        return respuesta('Un sangrado así hay que revisarlo. Hoy no entrenes.\n' +
          '• Ve a urgencias o llama al 123 si llenas una toalla o más cada hora por varias horas, te mareas, te desmayas, te sientes muy débil o podrías estar en embarazo.\n' +
          '• Si no llega a tanto, pide cita médica pronto y anota cuántas toallas usas.', { urgente: true, acciones: [llamar('123')] });
      }
      return null; // la regla normal no es una alarma: sigue como una pregunta cualquiera
    }
    if (!sangra) return null;
    if (SANGRADO_GRAVE.test(t)) {
      return respuesta('Detente: ese sangrado necesita atención ya. Llama al 123 o ve a urgencias.\n' +
        'Si es una herida, presiona fuerte con una tela limpia, sin levantarla para mirar, hasta que te atiendan.', { urgente: true, acciones: [llamar('123')] });
    }
    if (/nariz/.test(t)) {
      return respuesta('Para de entrenar. Siéntate, inclina la cabeza hacia adelante (no hacia atrás) y aprieta la parte blanda de la nariz 10 a 15 minutos seguidos, respirando por la boca.\n' +
        'Ve a urgencias si no para en 30 minutos, es muy abundante, fue por un golpe o te mareas. Si te pasa seguido, consulta.', { acciones: [llamar('123'), boton('Ir a Rutina', 'rutina')] });
    }
    return respuesta('Para un momento. Lava la herida con agua limpia, presiona con una gasa o tela limpia unos 10 minutos y cúbrela antes de tocar los equipos.\n' +
      'Ve a urgencias o llama al 123 si no para, es profunda, sale mucha sangre o te mareas. Si no viene de una herida, consulta a un médico.',
      { acciones: [llamar('123'), boton('Ir a Rutina', 'rutina')] });
  }

  var DOLOR = /\bduele|\bdolor|\bdolio|lesion|lastim|hincha|hormigueo|fiebre|enferm|gripa|\bgripe|maread|mareo|punzad|chuz/;
  var PREVENIR = /(sin|para no|evitar|evito|prevenir|prevengo) (\w+ ){0,2}?(lastim\w*|lesion\w*|dolor|dano|enferm\w*)( (la|el|las|los) \w+)?/g;
  var CANSANCIO = /cansad|agotad|mamad|sin energia|poca energia|mucho sueno|dormi (poco|mal)|no dormi/;
  // Pide una explicación o criterio: eso sí se le pregunta a la inteligencia artificial.
  var RAZONAR = /por que|porque|consejo|recomiend|conviene|\bmejor|compar|proteina|creatina|suplement|alergi|estresad|embaraz|menstrua|periodo|\bregla\b|\bplan\b|\barma|disena/;
  var DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

  function sumarDias(fecha, n) {
    var p = fecha.split('-').map(Number);
    return L.fechaLocal(new Date(p[0], p[1] - 1, p[2] + n));
  }
  function diaDe(fecha) { var p = fecha.split('-').map(Number); return L.diaDeSemana(new Date(p[0], p[1] - 1, p[2])); }
  function diaPedido(q, hoy) {
    var nombrado = DIAS.findIndex(function (d) { return q.indexOf(d) !== -1; });
    if (nombrado !== -1) return nombrado;
    return /\bmanana\b/.test(q) ? diaDe(sumarDias(hoy, 1)) : diaDe(hoy);
  }

  function textoDelDia(estado, dia, hoy) {
    var fecha = sumarDias(hoy, dia - diaDe(hoy));
    var fuente = L.diaFuente(estado, dia, fecha);
    var lista = estado.rutina.filter(function (x) { return x.dia === fuente; });
    if (!lista.length) return L.DIAS[dia] + ' es día libre.';
    return L.DIAS[dia] + ':\n' + lista.map(function (x) { return '• ' + x.nombre + ': ' + x.series + ' × ' + x.reps + sufijo(x.unidad); }).join('\n');
  }

  function textoDePesos(estado, q) {
    var palabras = q.split(/\W+/).filter(function (w) { return w.length >= 4; });
    var vistos = {};
    var halladas = estado.entrenos.slice().reverse().filter(function (r) {
      var nombre = sinTildes(r.ejercicio);
      if (vistos[nombre] || !palabras.some(function (w) { return nombre.indexOf(w) !== -1; })) return false;
      vistos[nombre] = true;
      return true;
    }).slice(0, 5);
    if (!halladas.length) return null;
    return 'Lo último que registraste:\n' + halladas.map(function (r) {
      return '• ' + r.ejercicio + ': ' + r.peso + ' kg' + (r.soloPeso ? '' : ' (' + r.series + ' × ' + r.reps + sufijo(r.unidad) + ')') + ', ' + r.fecha;
    }).join('\n');
  }

  function respuesta(texto, extra) { return Object.assign({ texto: texto, acciones: [], sugerencias: [] }, extra || {}); }
  function boton(t, a, extra) { return Object.assign({ t: t, a: a }, extra || {}); }
  function llamar(numero) { return boton(numero === '106' ? 'Llamar a la línea 106' : 'Llamar al 123', 'llamar', { numero: numero }); }

  // ---------- Buscar de qué ejercicio o plato habla ----------
  var VACIAS = ('de del con en la el las los y o a para al un una maquina barra discos polea banco mancuernas sentado sentada pie pies ' +
    'alta baja cadera pecho hombro espalda gluteo pierna tumbado grado como poco').split(' ');
  var SINONIMOS = { abierta: 'abiertos', squat: 'sentadilla', row: 'remo', extension: 'extension', camaron: 'camarones', frijol: 'frijoles', lenteja: 'lentejas',
    huevo: 'huevos', talon: 'talones', pantorrilla: 'talones', abductores: 'abductor', aductores: 'aductor' };
  function palabras(texto) {
    return sinTildes(texto).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3 && VACIAS.indexOf(w) === -1; })
      .map(function (w) { return SINONIMOS[w] || w; });
  }
  // Devuelve los que mejor coinciden. Las palabras que solo tiene uno pesan más.
  function buscar(q, lista, textoDe) {
    var pedidas = palabras(q);
    var fichas = lista.map(function (x) { return { x: x, p: Array.from(new Set(palabras(textoDe(x)))) }; });
    var veces = {};
    fichas.forEach(function (f) { f.p.forEach(function (w) { veces[w] = (veces[w] || 0) + 1; }); });
    var mejor = 0;
    fichas.forEach(function (f) {
      f.puntos = f.p.reduce(function (t, w) { return t + (pedidas.indexOf(w) !== -1 ? 1 / veces[w] : 0); }, 0);
      mejor = Math.max(mejor, f.puntos);
    });
    return mejor ? fichas.filter(function (f) { return f.puntos > mejor - 0.001; }).map(function (f) { return f.x; }) : [];
  }

  function ejerciciosDe(estado) {
    var vistos = {};
    return estado.rutina.filter(function (x) {
      var clave = L.claveEjercicio(x.nombre);
      if (vistos[clave]) return false;
      vistos[clave] = true;
      return true;
    });
  }
  function ejercicioNombrado(q, estado) {
    return buscar(q, ejerciciosDe(estado), function (x) { return x.nombre + (/squat/i.test(x.nombre) ? ' sentadilla' : ''); });
  }
  function platosDeLaSemana() {
    var lista = [];
    Menu.SEMANA.forEach(function (codigos, dia) {
      codigos.forEach(function (codigo, i) {
        if (!lista.some(function (x) { return x.codigo === codigo; })) {
          lista.push({ codigo: codigo, dia: dia, i: i, nombre: Menu.PLATOS[codigo][0] });
        }
      });
    });
    return lista;
  }

  // Si hay varios que coinciden, la app pregunta cuál.
  function cual(nombres, antes) {
    return respuesta('¿De cuál me hablas?', { sugerencias: nombres.slice(0, 4).map(function (n) { return antes + ' ' + n + (antes.charAt(0) === '¿' ? '?' : ''); }) });
  }

  // ---------- Temas ----------
  var BASICAS = ['¿Qué me toca hoy?', '¿Qué como hoy?', '¿Qué tengo que comprar?', '¿Cómo voy este mes?'];

  function deHoy(estado, perfil, hoy) {
    var d = decisionDeHoy(estado, perfil, hoy);
    var acciones = d.tipo === 'entrenar' ? [boton('▶ Empezar', 'empezar'), boton('Ver rutina', 'rutina')]
      : d.tipo === 'preguntar' ? [boton('Responder cómo llego', 'rutina')] : [boton('Ir a Rutina', 'rutina')];
    var primero = d.tipo === 'entrenar' ? d.ejercicios[0].ejercicio.nombre : null;
    return respuesta(textoDeHoy(estado, perfil, hoy), {
      acciones: acciones, sugerencias: (primero ? ['¿Cómo se hace ' + primero + '?'] : []).concat('¿Cómo caliento hoy?', '¿Qué como hoy?')
    });
  }

  function menuDe(q, estado, perfil, hoy) {
    var dia = diaPedido(q, hoy);
    var m = N.menuDelDia(dia, perfil, estado, hoy);
    if (m.permisos.nivel === 'nada') return respuesta(m.permisos.mensaje, { privada: true, acciones: [boton('Ir a Comida', 'comida', { dia: dia })] });
    var meal = [/desayun/, /almuerz/, /merienda|onces|algo de media/, /\bcena|\bceno|cenar/].findIndex(function (r) { return r.test(q); });
    if (meal !== -1) return receta(m.platos[meal], dia, meal);
    return respuesta('Menú del ' + L.DIAS[dia].toLowerCase() + ':\n' + m.platos.map(function (p) { return '• ' + p.comida + ': ' + p.nombre; }).join('\n'), {
      acciones: [boton('Ver el menú', 'comida', { dia: dia })],
      sugerencias: ['Receta del desayuno', 'Receta del almuerzo', 'Receta de la cena', '¿Qué tengo que comprar?'].map(function (s) {
        return /Receta/.test(s) && dia !== diaDe(hoy) ? s + ' del ' + DIAS[dia] : s;
      })
    });
  }

  function receta(p, dia, i) {
    return respuesta(p.comida + ' del ' + L.DIAS[dia].toLowerCase() + ': ' + p.nombre + '\n' +
      p.ingredientes.map(function (x) { return '• ' + x; }).join('\n') + '\n\n' + p.preparacion.replace(/\s(?=\d\) )/g, '\n') +
      (p.alergenos.length ? '\n⚠️ Contiene: ' + p.alergenos.map(function (a) { return Menu.ALERGENOS[a]; }).join(', ') + '.' : ''), {
        acciones: [boton('Ver receta', 'receta', { dia: dia, i: i })], sugerencias: ['¿Qué como hoy?', '¿Qué tengo que comprar?']
      });
  }

  function recetaDe(plato, estado, perfil, hoy) {
    var m = N.menuDelDia(plato.dia, perfil, estado, hoy);
    if (m.permisos.nivel === 'nada') return menuDe('', estado, perfil, hoy);
    return receta(m.platos[plato.i], plato.dia, plato.i);
  }

  function compras(q, estado, perfil, hoy) {
    var p = N.permisos(perfil, estado, hoy);
    if (p.nivel === 'nada') return respuesta(p.mensaje, { privada: true, acciones: [boton('Ir a Comida', 'mercado')] });
    var tengo = /ya (hay|tengo)|tengo ya/.test(q) ? palabras(q) : [];
    var texto = Menu.MERCADO.map(function (g) {
      var cosas = g[1].filter(function (a) {
        return (estado.tengo || []).indexOf(a[0]) === -1 && !palabras(a[1]).some(function (w) { return tengo.indexOf(w) !== -1; });
      });
      return cosas.length ? g[0] + ': ' + cosas.map(function (a) { return a[1] + ' (' + a[2] + ')'; }).join(', ') : null;
    }).filter(Boolean).join('\n');
    var mias = (estado.compras || []).filter(function (c) { return !c.comprado; });
    if (mias.length) texto += '\nLo tuyo: ' + mias.map(function (c) { return c.nombre + (c.cantidad ? ' (' + c.cantidad + ')' : ''); }).join(', ');
    return respuesta('Mercado de la semana' + (tengo.length ? ', sin lo que ya tienes' : '') + ':\n' + texto, {
      acciones: [boton('Ver el mercado', 'mercado')], sugerencias: ['¿Qué como hoy?']
    });
  }

  function tecnica(x, estado, prevenir) {
    var ficha = x.catalogoId ? R.porId(x.catalogoId) : null;
    var dias = estado.rutina.filter(function (y) { return L.claveEjercicio(y.nombre) === L.claveEjercicio(x.nombre); })
      .map(function (y) { return L.DIAS[y.dia].toLowerCase(); });
    var partes = [x.nombre, ficha ? 'Técnica: ' + ficha.tecnica + '.' : null, x.nota || null,
      x.series + ' × ' + x.reps + sufijo(x.unidad) + ' · ' + dias.join(' y '),
      prevenir ? 'Para cuidarte: calienta antes, sube el peso de a poco y detente si duele.' : null];
    return respuesta(partes.filter(Boolean).join('\n'), {
      acciones: [boton('▶ Ver video', 'video', { catalogoId: x.catalogoId || null, nombre: x.nombre }), boton('Ver en mi rutina', 'rutina', { dia: x.dia })],
      sugerencias: ['¿Cuánto peso le pongo a ' + x.nombre + '?', '¿Con qué cambio ' + x.nombre + '?']
    });
  }

  function cambios(x, perfil) {
    var otros = ((x.catalogoId && Extras.sustitutos(x.catalogoId)) || []).filter(function (id) { return !R.chocaCon(id, perfil); })
      .map(function (id) { return R.porId(id); }).filter(function (e) { return e && !/peso muerto/i.test(e.nombre); }).slice(0, 3);
    if (!otros.length) {
      return respuesta('No tengo un cambio parecido para ' + x.nombre + '. Pregunta a un entrenador o sáltalo hoy.', {
        acciones: [boton('Ver en mi rutina', 'rutina', { dia: x.dia })]
      });
    }
    return respuesta('En vez de ' + x.nombre + ' puedes hacer:\n' + otros.map(function (e) { return '• ' + e.nombre + ': ' + e.tecnica + '.'; }).join('\n') +
      '\nCámbialo desde el entrenamiento o en tu rutina.', {
        acciones: otros.slice(0, 2).map(function (e) { return boton('▶ ' + e.nombre, 'video', { catalogoId: e.id, nombre: e.nombre }); })
          .concat(boton('Ver en mi rutina', 'rutina', { dia: x.dia }))
      });
  }

  function progreso(x, estado, perfil, hoy) {
    var clave = L.claveEjercicio(x.nombre);
    var registros = estado.entrenos.filter(function (r) { return L.claveEjercicio(r.ejercicio) === clave && r.fecha <= hoy; });
    var accion = boton('Ver gráfica', 'progreso', { seccion: 'fuerza', ejercicio: clave });
    var video = ['¿Cómo se hace ' + x.nombre + '?'];
    if (!registros.length) {
      return respuesta('Aún no has registrado peso en ' + x.nombre + '. Empieza liviano, cuidando la técnica, y anótalo.', { sugerencias: video });
    }
    var porDia = new Map();
    registros.forEach(function (r) { porDia.set(r.fecha, Math.max(r.peso, porDia.get(r.fecha) || 0)); });
    var dias = Array.from(porDia).sort();
    var primero = dias[0], ultimo = dias[dias.length - 1];
    var cambio = Math.round((ultimo[1] - primero[1]) * 100) / 100;
    var d = decisionDeHoy(estado, perfil, hoy);
    var suave = d.tipo === 'entrenar' ? d.ejercicios.find(function (e) { return e.ejercicio.id === x.id && e.peso !== null && e.peso !== undefined; }) : null;
    var consejo = d.tipo === 'no' ? 'Hoy la app no propone entrenar.'
      : suave ? 'Hoy va más suave: usa ' + suave.peso + ' kg.'
        : 'La próxima vez empieza con ' + ultimo[1] + ' kg' + (L.completoLaMeta(estado, x, x.series)
          ? ' y, como completaste las repeticiones, puedes subir un poco.' : '; sube cuando completes todas las repeticiones.');
    return respuesta(x.nombre + ':\n' + dias.slice(-4).map(function (p) { return '• ' + p[0] + ': ' + p[1] + ' kg'; }).join('\n') + '\n' +
      (dias.length > 1 ? (cambio > 0 ? 'Subiste ' + cambio + ' kg' : cambio < 0 ? 'Bajaste ' + -cambio + ' kg' : 'Sigues igual') + ' desde el ' + primero[0] + '.\n' : '') +
      consejo, { acciones: [accion], sugerencias: video });
  }

  function cuerpo(estado) {
    var partes = [];
    var pesos = estado.peso.slice(-2);
    if (pesos.length) {
      partes.push('Tu último peso: ' + pesos[pesos.length - 1].kg + ' kg (' + pesos[pesos.length - 1].fecha + ')' +
        (pesos.length > 1 ? ', antes ' + pesos[0].kg + ' kg.' : '.'));
    }
    var medidas = estado.medidas.slice(-2);
    if (medidas.length) {
      var u = medidas[medidas.length - 1];
      partes.push('Medidas del ' + u.fecha + ':\n' + L.MEDIDAS.filter(function (m) { return u[m.clave] !== undefined; }).map(function (m) {
        var antes = medidas.length > 1 ? medidas[0][m.clave] : undefined;
        return '• ' + m.nombre + ': ' + u[m.clave] + ' cm' + (antes !== undefined ? ' (antes ' + antes + ')' : '');
      }).join('\n'));
    }
    return respuesta(partes.join('\n') || 'Aún no has registrado peso ni medidas.', {
      privada: true, acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' }), boton('Ver peso', 'progreso', { seccion: 'peso' })]
    });
  }

  var MUSCULO = /\b(pierna|gluteo|espalda|pecho|hombro|bicep|tricep|abdomen)s?\b/;
  // Los días de la rutina que trabajan el músculo nombrado.
  function diasDe(q, estado) {
    var m = q.match(MUSCULO);
    if (!m) return [];
    return [0, 1, 2, 3, 4, 5, 6].filter(function (i) {
      var plan = estado.plan ? estado.plan.dias.find(function (d) { return d.dia === i; }) : null;
      var titulo = sinTildes((plan ? plan.titulo : '') + ' ' + estado.rutina.filter(function (x) { return x.dia === i; })
        .map(function (x) { return x.grupo || ''; }).join(' '));
      return estado.rutina.some(function (x) { return x.dia === i; }) && titulo.indexOf(m[1]) !== -1;
    });
  }

  function suaves(q, estado, perfil, hoy, tipo) {
    var dia = diaPedido(q, hoy);
    if (dia === diaDe(hoy)) {
      var d = decisionDeHoy(estado, perfil, hoy);
      var delMusculo = diasDe(q, estado);
      if (delMusculo.length) dia = delMusculo[0];
      else if (d.tipo === 'entrenar') dia = d.dia;
      else if (d.tipo === 'preguntar') dia = d.sesion.dia;
      else {
        // Hoy no toca: se muestra el del próximo día con rutina.
        for (var n = 0; n < 7; n++) {
          var i = (diaDe(hoy) + n) % 7;
          if (estado.rutina.some(function (x) { return x.dia === i; })) { dia = i; break; }
        }
      }
    }
    var calentar = tipo === 'calentar';
    var r = (calentar ? Calentamiento : Estiramientos).delDia(estado, dia, perfil);
    if (!r.ejercicios.length) return respuesta('Ese día no tiene ' + (calentar ? 'calentamiento' : 'estiramientos') + '.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    return respuesta((calentar ? 'Calentamiento' : 'Estiramientos') + ' del ' + L.DIAS[dia].toLowerCase() + ':\n' + r.ejercicios.map(function (e) {
      return '• ' + e.nombre + ': ' + (e.dosis || e.cuanto || '');
    }).join('\n'), { acciones: [boton('Ver con videos', calentar ? 'calentar' : 'estirar', { dia: dia })] });
  }

  function descansar(q, estado) {
    if (/entre (cada )?series?|entre ejercicios/.test(q)) {
      var tiempos = Array.from(new Set(estado.rutina.map(function (x) { return x.descanso; }).filter(Boolean)));
      return respuesta('Entre series descansa ' + (tiempos.join(' o ') || '60 a 90 s') + '. El cronómetro aparece solo al marcar una serie.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    var libres = L.DIAS.filter(function (n, i) { return !estado.rutina.some(function (x) { return x.dia === i; }); });
    return respuesta((libres.length ? 'Tus días libres son: ' + libres.join(' y ').toLowerCase() + '.' : 'Tu rutina no tiene días libres.') +
      '\nLa app también te manda a descansar si llevas 4 días seguidos, o 5 en los últimos 6.', {
        acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')]
      });
  }

  function metas(estado, perfil) {
    var lista = Metas.permisos(perfil).todo ? [] : Metas.activos(estado);
    return respuesta(lista.length ? 'Tus objetivos:\n' + lista.map(function (o) { return '• ' + o.nombre; }).join('\n') : 'No tienes objetivos activos.', {
      privada: true, acciones: [boton('Ver objetivos', 'progreso', { seccion: 'objetivos' })]
    });
  }

  function cambioDePlato(q, estado, perfil, hoy) {
    var alimento = q.match(/pescado|mojarra|trucha|tilapia|camaron|pollo|carne|huevo|arroz|pasta|frijol|lenteja|papa|platano|leche|yogur|queso|avena|mani/);
    if (!alimento || N.permisos(perfil, estado, hoy).nivel === 'nada') return null;
    var clave = alimento[0] === 'pescado' ? /mojarra|trucha|tilapia|pescado/ : new RegExp(alimento[0]);
    var platos = platosDeLaSemana().filter(function (x) { return clave.test(sinTildes(x.nombre + ' ' + Menu.PLATOS[x.codigo][1].join(' '))); }).slice(0, 4);
    if (!platos.length) return null;
    return respuesta('Cambios que propone tu menú:\n' + platos.map(function (x) { return '• ' + x.nombre + ': ' + Menu.PLATOS[x.codigo][7]; }).join('\n'),
      { acciones: [boton('Ver el menú', 'comida', {})] });
  }

  function suplementos(estado, perfil, hoy) {
    var p = N.permisos(perfil, estado, hoy);
    if (!p.suplementos) return respuesta(p.nivel === 'nada' && p.falta ? p.mensaje : N.TEXTOS.suplementos, { privada: true });
    return respuesta(Menu.SUPLEMENTOS.map(function (s) { return s.nombre + ' (' + s.etiqueta.toLowerCase() + '): ' + s.puntos[0][1] + ' ' + s.puntos[1][1]; }).join('\n') +
      '\n' + Menu.NO_SIN_CONSULTAR, { privada: true, acciones: [boton('Ver suplementos', 'suplementos')] });
  }

  function proteina(estado, perfil, hoy) {
    if (N.permisos(perfil, estado, hoy).nivel !== 'completo') return null;
    var rango = Salud.cifras(perfil, estado, hoy).proteina;
    return rango ? respuesta('Tu rango estimado es de ' + rango[0] + ' a ' + rango[1] + ' g de proteína al día. Es un punto de partida, no una orden médica.',
      { privada: true, acciones: [boton('Ver el menú', 'comida', {})], sugerencias: ['¿Qué como hoy?'] }) : null;
  }

  // "¿Y si mejor hago pierna?": responde con lo que ella ha hecho, no con un "no puedo".
  var ZONA_PEDIDA = /\b(pierna|gluteo|espalda|pecho|hombro|bicep|tricep)s?\b/;
  function quiereOtra(q) {
    return ZONA_PEDIDA.test(q) && /\by si\b|\bsi (mejor )?(hago|entreno)|\bmejor\b|prefiero|quiero (hacer|entrenar|trabajar)?|puedo (hacer|entrenar|trabajar)|\bhago\b|\bentreno\b|\bcambi/.test(q) &&
      !/como|ejercicio|calent|calient|estir|peso|video|tecnica|receta|porque|por que|cuant|cuando|que dia|dolor|duele|corta|rapida|nueva|\barma|quit|agreg/.test(q);
  }
  function aconsejar(q, estado, perfil, hoy) {
    var zona = q.match(ZONA_PEDIDA)[1];
    var sesiones = D.sesiones(estado).filter(function (s) { return sinTildes(s.titulo).indexOf(zona) !== -1; });
    var s = sesiones.find(function (x) { return sinTildes(x.titulo).indexOf(zona) === 0; }) || sesiones[0];
    if (!s) return null;
    if (estado.entrenos.some(function (r) { return r.fecha === hoy && !r.soloPeso; })) {
      return respuesta('Hoy ya entrenaste. Deja ' + s.titulo + ' para otro día.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    var d = decisionDeHoy(estado, perfil, hoy);
    var sugerida = d.tipo === 'entrenar' ? { dia: d.dia, titulo: d.titulo } : d.tipo === 'preguntar' ? d.sesion : null;
    var chequeo = chequeoDe(estado, hoy);
    var opciones = D.opciones(estado, perfil, hoy, chequeo);
    var o = opciones.sesiones.find(function (x) { return x.dia === s.dia; });
    if (d.tipo === 'no' || !o) {
      return respuesta('No te lo aconsejo hoy. ' + (d.tipo === 'no' ? d.texto : 'Con lo que marcaste en salud no te propongo ' + s.titulo + '.'),
        { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    if (o.imposible) return respuesta('No te aconsejo ' + s.titulo + ' hoy. ' + o.razon.replace('Hoy no: ', '') + '.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    if (sugerida && sugerida.dia === s.dia) {
      return respuesta('¡Justo esa es la sugerida de hoy: ' + s.titulo + '!', { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo caliento hoy?'] });
    }
    var resumen = M.resumenMes(estado, hoy.slice(0, 7));
    var veces = {};
    resumen.zonas.forEach(function (z) { if (z.zona !== 'cardio' && z.zona !== 'abdomen') veces[z.zona] = z.dias.length; });
    var principal = s.zonas[0];
    var mias = veces[principal] || 0;
    var otras = Object.keys(veces).filter(function (z) { return z !== principal; }).map(function (z) { return veces[z]; });
    var motivos = [];
    if (o.dias === 1) motivos.push('la hiciste ayer');
    else if (o.dias === 2) motivos.push('la hiciste hace 2 días y aún se está recuperando');
    if (o.choca && o.dias !== 1) motivos.push('ayer trabajaste esa zona');
    if (mias >= 2 && otras.length && mias > Math.max.apply(null, otras)) motivos.push('es la que más has hecho este mes (' + mias + ' veces)');
    if (opciones.mucha) motivos.push('llevas varios días seguidos entrenando');
    var dato = o.dias === 999 ? 'Aún no la tienes registrada.' : 'La última vez fue hace ' + o.dias + (o.dias === 1 ? ' día' : ' días') +
      ' y este mes la has trabajado ' + mias + (mias === 1 ? ' vez.' : ' veces.');
    var texto = motivos.length
      ? 'No te aconsejo ' + s.titulo + ' hoy: ' + motivos.join('; ') + '.\n' + dato +
        (sugerida ? '\nMejor sigue con ' + sugerida.titulo + '.' : '\nMejor descansa.')
      : 'Sí puedes hacer ' + s.titulo + '.\n' + dato + '\nEn tu semana va el ' + L.DIAS[s.dia].toLowerCase() + '.' +
        (sugerida ? ' Quedaría pendiente ' + sugerida.titulo + '.' : '');
    var acciones = [boton((motivos.length ? 'Cambiar de todas formas' : 'Entrenar ' + s.titulo), 'elegir', { dia: s.dia })];
    if (sugerida) acciones.unshift(boton('Seguir con ' + sugerida.titulo, 'rutina'));
    if (motivos.length) acciones = acciones.slice(0).sort(function (a) { return a.a === 'rutina' ? -1 : 1; });
    return respuesta(texto, { acciones: acciones });
  }

  // Si la app puede responder lo escrito, lo hace sin costo. Devuelve null si no.
  function detectar(pregunta, estado, perfil, hoy) {
    hoy = hoy || L.fechaLocal();
    var q = normalizar(pregunta);
    // Lo delicado va primero, y la crisis antes que lo físico.
    var enCrisis = crisis(q);
    if (enCrisis && enCrisis.urgente) return enCrisis;
    if (esUrgente(q)) {
      return respuesta('Detente. Con eso no se entrena: llama al 123 o ve a urgencias ahora.', { urgente: true, acciones: [llamar('123')] });
    }
    var delicado = sangrado(q) || enCrisis || brazo(q);
    if (delicado) return delicado;
    var limpio = q.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(hola+|holi+|hey|ola|buenas|buenos dias|buenas tardes|buenas noches|que mas|como (estas|vas))( (como (estas|vas)|que mas))?$/.test(limpio)) {
      return respuesta('¡Hola! ¿En qué te ayudo?', { sugerencias: BASICAS, saludo: true });
    }
    if (/^(muchas |mil )?gracias( \w+)?$|^(ok|vale|listo|perfecto|super|chevere|bueno|genial)$/.test(limpio)) {
      return respuesta('¡Con gusto! ¿Algo más?', { sugerencias: BASICAS.slice(0, 3), saludo: true });
    }

    if (/ultimo entreno|ultima vez que (entren|fui|hice|trabaj)|que (entrene|hice) ayer|ayer (que )?(entrene|hice)|cuando (fue|fui|entrene)|hace cuanto( tiempo)? (no )?(entreno|hago|trabajo|voy|fui|hice)/.test(q)) {
      var zonaPedida = q.match(ZONA_PEDIDA);
      var nombreZona = { gluteo: 'glúteo', bicep: 'brazos', tricep: 'brazos' };
      var clave = zonaPedida ? (nombreZona[zonaPedida[1]] || zonaPedida[1]) : null;
      var cuando;
      if (clave) {
        var vez = M.ultimaVez(estado, clave, hoy);
        cuando = vez ? 'La última vez que trabajaste ' + clave + ' fue hace ' + vez.dias + (vez.dias === 1 ? ' día' : ' días') + ' (' + M.fechaBonita(vez.fecha) + ').'
          : 'Aún no tienes ' + clave + ' registrado en tu asistencia.';
      } else cuando = M.textoUltimo(estado, hoy) || 'Aún no tienes entrenos registrados en tu asistencia.';
      return respuesta(cuando, { acciones: [boton('Ver mi asistencia', 'asistencia')], sugerencias: ['¿Qué me toca hoy?'] });
    }

    if (/mensualidad|pago del gym|pagar el gym|cuando (vence|pago)|vence (mi|el) (plan|gimnasio|gym|mes)/.test(q)) {
      var mens = L.estadoMensualidad(estado, hoy);
      var textoMens = !mens.tiene ? 'Aún no has registrado el pago de tu mensualidad. Anótalo en Perfil.'
        : (mens.estado === 'vencida' ? 'Tu mensualidad venció el ' + M.fechaBonita(mens.vence) + '. Toca pagar.'
          : 'Tu mensualidad vence el ' + M.fechaBonita(mens.vence) + ' (faltan ' + mens.dias + (mens.dias === 1 ? ' día' : ' días') + ').');
      return respuesta(textoMens, { privada: true, acciones: [boton('Ver mi mensualidad', 'perfil')] });
    }

    // "Sin lastimarme" es una pregunta de cuidado, no un reporte de dolor.
    var sinPrevenir = q.replace(PREVENIR, ' ');
    var prevenir = sinPrevenir !== q;
    var agujetas = /agujetas|adolorid|dolorid/.test(q);
    var resto = sinPrevenir.replace(/dolor (de|por) (las )?agujetas|adolorid\w*|dolorid\w*/g, ' ');
    if (DOLOR.test(resto)) {
      return respuesta('Con dolor punzante, en una articulación, que empeora, hinchazón, fiebre o malestar, hoy no se entrena. Anótalo en Rutina con "Dolor o enferma" y consulta si no mejora. Si es dolor en el pecho, falta de aire, desmayo o pérdida de fuerza, llama al 123.',
        { acciones: [boton('Anotarlo en Rutina', 'rutina')] });
    }
    if (agujetas && !/por que|porque/.test(q)) {
      return respuesta('Las agujetas son dolor muscular parejo, de 1 a 3 días, que mejora al moverte. Es común. Si es punzante, en una articulación, hay hinchazón fuerte u orina oscura, no son agujetas: consulta o ve a urgencias.',
        { acciones: [boton('Anotar agujetas en Rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (CANSANCIO.test(q) && !/por que|porque/.test(q)) {
      return respuesta('Si estás cansada, en Rutina toca "Cansada": la app te baja series y peso. Si tienes poco tiempo, toca "Poco tiempo". Si hay dolor, fiebre o malestar, hoy no entrenes.',
        { acciones: [boton('Ir a Rutina', 'rutina'), boton('Hoy quiero descansar', 'descansar')] });
    }
    if (q.length > 140) return null;
    if (/quien eres|en que (me )?(ayudas|puedes)|que (puedes|sabes) hacer/.test(q)) {
      return respuesta('Soy la ayuda de tu app. Te cuento tu rutina, técnica y videos, pesos, menú, recetas y mercado. Lo demás se lo pregunto a la inteligencia artificial.',
        { sugerencias: BASICAS, saludo: true });
    }
    if (/(quito|quitar|agrego|agregar|edito|editar|borro) (un |el )?ejercicio/.test(q)) {
      return respuesta('En Rutina abre el ejercicio para editarlo o quitarlo. Para sumar uno, toca "Agregar un ejercicio".', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }

    if (quiereOtra(q)) {
      var consejo = aconsejar(q, estado, perfil, hoy);
      if (consejo) return consejo;
    }
    var ejercicios = ejercicioNombrado(sinPrevenir, estado);
    var nombres = ejercicios.map(function (x) { return x.nombre; });
    if (/cambi|reemplaz|sustitu|ocupad|en vez de|otra opcion|alternativa/.test(q) && !/porque|por que/.test(q)) {
      if (ejercicios.length === 1) return cambios(ejercicios[0], perfil);
      if (ejercicios.length) return cual(nombres, '¿Con qué cambio');
      if (/dia (libre|de descanso)/.test(q)) return respuesta('En Rutina toca "Cambiar mi día libre esta semana".', { acciones: [boton('Ir a Rutina', 'rutina')] });
      return cambioDePlato(q, estado, perfil, hoy);
    }
    if (!/porque|por que/.test(q)) {
      if (/creatina|proteina en polvo|suplement/.test(q)) return suplementos(estado, perfil, hoy);
      if (/cuanta proteina/.test(q)) return proteina(estado, perfil, hoy);
    }
    if (RAZONAR.test(q)) return null;

    var comida = /desayun|almuerz|merienda|\bcena|\bceno|comida|\bcomer\b|menu|receta|prepar|cocin|ingrediente|que (como|comeria)\b/.test(q);
    var comoSeHace = /como (se )?(hace|hago|es|uso|preparo|prepara)|tecnica|video|muestrame|ensename|sin lastim|para no lastim|e[sx]plicame|(donde|como) (pongo|van) |que (musculo )?trabaja|cuantas? (series|repeticiones|reps)/.test(q);
    var platos = buscar(q, platosDeLaSemana(), function (x) { return x.nombre; });
    if (platos.length && (/receta|prepar|cocin|ingrediente/.test(q) || (comoSeHace && !ejercicios.length)) && !/desayun|almuerz|merienda|\bcena/.test(q)) {
      return platos.length === 1 ? recetaDe(platos[0], estado, perfil, hoy) : cual(platos.map(function (x) { return x.nombre; }), 'Receta de');
    }
    if (/\bcompr|mercado/.test(q)) {
      var lista = compras(q, estado, perfil, hoy);
      if (!lista.privada && /vale|cuesta|precio|plata|costo/.test(q)) lista.texto = Menu.COSTO_MERCADO + '\n\n' + lista.texto;
      return lista;
    }
    if (comida) return menuDe(q, estado, perfil, hoy);
    if (/calent|calient/.test(q)) return suaves(q, estado, perfil, hoy, 'calentar');
    if (/estir/.test(q)) return suaves(q, estado, perfil, hoy, 'estirar');
    var pesas = /peso|le pongo|cuanto.*pongo|levant|\balc[eoé]|subid|subi\b|avanz|progres|como voy (en|con)|kilos|\bkg\b/.test(q);
    if (ejercicios.length && pesas) {
      // Si entre los que coinciden solo hay registros de uno, es ese.
      var anotados = ejercicios.filter(function (x) {
        var clave = L.claveEjercicio(x.nombre);
        return estado.entrenos.some(function (r) { return L.claveEjercicio(r.ejercicio) === clave; });
      });
      if (anotados.length === 1) return progreso(anotados[0], estado, perfil, hoy);
      return ejercicios.length === 1 ? progreso(ejercicios[0], estado, perfil, hoy) : cual(nombres, '¿Cuánto peso le pongo a');
    }
    if (comoSeHace) {
      if (ejercicios.length === 1) return tecnica(ejercicios[0], estado, prevenir);
      if (ejercicios.length) return cual(nombres, '¿Cómo se hace');
    }
    if (prevenir) {
      return respuesta('Para cuidarte: calienta antes, aprende la técnica con poco peso, sube de a poco, descansa y detente si algo duele.',
        { acciones: [boton('Ver calentamiento', 'calentar', { dia: diaDe(hoy) })] });
    }
    var musculo = diasDe(q, estado);
    if (/ejercicios (de|para)/.test(q) && musculo.length) {
      return respuesta(musculo.map(function (i) { return textoDelDia(estado, i, hoy); }).join('\n\n'), { acciones: [boton('Ver ese día', 'rutina', { dia: musculo[0] })] });
    }
    if (/medida|cintura|cuanto mido|mi peso|cuanto estoy pesando|cuanto peso (yo|tengo|estoy|ahora|actual)|(subido|bajado) de peso/.test(q)) return cuerpo(estado);
    if (/descans/.test(q)) return descansar(q, estado);
    if (/\bmetas?\b|objetivo|logro/.test(q)) return metas(estado, perfil);

    var texto = null, extra = {};
    var pideRutina = /ejercicio|rutina|toca|entren|tengo|hago|series/.test(q);
    var nombrado = DIAS.findIndex(function (d) { return q.indexOf(d) !== -1; });
    if (/\bcuanto|que peso|ultimo peso/.test(q) && /levant|alc|alz|peso|hice|hago|voy|kilo|kg/.test(q)) texto = textoDePesos(estado, q);
    else if (nombrado !== -1 && pideRutina) { texto = textoDelDia(estado, nombrado, hoy); extra.acciones = [boton('Ver ese día', 'rutina', { dia: nombrado })]; }
    else if (/\bmanana\b/.test(q) && pideRutina) {
      var manana = diaDe(sumarDias(hoy, 1));
      texto = textoDelDia(estado, manana, sumarDias(hoy, 1));
      extra.acciones = [boton('Ver ese día', 'rutina', { dia: manana })];
    } else if (/que me falta|no he trabajado|me falta trabajar|descuidad/.test(q)) { texto = textoDeFaltantes(estado, hoy); extra.sugerencias = ['¿Qué me toca hoy?']; }
    else if (/semana/.test(q) && (pideRutina || /mi semana/.test(q))) { texto = textoDeSemana(estado, hoy); extra.sugerencias = ['¿Qué me toca hoy?']; }
    else if (/como voy|cuantas veces|cuantos dias (fui|he ido|llevo|voy|he entrenado|entrene|asisti)|resumen del mes|este mes/.test(q)) {
      texto = textoDelMes(estado, hoy);
      extra.sugerencias = ['¿Qué me falta trabajar?'];
    } else if (/por donde empiezo|me demoro|que me toca|que toca|rutina (de )?hoy|que (entreno|hago) hoy|\bhoy\b.*(toca|entreno|rutina|ejercicio)|(toca|entreno|rutina).*\bhoy\b/.test(q)) {
      return deHoy(estado, perfil, hoy);
    }
    return texto ? respuesta(texto, extra) : null;
  }

  // Los datos que viajan con la pregunta. No incluyen nombre ni correo.
  // conSalud: solo si ella marcó la casilla, van medidas, peso y estatura.
  function contexto(estado, perfil, hoy, conSalud) {
    hoy = hoy || L.fechaLocal();
    var partes = [];
    function seccion(titulo, texto) { if (texto) partes.push(titulo + '\n' + texto); }

    var reglas = [];
    var alerta = Salud.alerta(perfil, hoy);
    if (!conSalud) {
      // Igual para todas las personas: así no revela nada de su salud.
      reglas.push('No compartió datos de salud: sé prudente y sugiere consultar a un profesional antes de subir peso o agregar ejercicios si hay molestias.');
    }
    if (conSalud && alerta) reglas.push('Hay un aviso de salud: no recomiendes entrenar sin consultar antes. ' + alerta.mensaje);
    var comida = N.permisos(perfil, estado, hoy);
    if (comida.nivel === 'nada' && !comida.falta) reglas.push('No des menús, calorías, cantidades de comida ni suplementos.');
    if (estado.plan && estado.plan.propia) reglas.push('No sugieras peso muerto.');
    var molestos = estado.rutina.filter(function (x) { return x.catalogoId && R.chocaCon(x.catalogoId, perfil); })
      .map(function (x) { return x.nombre; });
    if (conSalud && molestos.length) reglas.push('Estos ejercicios pueden molestarle: ' + molestos.join(', ') + '.');
    seccion('REGLAS', reglas.join('\n'));

    var p = hoy.split('-').map(Number);
    seccion('FECHA DE HOY', hoy + ', ' + L.DIAS[L.diaDeSemana(new Date(p[0], p[1] - 1, p[2]))]);
    var c = chequeoDe(estado, hoy);
    seccion('CÓMO DIJO QUE LLEGA HOY', c ? c.respuesta + (c.zonas ? ' en ' + c.zonas.join(', ') : '') : 'aún no responde');
    seccion('LO QUE LA APP PROPONE HOY', textoDeHoy(estado, perfil, hoy, !conSalud));
    seccion('SU SEMANA', textoDeSemana(estado, hoy));

    seccion('SU RUTINA', [0, 1, 2, 3, 4, 5, 6].map(function (dia) {
      var lista = estado.rutina.filter(function (x) { return x.dia === dia; });
      return lista.length ? L.DIAS[dia] + ': ' + lista.map(function (x) {
        return x.nombre + ' ' + x.series + '×' + x.reps + sufijo(x.unidad);
      }).join('; ') : null;
    }).filter(Boolean).join('\n'));

    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f <= hoy; }).sort().slice(-8);
    seccion('ÚLTIMOS DÍAS EN EL GIMNASIO', fechas.map(function (f) {
      return f.slice(5) + ' ' + (M.delDia(estado, f).zonas.join(', ') || 'sin anotar');
    }).join('\n') || 'Sin registros.');

    // Un renglón por ejercicio con lo último que alzó: dice más con menos texto.
    var vistos = {};
    var ultimos = estado.entrenos.slice().reverse().filter(function (r) {
      var clave = L.claveEjercicio(r.ejercicio);
      if (r.fecha > hoy || vistos[clave]) return false;
      vistos[clave] = true;
      return true;
    }).slice(0, 15);
    seccion('ÚLTIMO PESO POR EJERCICIO', ultimos.map(function (r) { return r.ejercicio + ': ' + r.peso + ' kg'; }).join('\n'));

    seccion('ESTE MES', textoDelMes(estado, hoy) + '\n' + textoDeFaltantes(estado, hoy));
    seccion('DESCANSOS ELEGIDOS', (estado.descansos || []).slice(-8).join(', '));

    var objetivos = Metas.permisos(perfil).todo ? [] : Metas.activos(estado).filter(function (o) {
      return conSalud || (o.tipo !== 'medida' && o.tipo !== 'peso');
    });
    seccion('OBJETIVOS', objetivos.map(function (o) { return '• ' + o.nombre; }).join('\n'));

    if (conSalud) {
      var peso = estado.peso.slice(-3).map(function (x) { return x.fecha + ': ' + x.kg + ' kg'; }).join('; ');
      var medidas = estado.medidas.slice(-3).map(function (x) {
        return x.fecha + ': ' + L.MEDIDAS.filter(function (m) { return x[m.clave] !== undefined; })
          .map(function (m) { return m.nombre + ' ' + x[m.clave] + ' cm'; }).join(', ');
      }).join('\n');
      var datos = [];
      if (perfil) datos.push('Edad: ' + Salud.edad(perfil.nacimiento, hoy), 'Estatura: ' + perfil.estatura + ' cm',
        'Objetivo: ' + perfil.objetivo);
      seccion('MEDIDAS Y PERFIL (compartidos por ella)', datos.concat(peso ? 'Peso: ' + peso : [], medidas || []).join('\n'));
    }
    return partes.join('\n\n');
  }

  // Lo que de una respuesta gratis puede acompañar una pregunta a la inteligencia artificial.
  function paraEnviar(texto, perfil, hoy, conSalud) {
    if (conSalud) return texto;
    var alerta = Salud.alerta(perfil, hoy || L.fechaLocal());
    return /salud/i.test(texto) || (alerta && texto.indexOf(alerta.mensaje) !== -1) ? 'La app respondió sobre tu entrenamiento.' : texto;
  }

  // "¿Por qué?" o "¿y esa?" no se entienden solas: dependen de lo que se venía hablando.
  function dependeDelHilo(pregunta) {
    var q = sinTildes(pregunta).replace(/[^a-z0-9 ]/g, '').trim();
    return q.split(/\s+/).length <= 3 || /^(y|pero|entonces|tambien|por que|porque|como asi|dime mas)\b/.test(q) ||
      /\b(eso|ese|esa|esos|esas|esto|anterior|lo mismo|otra vez)\b/.test(q);
  }

  var api = { paraEnviar: paraEnviar, dependeDelHilo: dependeDelHilo, GRATIS: GRATIS, responderGratis: responderGratis, detectar: detectar, contexto: contexto };
  if (enNode) module.exports = api;
  else raiz.Chat = api;
})(this);
