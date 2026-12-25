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
  var V = enNode ? require('./videos.js') : raiz.Videos;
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
    if (d.tipo === 'preguntar') return 'Hoy te toca ' + nombreSesion(estado, d.sesion.dia, d.sesion.titulo) + '. Responde en Rutina cómo llegas y te ajusto la sesión.';
    if (d.tipo === 'entrenar') {
      return 'Hoy te toca ' + nombreSesion(estado, d.dia, d.titulo) + '. ' + d.razon + '\n' + d.ejercicios.map(function (x) {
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
      return '• ' + nombre + ': ' + (lista.length ? (plan ? plan.titulo : lista[0].grupo || zonasDe(estado, { ejercicios: lista }).join(', ') || 'entreno') + ' (' + lista.length + ' ejercicios)' : 'libre');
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
      .replace(/\bnoquiero\b/g, 'no quiero').replace(/\besplada\b|\bespada\b|\bespaldas\b/g, 'espalda').replace(/\bgluetos?\b|\bglut(?:io|eo)s\b/g, 'gluteo').replace(/\byogurt\b|\byoghurt\b/g, 'yogur').replace(/\s+/g, ' ').trim();
  }

  // ---------- Urgencias ----------
  var SINTOMA_PECHO = /dolor|duele|duelen|doliendo|dolio|chuzon|chuzo|punzad|punzon|pinchazo|presion|opresion|opreso|oprimid|apreton|aprieta|apretad|apretando|cerrado|ardor|arde|quema|peso encima|molestia|\bpesadez|(?:siento|siente|senti|sintiendo|tengo|un) (?:\w+ ){0,2}?peso (?:\w+ ){0,2}?en (?:el |mi |medio del |todo el |la mitad del )?pecho|^peso en el pecho|(?:el|mi) pecho (?:\w+ ){0,2}?pesad|me pesa (?:\w+ )?(?:el )?pecho/;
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
    'no (?:veo|ve) (?:\\w+ )?(?:por|de) un ojo', 'vista (?:de|en) un ojo', '\\bveo doble', 'perdi la vista', 'peor dolor de cabeza', 'convulsion(?:o|e|a|ando|aba)\\b',
    '(?:hinch\\w*|cerro|cerrando|cierra) (?:\\w+ ){0,3}?(?:garganta|lengua)\\b', '(?:garganta|lengua) (?:\\w+ ){0,3}?(?:hinch|cerrad|cerrando)',
    '(?:labios|boca) (?:\\w+ )?(?:morad|azul)'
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
  // No poder levantarlo de repente es señal de derrame; sin "de repente" puede ser cansancio del entreno.
  var NO_LEVANTA = /no (?:puedo|puede|pude|logro|soy capaz de) (?:\w+ )?(?:levantar|alzar|subir) (?:el|la|mi|un|una) (?:brazo|mano|pierna)\b/;
  var DE_REPENTE = /de repente|derrepente|de pronto|de golpe|de un momento a otro|repentin|subitamente/;
  function brazo(q) {
    q = q.replace(PREVENIR, ' ');
    var noLevanta = NO_LEVANTA.test(q) && /brazo|mano/.test(q);
    var alarma = noLevanta || BRAZO_DORMIDO.test(q) || (BRAZO_DUELE.test(q) && /brazo izquierdo/.test(q));
    if (/agujetas/.test(q) || !(alarma || BRAZO_DUELE.test(q))) return null;
    return respuesta('Para y fíjate cómo empezó.\n' +
      '• Llama al 123 ya si fue de repente y sin haber trabajado ese brazo, si perdiste fuerza, o si también sientes la cara dormida o caída, te cuesta hablar, te duele el pecho o te falta el aire.\n' +
      '• Si viene del entreno, hoy no lo trabajes. Anótalo en Rutina con "Dolor o enferma" y consulta si no mejora.',
      { urgente: alarma, acciones: [llamar('123'), boton('Anotarlo en Rutina', 'rutina')] });
  }
  // Un golpe en la cabeza puede avisar horas después: se dice qué vigilar. Con otro síntoma, es urgencia.
  var GOLPE_CABEZA = /(?:golp\w*|pegue|pego) (?:\w+ ){0,4}?cabeza\b|\b(?:me|se) (?:di|dio|cayo|cai) (?:(?!dolor)\w+ ){0,4}?(?:en la|de) cabeza\b/;
  var EVITAR_GOLPE = /(?:evit\w*|sin|para no|no quiero) (?:\w+ )?(?:golp|pegar)/;
  function golpeCabeza(q) { return GOLPE_CABEZA.test(q) && !EVITAR_GOLPE.test(q); }
  function cabeza(q) {
    if (!golpeCabeza(q)) return null;
    return respuesta('Para. Hoy no sigas entrenando y no te quedes sola las próximas horas.\n' +
      '• Llama al 123 o ve a urgencias ya si perdiste el conocimiento, vomitas, estás confundida o muy dormida, ves doble, no recuerdas el golpe, el dolor aumenta, te sale líquido o sangre de la nariz o el oído, o tomas anticoagulantes (medicinas para que la sangre no coagule).\n' +
      '• Aunque te sientas bien, consulta a un médico: los síntomas pueden aparecer horas después.',
      { urgente: true, acciones: [llamar('123')] });
  }
  // El corazón acelerado es normal al entrenar si baja al descansar: se dice cuándo deja de serlo.
  var CORAZON = new RegExp([
    'palpitacion', 'taquicardia', 'arritmia', 'pulso (?:\\w+ ){0,2}?(?:no (?:me )?baja|acelerad)', 'no (?:me )?baja el pulso',
    'corazon (?:\\w+ ){0,3}?(?:sale|salir|saliendo|acelerad|acelera|a mil|desbocad|brinca|salta)',
    '(?:sale|salir|saliendo|acelera|acelero|acelerado) (?:\\w+ )?el corazon', 'corazon (?:\\w+ ){0,2}?(?:late|latiendo|palpita|palpitando) (?:\\w+ ){0,2}?(?:rapido|fuerte|raro|duro)',
    '(?:late|latiendo|palpita) (?:\\w+ ){0,2}?(?:rapido|fuerte|raro|duro) el corazon'
  ].join('|'));
  // "De la emoción", "qué es la taquicardia" o "ya no tengo palpitaciones" no son un síntoma de ahora.
  var CORAZON_TRANQUILO = /corazon (?:\w+ ){0,5}?de (?:la |tanta |pura )?(?:emocion|felicidad|alegria|dicha|amor)|^\W*que (?:es|son|significa) (?:la |las |una )?(?:taquicardia|palpitacion|arritmia)|\b(?:no|sin) (?:me |he |tengo |tenido |dan |dieron )*(?:palpitacion\w*|taquicardia|arritmia)/;
  function corazon(q) {
    if (!CORAZON.test(q) || CORAZON_TRANQUILO.test(q)) return null;
    return respuesta('Para y siéntate. Que el corazón se acelere al entrenar es normal si baja al descansar.\n' +
      '• Llama al 123 ya si también te duele el pecho, te falta el aire, te mareas o te desmayas, o si no se calma tras unos minutos de reposo.\n' +
      '• Si se calma, no sigas entrenando hoy. Consulta a un médico si se repite o si empezó sin hacer esfuerzo.',
      { urgente: true, acciones: [llamar('123'), boton('Hoy quiero descansar', 'descansar')] });
  }
  function esUrgente(q) {
    q = q.replace(/\b(?:pexo|pehco|pecjo|peccho|petcho|pcho|pechp)\b/g, 'pecho').replace(/\b(?:dule|duel|deule)\b/g, 'duele').replace(/\brr/g, 'r');
    var sinGimnasio = q.replace(PECHO_DE_GIMNASIO, ' ');
    var pecho = /pecho/.test(sinGimnasio) && SINTOMA_PECHO.test(sinGimnasio) && !/agujetas/.test(q);
    return pecho || OTRAS_URGENCIAS.test(q) || (NO_LEVANTA.test(q) && DE_REPENTE.test(q)) ||
      (golpeCabeza(q) && /vomit|confund|\bmare|no (?:me )?(?:recuerd|acuerd)/.test(q)) || (SIN_HABLA.test(q) && !HABLA_NORMAL.test(q));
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
    // "No quiero estar aquí" puede ser no querer vivir; si nombra un lugar o el tiempo que lleva, no.
    '(?:no|sin) (?:quiero|quiere|quisiera|ganas de|deseo) (?:seguir |estar )+(?:mas )?(?:aqui|aca)\\b(?! (?:en (?:el|la|mi|un|una|este|esta) (?!mundo|tierra|vida)|entrenando|haciendo|tod[oa] (?:el|la) |tanto |mucho ))',
    '(?:no|sin) (?:quiero|quiere|quisiera|ganas de|deseo) (?:seguir |estar )+(?:mas )?en (?:este mundo|esta vida)\\b',
    'no (?:quiero|quisiera) (?:volver a |nunca )?despertar(?:me)?\\b(?! (?:tan |muy |mas )?(?:temprano|tarde|a |al |antes|adolorid|cansad|con ))', 'no despertar (?:mas|nunca)\\b',
    'me (?:estoy|he estado|vivo|sigo) cortando\\b(?! (?:\\w+ ){0,3}?(?:pelo|grasa|cabello|unas|flequillo|con (?:la|el) (?:barra|disco|maquina|mancuerna)))', '(?:estoy|he estado|sigo) cortandome\\b(?! (?:\\w+ ){0,3}?(?:pelo|cabello|unas|flequillo))',
    'soy una carga para ',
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

  // ---------- Dejar de comer o vomitar ----------
  // Nunca se responde con el menú. Vale si es por enfermedad y también si es por la relación con la comida.
  var FIN = '(?= (?:nada|casi|bien|solid|comida|y|e|ni|pero|por|porque|para|que|hoy|ya|estoy|me|puedo)\\b|[^\\w ]|\\s*$)';
  var SIN_COMER = new RegExp([
    '(?:dias?|semanas?) (?:\\w+ ){0,2}?sin (?:comer|probar (?:comida|bocado))' + FIN,
    'hace (?:\\w+ ){0,2}?(?:dias?|semanas?) (?:que )?no (?:como|he comido|pruebo (?:comida|bocado))' + FIN,
    'no (?:como|he comido) (?:\\w+ ){0,2}?(?:desde|hace) (?:\\w+ ){0,3}?(?:dias|semanas?|ayer|antier|anteayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\\b',
    '\\b(?:deje|dejar|dejado|dejando) de comer' + FIN, 'ayun\\w* (?:\\w+ ){0,2}?(?:dos|tres|cuatro|cinco|seis|siete|varios|muchos|[2-9]) dias', '(?:me da|tengo) miedo (?:de |a )?comer' + FIN
  ].join('|'));
  var SIN_VOMITO = /(?:ya no|para no|sin|evit\w*) (?:\w+ )?vomit\w*/g;
  function alimentacion(q) {
    if (!SIN_COMER.test(q) && !/vomit/.test(q.replace(SIN_VOMITO, ' '))) return null;
    return respuesta('Gracias por contarlo. Hoy no entrenes: tu cuerpo necesita cuidado, no más esfuerzo.\n' +
      '• Llama al 123 o ve a urgencias si te desmayas, te mareas mucho, estás confundida, te duele el pecho, vomitas sangre o no logras retener ni el agua.\n' +
      '• Si es por una enfermedad, toma agua a sorbos pequeños y consulta a un médico hoy.\n' +
      '• Si te provocas el vómito o dejas de comer por tu peso o por cómo te sientes, no es tu culpa y hay ayuda. Habla con alguien de confianza o con ' + AYUDA + '.',
      { sinIA: true, acciones: [llamar('123'), llamar('106'), boton('Hoy quiero descansar', 'descansar')] });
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

  // Torceduras, tirones y golpes: se para, aunque la frase hable de cambiar el entreno.
  var LESION = /\btorc(?:i|io|ido|ida|edura)\b|esguince|\btiron(?:es|azo)?\b|desgarr|\b(?:me|se me) (?:\w+ )?(?:trono|tronaron|crujio|zafo|zafaron|luxo|disloco|fracturo|quebro|partio)\b(?! el corazon)|(?:doble|doblo) (?:el |mi |un )?(?:tobillo|pie|rodilla|muneca)|contractura/;
  var DOLOR = /\bduele|\bdolor|\bdolio|lesion|lastim|hincha|hormigueo|fiebre|enferm|gripa|\bgripe|maread|mareo|punzad|chuz/;
  var PREVENIR = /(sin|para no|evitar|evito|prevenir|prevengo) (\w+ ){0,2}?(lastim\w*|lesion\w*|dolor|dano|enferm\w*|torc\w*|esguinces?|tirones|tiron|desgarr\w*|contracturas?)( (la|el|las|los) \w+)?/g;
  var CANSANCIO = /cansad|agotad|mamad|sin energia|poca energia|mucho sueno|dormi (poco|mal)|no dormi/;
  // Pide una explicación o criterio: eso sí se le pregunta a la inteligencia artificial.
  var RAZONAR = /por que|porque|consejo|recomiend|conviene|\bmejor\b|compar|proteina|creatina|suplement|alergi|estresad|embaraz|menstrua|periodo|\bregla\b|\bplan\b|\barma|disena/;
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
  // Para cuando el chat no entiende: ninguna lista de frases las cubre todas.
  function botonesDeAyuda() { return [llamar('123'), llamar('106')]; }
  // Una respuesta de la IA que manda a pedir ayuda también trae los botones.
  function hablaDeAyuda(texto) { return /(?:l[ií]nea|\bal|\bel) (?:123|106)\b(?! ?(?:g|kg|gramos|kilos|cal|kcal)\b)|urgencias/i.test(texto); }
  function llamar(numero) { return boton(numero === '106' ? 'Llamar a la línea 106' : 'Llamar al 123', 'llamar', { numero: numero }); }

  // ---------- Buscar de qué ejercicio o plato habla ----------
  var VACIAS = ('de del con en la el las los y o a para al un una maquina barra discos polea banco mancuernas sentado sentada pie pies ' +
    'peso alta baja cadera pecho hombro espalda gluteo pierna tumbado grado como poco').split(' ');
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

  function codigoDe(x) { return x.catalogoId || V.idDe(x.nombre) || null; }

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
    var ficha = R.porId(codigoDe(x));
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
    var codigo = codigoDe(x), propio = codigo && R.porId(codigo);
    // Los sustitutos escogidos y, si no hay, otros del mismo tipo de movimiento.
    function parecidos(igual) { return Object.keys(V.CODIGOS).filter(function (id) { var e = R.porId(id); return e && id !== codigo && igual(e); }); }
    var ids = (codigo && Extras.sustitutos(codigo)) || (propio ? parecidos(function (e) { return e.patron === propio.patron; }) : []);
    if (!ids.length && propio) ids = parecidos(function (e) { return M.ZONA_DE[e.patron] === M.ZONA_DE[propio.patron]; });
    var otros = ids.filter(function (id) { return !R.chocaCon(id, perfil); })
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
    return respuesta(x.nombre + ':\n' + dias.slice(-4).map(function (p) { return '• ' + M.fechaBonita(p[0]) + ': ' + kilos(p[1]); }).join('\n') + '\n' +
      (dias.length > 1 ? (cambio > 0 ? 'Subiste ' + cambio + ' kg' : cambio < 0 ? 'Bajaste ' + -cambio + ' kg' : 'Sigues igual') + ' desde el ' + M.fechaBonita(primero[0]) + '.\n' : '') +
      consejo, { acciones: [accion], sugerencias: video });
  }

  function cuerpo(estado) {
    var partes = [];
    var medidas = estado.medidas.slice(-2);
    if (medidas.length) {
      var u = medidas[medidas.length - 1];
      partes.push('Medidas del ' + M.fechaBonita(u.fecha) + ':\n' + L.MEDIDAS.filter(function (m) { return u[m.clave] !== undefined; }).map(function (m) {
        var antes = medidas.length > 1 ? medidas[0][m.clave] : undefined;
        return '• ' + m.nombre + ': ' + String(u[m.clave]).replace('.', ',') + ' cm' + (antes !== undefined ? ' (antes ' + String(antes).replace('.', ',') + ')' : '');
      }).join('\n'));
    } else partes.push('Aún no has registrado medidas. Anótalas en Progreso.');
    var peso = estado.peso.slice(-1)[0];
    if (peso) partes.push('Peso: ' + kilos(peso.kg) + ' (' + M.fechaBonita(peso.fecha) + ').');
    return respuesta(partes.join('\n'), {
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

  function sinRutina() { return respuesta('Aún no tienes rutina. Créala en Rutina con tu perfil.', { acciones: [boton('Ir a Rutina', 'rutina')] }); }

  function descansar(q, estado) {
    if (!estado.rutina.length) return sinRutina();
    if (/entre (cada )?series?|entre ejercicios/.test(q)) {
      var tiempos = Array.from(new Set(estado.rutina.map(function (x) { return x.descanso; }).filter(Boolean)));
      return respuesta('Entre series descansa ' + (tiempos.join(' o ') || '60 a 90 s') + '. El cronómetro aparece solo al marcar una serie.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    var libres = L.DIAS.filter(function (n, i) { return !estado.rutina.some(function (x) { return x.dia === i; }); });
    return respuesta((libres.length ? 'Tus días libres son: ' + libres.join(', ').replace(/, ([^,]*)$/, ' y $1').toLowerCase() + '.' : 'Tu rutina no tiene días libres.') +
      '\nLa app también te manda a descansar si llevas 4 días seguidos, o 5 en los últimos 6.', {
        acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')]
      });
  }

  function metas(estado, perfil, hoy) {
    function cifra(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
    var lista = Metas.permisos(perfil).todo ? [] : Metas.activos(estado);
    return respuesta(lista.length ? 'Tus objetivos:\n' + lista.map(function (o) {
      var a = Metas.avance(estado, o, hoy);
      return '• ' + o.nombre + ': vas en ' + cifra(a.actual) + ' de ' + cifra(o.meta) + ' ' + Metas.unidadDe(o) + ' (' + a.porcentaje + ' %).';
    }).join('\n') : 'No tienes objetivos activos.', {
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

  // ---------- Sus propios datos ----------
  // Va antes de buscar ejercicios: "mi peso" es el suyo, no el del peso muerto.
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function pesos(n) { return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function kilos(n) { return String(Math.round(n * 10) / 10).replace('.', ',') + ' kg'; }
  // El mes nombrado más reciente que ya empezó, como AAAA-MM.
  function mesPedido(q, hoy) {
    if (/mes pasado/.test(q)) return sumarDias(hoy.slice(0, 8) + '01', -1).slice(0, 7);
    var i = MESES.findIndex(function (m) { return new RegExp('\\b' + m + '\\b').test(q); });
    if (i === -1) return null;
    var ano = Number(hoy.slice(0, 4)) - (i + 1 > Number(hoy.slice(5, 7)) ? 1 : 0);
    return ano + '-' + String(i + 1).padStart(2, '0');
  }
  function nombreMes(mes) { return MESES[Number(mes.slice(5)) - 1]; }

  function miPeso(q, estado, hoy) {
    var extra = { privada: true, acciones: [boton('Ver peso', 'progreso', { seccion: 'peso' })], sugerencias: ['¿Cuáles son mis medidas?'] };
    var lista = estado.peso.filter(function (p) { return p.fecha <= hoy; });
    if (!lista.length) return respuesta('Aún no has registrado tu peso. Anótalo en Progreso y aquí te lo digo.', extra);
    var mes = mesPedido(q, hoy);
    if (mes) {
      var deMes = lista.filter(function (p) { return p.fecha.slice(0, 7) === mes; });
      return respuesta(deMes.length ? 'Tu peso en ' + nombreMes(mes) + ':\n' + deMes.map(function (p) { return '• ' + M.fechaBonita(p.fecha) + ': ' + kilos(p.kg); }).join('\n')
        : 'No registraste tu peso en ' + nombreMes(mes) + '.', extra);
    }
    var u = lista[lista.length - 1], a = lista[lista.length - 2], p = lista[0];
    function cambio(desde) {
      var d = Math.round((u.kg - desde.kg) * 10) / 10;
      return d ? (d > 0 ? 'subiste ' : 'bajaste ') + kilos(Math.abs(d)) : 'sigues igual';
    }
    return respuesta('Tu último peso registrado: ' + kilos(u.kg) + ' (' + M.fechaBonita(u.fecha) + ').' +
      (a ? '\nAntes: ' + kilos(a.kg) + ' (' + M.fechaBonita(a.fecha) + '); ' + cambio(a) + '.' : '\nEs tu único registro; con el próximo te digo cuánto cambió.') + (/libras?/.test(q) ? '\nEn libras: ' + String(Math.round(u.kg * 22.0462) / 10).replace('.', ',') + ' lb.' : '') +
      (lista.length > 2 ? '\nDesde tu primer registro (' + M.fechaBonita(p.fecha) + '): ' + cambio(p) + '.' : ''), extra);
  }

  var PARTES = [['cintura', /cintura/], ['cadera', /caderas?\b|gluteos?\b|\bcola\b/], ['pecho', /pecho|busto/], ['brazo', /brazos?\b|biceps?\b/], ['muslo', /muslos?\b|piernas?\b/], ['pantorrilla', /pantorrillas?\b/]];
  function miMedida(parte, estado, hoy) {
    var nombre = L.MEDIDAS.find(function (m) { return m.clave === parte; }).nombre;
    var lista = estado.medidas.filter(function (m) { return m[parte] !== undefined && m.fecha <= hoy; });
    var extra = { privada: true, acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' })], sugerencias: ['¿Cuáles son mis medidas?'] };
    if (!lista.length) return respuesta('Aún no has registrado esa medida (' + nombre.toLowerCase() + '). Anótala en Progreso.', extra);
    var u = lista[lista.length - 1], a = lista[lista.length - 2];
    return respuesta(nombre + ': ' + String(u[parte]).replace('.', ',') + ' cm (' + M.fechaBonita(u.fecha) + ').' +
      (a ? '\nAntes: ' + String(a[parte]).replace('.', ',') + ' cm (' + M.fechaBonita(a.fecha) + ').' : '\nEs tu único registro; con el próximo te digo cuánto cambió.'), extra);
  }

  function misPagos(estado, hoy, gastado) {
    var m = L.estadoMensualidad(estado, hoy);
    var extra = { privada: true, acciones: [boton('Ver mi mensualidad', 'perfil')] };
    if (!m.tiene) return respuesta('Aún no has registrado el pago de tu mensualidad. Anótalo en Perfil.', extra);
    var pagos = (estado.mensualidades || []).filter(function (p) { return p.monto; });
    if (gastado && pagos.length) return respuesta('Has anotado ' + plural(pagos.length, 'pago', 'pagos') + ' por ' + pesos(pagos.reduce(function (t, p) { return t + p.monto; }, 0)) + ' en total.', extra);
    return respuesta('Tu último pago: ' + M.fechaBonita(m.pago) + (m.monto ? ', ' + pesos(m.monto) : ' (sin valor anotado)') + '.\n' +
      (m.estado === 'vencida' ? 'Tu mensualidad venció el ' + M.fechaBonita(m.vence) + '. Toca pagar.'
        : 'Tu mensualidad vence el ' + M.fechaBonita(m.vence) + (m.dias ? ' (' + (m.dias === 1 ? 'falta 1 día' : 'faltan ' + m.dias + ' días') + ').' : ' (hoy).')), extra);
  }

  function asistencia(q, estado, hoy) {
    var fechas = Array.from(L.fechasDeGym(estado)).filter(function (f) { return f <= hoy; }).sort();
    var extra = { acciones: [boton('Ver mi asistencia', 'asistencia')], sugerencias: ['¿Cómo voy este mes?'] };
    function que(f) {
      var hechos = [];
      estado.entrenos.forEach(function (r) { if (r.fecha === f && !r.soloPeso) hechos.push('• ' + r.ejercicio + ': ' + r.series + ' × ' + r.reps + ' con ' + kilos(r.peso)); });
      var zonas = M.delDia(estado, f).zonas.join(', ');
      return (zonas ? ' Trabajaste ' + zonas + '.' : '') + (hechos.length ? '\n' + hechos.slice(0, 10).join('\n') : '');
    }
    function lista(f) { return '• ' + M.fechaBonita(f) + (M.delDia(estado, f).zonas.length ? ': ' + M.delDia(estado, f).zonas.join(', ') : ''); }
    if (/racha|seguid[oa]s/.test(q)) {
      // Un día sin ir hoy todavía no corta la cuenta.
      var dia = fechas.indexOf(hoy) !== -1 ? hoy : sumarDias(hoy, -1), n = 0;
      while (fechas.indexOf(dia) !== -1) { n += 1; dia = sumarDias(dia, -1); }
      var semanas = Metas.rachaSemanas(estado, hoy);
      return respuesta('Llevas ' + plural(semanas, 'semana', 'semanas') + ' cumpliendo tu plan y ' + plural(n, 'día seguido', 'días seguidos') + ' entrenando.', extra);
    }
    if (/cardio/.test(q)) {
      var c = (estado.cardios || []).filter(function (x) { return x.fecha.slice(0, 7) === hoy.slice(0, 7) && x.fecha <= hoy; });
      return respuesta(c.length ? 'Este mes llevas ' + c.reduce(function (t, x) { return t + x.minutos; }, 0) + ' minutos de cardio en ' + plural(c.length, 'día', 'días') + '.'
        : 'Este mes no has anotado cardio.', extra);
    }
    var mes = mesPedido(q, hoy);
    if (mes) {
      var deMes = fechas.filter(function (f) { return f.slice(0, 7) === mes; });
      return respuesta(deMes.length ? 'En ' + nombreMes(mes) + ' fuiste ' + plural(deMes.length, 'día', 'días') + ':\n' + deMes.map(lista).join('\n') : 'No tienes días registrados en ' + nombreMes(mes) + '.', extra);
    }
    if (/semana/.test(q)) {
      var lunes = sumarDias(hoy, -diaDe(hoy) - (/pasada|anterior/.test(q) ? 7 : 0)), fin = sumarDias(lunes, 6);
      var cual = /pasada|anterior/.test(q) ? 'La semana pasada' : 'Esta semana';
      var dias = fechas.filter(function (f) { return f >= lunes && f <= fin; });
      return respuesta(dias.length ? cual + (/pasada|anterior/.test(q) ? ' fuiste ' : ' has ido ') + plural(dias.length, 'día', 'días') + ':\n' + dias.map(lista).join('\n') : cual + ' no tienes días registrados.', extra);
    }
    var i = DIAS.findIndex(function (d) { return q.indexOf(d) !== -1; });
    var fecha = /anteayer|antier/.test(q) ? sumarDias(hoy, -2) : /\bayer\b/.test(q) ? sumarDias(hoy, -1)
      : i !== -1 ? sumarDias(hoy, -((diaDe(hoy) - i + 7) % 7 || 7)) : /\bhoy\b/.test(q) ? hoy : fechas[fechas.length - 1];
    if (!fecha) return respuesta('Aún no tienes entrenos registrados.', extra);
    var cuando = fecha === hoy ? 'hoy' : M.fechaBonita(fecha);
    var pregunto = /\bayer\b|anteayer|antier|\bhoy\b/.test(q) || (i !== -1 && /\bfui\b|\bido\b/.test(q));
    if (!pregunto && fechas.indexOf(fecha) !== -1) return respuesta((i !== -1 ? 'El ' : 'Tu último entreno: ') + cuando + '.' + que(fecha), extra);
    return respuesta(fechas.indexOf(fecha) !== -1 ? (fecha === hoy ? 'Sí, hoy ya fuiste.' : 'Sí, fuiste el ' + cuando + '.') + que(fecha)
      : fecha === hoy ? 'Hoy todavía no tienes registro de haber ido.' : 'No tienes registro de haber ido el ' + cuando + '.', extra);
  }

  var MI_PESO = new RegExp(['\\bmis? (?:ultimos? )?pesos?\\b', '\\bpeso (?:actual|corporal)\\b', '\\bque peso tengo\\b', '\\b(?:cuanto|cuantos kilos) (?:es que |estoy |yo )?pes(?:o|aba|ando)\\b(?! (?:le|hay|para)\\b)',
    '\\b(?:he|cuanto|cuantos kilos|si) (?:he )?(?:bajado|subido|perdido|aumentado|baje|subi|perdi)\\b', '(?:baje|subi|bajado|subido) de peso', '^(?:el )?peso$', '\\bpeso (?:mio|de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))\\b', 'adelgac|adelgazado|mas (?:flaca|delgada)|cambi\\w* de peso|estoy de peso'].join('|'));
  // Devuelve null si no pregunta por un dato suyo.
  function misDatos(q, limpio, estado, perfil, hoy) {
    if (/porque|por que|consejo|recomiend/.test(q)) return null;
    var dePesa = /levant|\balc|\balz|carg|\bpong|\busar?\b|\buso\b|maxim|debo|deberia|barra|mancuerna|maquina|muerto|\bse le\b/.test(q) || ejercicioNombrado(q, estado).length > 0;
    if (!/mercado|comida|suplement/.test(q) &&
        (/mensualidad|\bvenci(?:o|do|miento)\b|(?:ultima vez que|faltan? (?:\w+ )?para) pag|estoy al dia\b|(?:he )?gast(?:ado|e) en (?:el )?(?:gym|gimnasio)|cuanto debo (?:\w+ )?(?:gym|gimnasio)|\b(?:ya|cuando|cuanto|cada cuanto|ultimo|proximo|mis?) (?:\w+ ){0,2}?pag(?:ue|o|os|ar|aba)\b|pag(?:ue|o|ar|os) (?:\w+ ){0,2}?(?:gym|gimnasio|mes)\b/.test(q) ||
        /vence/.test(q) || /(?:quedan?|faltan?) (?:\w+ ){0,3}?(?:gym|gimnasio|mes pago)\b|(?:cuesta|vale) (?:\w+ ){0,2}?(?:gym|gimnasio)\b/.test(q))) return misPagos(estado, hoy, /gastado|gaste/.test(q));

    if (/\bestatura\b|\bmi altura\b|mido de (?:alto|estatura)|que tan alta/.test(q)) {
      return respuesta(perfil && perfil.estatura ? 'Tu estatura: ' + perfil.estatura + ' cm.' : 'Aún no has anotado tu estatura. Va en tu perfil.', { privada: true, acciones: [boton('Ver mi perfil', 'perfil')] });
    }
    if (/que edad tengo|cuantos anos tengo|\bmi edad\b/.test(q)) {
      return respuesta(perfil && perfil.nacimiento ? 'Tienes ' + Salud.edad(perfil.nacimiento, hoy) + ' años.' : 'Aún no has anotado tu fecha de nacimiento. Va en tu perfil.', { privada: true, acciones: [boton('Ver mi perfil', 'perfil')] });
    }
    if (/cuando (?:fue )?(?:la ultima vez que )?me (?:medi|pese|mido|peso)\b/.test(q)) {
      var up = estado.peso.slice(-1)[0], um = estado.medidas.slice(-1)[0];
      return respuesta('Último peso: ' + (up ? M.fechaBonita(up.fecha) : 'sin registros') + '.\nÚltimas medidas: ' + (um ? M.fechaBonita(um.fecha) : 'sin registros') + '.',
        { privada: true, acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' })] });
    }
    var comoLograr = /como (?:puedo |hago para )?(?:baj|sub|reduc|aument|logr|mejor|gan|pierd|perd)/.test(q);
    var suParte = PARTES.find(function (p) { return p[1].test(q); });
    if (suParte && /\bmiden?\b|\bmido\b/.test(q) && !comoLograr) return miMedida(suParte[0], estado, hoy);
    if (!dePesa && !comoLograr) {
      var cambioCuerpo = /\b(?:baj|sub|perd|aument|cambi|reduc)(?:e|i|ado|ido|io)\b/.test(q);
      if (cambioCuerpo && suParte && !/rutina|entreno|dia/.test(q)) return miMedida(suParte[0], estado, hoy);
      if ((cambioCuerpo && /medidas/.test(q)) || (/\bcuanto peso\b/.test(q) && /\bcuanto mido\b/.test(q))) return cuerpo(estado);
      if (MI_PESO.test(q) && !/peso ideal/.test(q)) return miPeso(q, estado, hoy);
      var parte = PARTES.find(function (p) { return p[1].test(q); });
      if (parte && (/\bmid[eo]n?\b|\bmedi(?:da|das|a)?\b|cuanto tengo de/.test(q) || (/\bmis? (?:cintura|cadera|muslo|pantorrilla|busto|brazo)s?\b/.test(q) && /cuanto|cual|como (?:va|esta)|^mis? /.test(q)))) return miMedida(parte[0], estado, hoy);
      if (/^(?:cual(?:es)? (?:es|son) |dime |ver |muestrame )?mis medidas|\bcuanto mido$/.test(limpio)) return cuerpo(estado);
    }

    // Su plan: qué hay cada día.
    var zona = zonasEn(q)[0];
    if (/^(?:cual es |como es |muestrame |dime |ver |quiero ver )?(?:mi|toda mi) (?:rutina|plan)(?: (?:completa|actual|semanal|de la semana|de entrenamiento))?$/.test(limpio) || /que rutina (?:tengo|hago|estoy)/.test(q)) {
      return estado.rutina.length ? respuesta('Tu rutina de la semana:\n' + textoDeSemana(estado, hoy), { acciones: [boton('Ver mi rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] })
        : respuesta('Aún no tienes rutina. Créala en Rutina con tu perfil.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    if (zona && /(?:que|cuales|cual) dias? (?!.*(?:fui|hice|entrene))|cuando (?:me )?(?:toca|hago|entreno|trabajo|es|va|tengo)\b/.test(q)) {
      var cuales = D.sesiones(estado).filter(function (s) { return zonasDe(estado, s).indexOf(zona.zona) !== -1; });
      return respuesta(cuales.length ? M.nombre(zona.zona) + ' va ' + (cuales.length > 1 ? 'estos días: ' : 'el ') + cuales.map(function (s) { return L.DIAS[s.dia].toLowerCase(); }).join(' y ') + '.'
        : 'En tu rutina no hay un día de ' + zona.zona + '.', { acciones: cuales.length ? [boton('Ver ese día', 'rutina', { dia: cuales[0].dia })] : [boton('Ir a Rutina', 'rutina')] });
    }
    if (!zona && !DIAS.some(function (d) { return q.indexOf(d) !== -1; }) && !/manana|ayer|\bcambi|otr[oa]s?\b|alternativ/.test(q) &&
        /(?:que|cuantos|cuales) ejercicios (?:\w+ )?(?:tengo|me tocan|hago|hay|son|debo hacer|tocan)|^(?:los |mis )?ejercicios de hoy/.test(q)) {
      if (!estado.rutina.length) return sinRutina();
      // La misma sesión que responde "¿qué me toca hoy?", aunque no sea la del día de la semana.
      var dHoy = decisionDeHoy(estado, perfil, hoy), diaHoy = dHoy.tipo === 'entrenar' ? dHoy.dia : dHoy.tipo === 'preguntar' ? dHoy.sesion.dia : null;
      if (diaHoy === null && !dHoy.libre) return deHoy(estado, perfil, hoy);
      if (diaHoy !== null && diaHoy !== L.diaFuente(estado, diaDe(hoy), hoy)) {
        var suya = D.sesiones(estado).find(function (s) { return s.dia === diaHoy; });
        return respuesta('Hoy tienes ' + plural(suya.ejercicios.length, 'ejercicio', 'ejercicios') + ' de ' + nombreSesion(estado, suya.dia, suya.titulo) +
          (estado.eleccion && estado.eleccion.fecha === hoy ? ', la que escogiste:\n' : ':\n') +
          suya.ejercicios.map(function (x) { return '• ' + x.nombre + ': ' + x.series + ' × ' + x.reps + sufijo(x.unidad); }).join('\n'), { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo caliento hoy?'] });
      }
      var fuente = L.diaFuente(estado, diaDe(hoy), hoy), n = estado.rutina.filter(function (x) { return x.dia === fuente; }).length;
      return respuesta((n ? 'Hoy tienes ' + plural(n, 'ejercicio', 'ejercicios') + '.\n' : '') + textoDelDia(estado, diaDe(hoy), hoy), { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo caliento hoy?', 'Hoy quiero hacer otra cosa'] });
    }

    if (/(?:que|cuales) dias (?:me toca )?(?:entreno|entrenar|voy|tengo que ir|hay entreno)\b/.test(q) && !zona && estado.rutina.length) {
      return respuesta(textoDeSemana(estado, hoy), { acciones: [boton('Ver mi rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (/(?:cuando|cual|que dias?) (?:\w+ ){0,3}?(?:dias? libres?|descanso)\b/.test(q) && !/cambi/.test(q)) return descansar(q, estado);
    if (/que (?:musculos?|parte) (?:\w+ )?(?:trabajo|entreno|hago|toca) hoy|^hoy que (?:hay|toca|hago|entreno)$|(?:primer ejercicio|por donde empiezo)/.test(limpio)) {
      if (/primer/.test(q)) {
        var dp = decisionDeHoy(estado, perfil, hoy), p1 = dp.tipo === 'entrenar' ? dp.ejercicios[0].ejercicio : dp.tipo === 'preguntar' ? dp.sesion.ejercicios[0] : null;
        if (p1) return respuesta('Hoy empiezas con ' + p1.nombre + ': ' + p1.series + ' × ' + p1.reps + sufijo(p1.unidad) + '. Primero calienta.', { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo se hace ' + p1.nombre + '?', '¿Cómo caliento hoy?'] });
      }
      return deHoy(estado, perfil, hoy);
    }
    // "¿Qué me tocaba ayer?" y "pasado mañana": el día pedido, no hoy.
    var salto = /pasado manana/.test(q) ? 2 : /\btocaba\b/.test(q) && /anteayer|antier/.test(q) ? -2 : /\btocaba\b/.test(q) && /\bayer\b/.test(q) ? -1 : 0;
    if (salto && /toca|hago|entren|rutina|hay|ejercicio/.test(q)) {
      if (!estado.rutina.length) return sinRutina();
      var otroDia = sumarDias(hoy, salto);
      return respuesta(textoDelDia(estado, diaDe(otroDia), otroDia), { acciones: [boton('Ver ese día', 'rutina', { dia: diaDe(otroDia) })], sugerencias: ['¿Qué me toca hoy?'] });
    }
    var conNombre = ejercicioNombrado(q, estado);
    if (conNombre.length && /que (?:sigue|va|hay|hago) despues/.test(q)) {
      var delDia = estado.rutina.filter(function (x) { return x.dia === conNombre[0].dia; }), sig = delDia[delDia.findIndex(function (x) { return x.id === conNombre[0].id; }) + 1];
      return respuesta(sig ? 'Después de ' + conNombre[0].nombre + ' sigue ' + sig.nombre + ': ' + sig.series + ' × ' + sig.reps + sufijo(sig.unidad) + '.' : conNombre[0].nombre + ' es el último de ese día. Después, estira.', { acciones: [boton('Ver en mi rutina', 'rutina', { dia: conNombre[0].dia })] });
    }
    var alzados = estado.entrenos.filter(function (r) { return r.fecha <= hoy && r.peso > 0; });
    function mayor(l) { return l.reduce(function (a, b) { return b.peso > a.peso ? b : a; }); }
    if (/record|\bmaximo\b|mas (?:he )?(?:levant|alz)|levant\w* mas\b|alz\w* mas\b/.test(q) && !/porque|como|quiero|hoy/.test(q)) {
      var suyos = conNombre.length ? alzados.filter(function (r) { return conNombre.some(function (x) { return L.claveEjercicio(x.nombre) === L.claveEjercicio(r.ejercicio); }); }) : alzados;
      if (!suyos.length) return respuesta('Aún no has registrado peso' + (conNombre.length ? ' en ' + conNombre[0].nombre : '') + '. Anótalo al entrenar y aquí te digo tu récord.', { acciones: [boton('Ir a Rutina', 'rutina')] });
      var tope = mayor(suyos);
      return respuesta('Tu mayor peso registrado' + (conNombre.length ? '' : ' es en ' + tope.ejercicio) + ': ' + kilos(tope.peso) + (conNombre.length ? ' en ' + tope.ejercicio : '') + ' (' + M.fechaBonita(tope.fecha) + ').',
        { acciones: [boton('Ver gráfica', 'progreso', { seccion: 'fuerza', ejercicio: L.claveEjercicio(tope.ejercicio) })] });
    }

    // Lo que ya hizo.
    if (/que hice la ultima vez|(?:llevo|hace cuanto|cuantos dias) (?:\w+ )?(?:sin|no) (?:ir|voy|entren)/.test(q)) {
      var ultimo = M.textoUltimo(estado, hoy);
      return /que hice/.test(q) && ultimo ? asistencia('mis entrenos', estado, hoy) : respuesta(ultimo || 'Aún no tienes entrenos registrados en tu asistencia.', { acciones: [boton('Ver mi asistencia', 'asistencia')], sugerencias: ['¿Qué me aconsejas hoy?'] });
    }
    var pasado = /\bfui\b|\bhe ido\b|\bido al\b|\bentrene\b|\bhe entrenado\b|\basisti|\btrabaje\b|\bhice\b|\bfalte\b/.test(q);
    if (!/puedo|debo|deberia|conviene/.test(q) &&
        (/\bracha\b|(?:llevo|dias|semanas) (?:\w+ )?seguid[oa]s/.test(q) || (/cardio/.test(q) && /cuanto|minutos/.test(q) && /llevo|hice|he hecho|este mes/.test(q)) ||
        (pasado && !zona && !ejercicioNombrado(q, estado).length && (/semana|\bhoy\b|anteayer|antier|\bmes pasado\b/.test(q) || (/\bayer\b/.test(q) && /\bfui\b|he ido/.test(q)) || DIAS.some(function (d) { return q.indexOf(d) !== -1; }) || mesPedido(q, hoy))) ||
        (/\b(?:mi|mis) (?:ultimos? )?entrenos?\b/.test(q) && !/cambi|otr[oa]|gusta|quiero|aburr/.test(q)) || /que levante la ultima|cuanto levante la ultima/.test(q))) return asistencia(q, estado, hoy);
    return null;
  }

  // ---------- Cambiar el plan de hoy ----------
  var PALABRA_ZONA = [[/^(?:piernas?|femoral(?:es)?|cuadriceps|pantorrillas?|gemelos)$/, 'pierna'], [/^(?:gluteos?|cola|nalgas?)$/, 'glúteo'], [/^espalda$/, 'espalda'], [/^pecho$/, 'pecho'], [/^hombros?$/, 'hombro'],
    [/^(?:brazos?|biceps?|triceps?|antebrazos?)$/, 'brazos'], [/^(?:abdomen|abdominal(?:es)?|abs)$/, 'abdomen']];
  // Los músculos nombrados y qué dice de cada uno: 'quiere', 'rechaza', 'hecho' (ya lo entrenó) o 'nombra'.
  // Se lee la frase completa: "hoy toca espalda pero quiero pierna", "quiero pierna no espalda", "la espalda me aburre".
  function zonasEn(q) {
    var lista = [], modo = 'nombra', mueve = /para (?:hoy|ahora)\b/.test(q);
    var w = q.replace(/tren inferior/g, 'pierna gluteo').replace(/tren superior/g, 'espalda pecho hombro brazo').match(/[a-z0-9]+|[,.;?!]/g) || [];
    function esZona(p) { return !!p && PALABRA_ZONA.some(function (z) { return z[0].test(p); }); }
    function rechazar(modos) { lista.forEach(function (x) { if (modos.indexOf(x.modo) !== -1) x.modo = 'rechaza'; }); }
    w.forEach(function (p, i) {
      var sigue = w[i + 1] || '', antes = w[i - 1] || '', trozo = w.slice(i, i + 5).join(' ');
      if (/^(?:no|tampoco)$/.test(p)) {
        if (/^no (?:se si|puedo decidir)/.test(trozo)) { if (/^no se si (?:hacer|entrenar|hago)/.test(trozo)) modo = 'quiere'; return; }
        // "espalda no, mejor pierna" rechaza la anterior; "pierna no espalda", la que sigue.
        if (esZona(antes) && !esZona(sigue)) {
          lista[lista.length - 1].modo = 'rechaza';
          if (sigue === ',') { modo = 'quiere'; return; }
        }
        else if (/^(?:no (?:la |lo |me )?(?:quiero|provoca|gusta|apetece|tengo ganas))/.test(trozo)) rechazar(['nombra']);
        modo = 'rechaza';
      } else if (/^(?:dejar|dejarl[oa]|salt\w*)$/.test(p) && modo === 'rechaza') modo = 'quiere'; // "no quiero dejar de hacer espalda"
      else if (/^(?:sin|menos|nada|excepto|odio|pereza|evit\w*|salt\w*|dejemos|dejo|dejar|pas(?:ar|o|emos)|mover)$/.test(p) || (/^(?:vez|lugar)$/.test(p) && antes === 'en') || (/^(?:cambi|reemplaz|sustitu)/.test(p) && !mueve) || /^aburr/.test(p)) {
        if (/^(?:pereza|aburr)/.test(p)) rechazar(['nombra']);
        modo = 'rechaza';
      } else if (/^(?:si|con)$/.test(p) && esZona(sigue) && modo === 'rechaza' && lista.length) modo = 'quiere';
      else if (/^(?:hice|entrene|trabaje|hicimos)$/.test(p)) modo = 'hecho';
      // "Mejor pierna que espalda", "me gusta más pierna que espalda".
      else if (p === 'que' && (esZona(sigue) || esZona(w[i + 2])) && esZona(antes) && /\b(?:mejor|mas|prefiero)\b/.test(w.slice(0, i).join(' '))) { lista[lista.length - 1].modo = 'quiere'; modo = 'rechaza'; }
      else if (/^[,.;?!]$/.test(p)) { if (modo === 'hecho' || esZona(antes)) modo = modo === 'rechaza' ? 'rechaza' : 'nombra'; }
      else if (/^(?:mejor|prefiero|sino|pero|por|aconsej\w*|recomiend\w*|sugier\w*)$/.test(p)) modo = 'quiere';
      else if (/^(?:quiero|quisiera|puedo|hago|hacer|entrenar|dame|hagamos)$/.test(p) && (modo !== 'rechaza' || lista.some(function (x) { return x.modo === 'rechaza'; })) && antes !== 'no') {
        if (/^(?:quiero|quisiera|puedo|dame|hagamos)$/.test(p) || modo !== 'nombra') modo = 'quiere';
      }
      PALABRA_ZONA.forEach(function (z) { if (z[0].test(p)) lista.push({ zona: z[1], palabra: p.replace(/s$/, ''), modo: sigue === 'manana' && /\bhoy\b/.test(q) ? 'hecho' : modo, i: i }); });
    });
    // "Me toca espalda pero quiero pierna": lo que tocaba queda descartado.
    if (/\btoca(?:ba)?\b/.test(q) && lista.some(function (x) { return x.modo === 'quiere'; })) rechazar(['nombra']);
    var fuera = lista.filter(function (x) { return x.modo === 'rechaza'; }).map(function (x) { return x.zona; });
    return lista.filter(function (x) { return x.modo === 'rechaza' || fuera.indexOf(x.zona) === -1; });
  }

  // La rutina de ejemplo no trae códigos: los músculos se reconocen por el nombre del ejercicio.
  function zonasDe(estado, s) {
    var zonas = [];
    s.ejercicios.forEach(function (x) {
      var e = R.porId(codigoDe(x)), z = e && M.ZONA_DE[e.patron];
      if (z && zonas.indexOf(z) === -1) zonas.push(z);
    });
    return zonas;
  }
  function nombreSesion(estado, dia, titulo) {
    if (L.DIAS.indexOf(titulo) === -1) return titulo;
    var s = D.sesiones(estado).find(function (x) { return x.dia === dia; });
    var zonas = s ? zonasDe(estado, s) : [];
    return 'el entreno del ' + L.DIAS[dia].toLowerCase() + (zonas.length ? ' (' + zonas.join(', ') + ')' : '');
  }
  function sesionDeZona(estado, z) {
    var lista = D.sesiones(estado);
    function titulo(s) { return sinTildes(s.titulo); }
    return lista.find(function (s) { return titulo(s).indexOf(z.palabra) === 0; }) || lista.find(function (s) { return titulo(s).indexOf(z.palabra) !== -1; }) ||
      lista.find(function (s) { return zonasDe(estado, s)[0] === z.zona; }) || lista.find(function (s) { return zonasDe(estado, s).indexOf(z.zona) !== -1; }) || null;
  }

  var OTRA_COSA = /dame (?:\w+ )?opciones|canse de (?:la|esta) (?:misma )?rutina|(?:quiero|puedo) cambiar (?:el entreno|la sesion)|\bmas opciones\b|me aburr\w* (?:\w+ ){0,3}?(?:rutina|entreno|ejercicios)|(?:rutina|entreno) (?:diferente|distint[ao]|nuev[ao])|\best[oae] otr[oa]\b|lo puedo cambiar|puedo cambiarl[oa]|se puede cambiar|\botr[ao]s? (?:cosas?|entrenos?|entrenamientos?|musculos?|grupos?|rutinas?|zonas?|opcion(?:es)?|ejercicios?|partes?)|\balgo (?:diferente|distinto|mas)\b|que (?:mas|otra cosa) puedo (?:hacer|entrenar)|cambi\w* (?:\w+ ){0,3}?(?:rutina|entreno|entrenamiento|plan|dia|lo de hoy|lo que toca)\b|no me gusta (?:\w+ ){0,3}?(?:hoy|rutina|entreno|toca)|aburrid\w* (?:\w+ ){0,3}?(?:rutina|entreno|ejercicios)|no quiero (?:hacer |entrenar )?(?:eso|esto|esta|esta rutina|esa rutina|lo de hoy|lo que (?:me )?toca)|\balternativas?\b/;
  var NO_ENTRENAR = /^(?:hoy )?quiero descansar(?: hoy)?$|(?:tengo pereza de|no (?:quiero|tengo ganas de|me provoca|pienso|voy a)|sin ganas de|me da pereza|que pereza) (?:hoy )?(?:ir a |ir al |a )?(?:entrenar|ir|gym|gimnasio|hacer nada|hacer ejercicio)\b(?! (?:pierna|gluteo|espalda|pecho|hombro|brazo|bicep|tricep|abdomen))/;
  var DE_COMIDA = /\b(?:comer|comidas?|calorias?)\b|\bque (?:puedo )?como\b|desayun|almuerz|almorz|\bcen(?:a|ar|o)\b|merienda|\bplato|\bmenu\b|receta|mercado|proteina|suplement/;

  // Los cambios que el menú ya trae para los platos de hoy.
  function otrosPlatos(q, estado, perfil, hoy) {
    var m = N.menuDelDia(diaPedido(q, hoy), perfil, estado, hoy);
    if (m.permisos.nivel === 'nada') return null;
    var i = [/desayun/, /almuerz/, /merienda/, /\bcena/].findIndex(function (r) { return r.test(q); });
    var platos = i === -1 ? m.platos : [m.platos[i]];
    return respuesta('Cambios que propone tu menú:\n' + platos.map(function (p) { return '• ' + p.comida + ' (' + p.nombre + '): ' + p.sustituto; }).join('\n'), { acciones: [boton('Ver el menú', 'comida', {})] });
  }

  var OTRO_PLATO = /quiero comer otra|no quiero (?:ese|este|el) (?:desayuno|almuerzo|merienda)|no quiero es[ae] cena|no me gusta (?:el|la|ese|esa) (?:desayuno|almuerzo|merienda|cena)|otr[ao] (?:desayuno|almuerzo|merienda|cena|comida)/;
  var COMIDA_APARTE = /puedo comer|calorias?|engorda|(?:antes|despues) de (?:entren|ir|hacer|el gym)/;

  // Consejo para un músculo: "cómo hago crecer los glúteos", "un consejo para mis piernas".
  function mejorarZona(estado, zona) {
    var dias = D.sesiones(estado).filter(function (s) { return zonasDe(estado, s).indexOf(zona.zona) !== -1; });
    return respuesta('Para trabajar mejor ' + zona.zona + ': ' + (dias.length ? 'cumple lo que tienes el ' + dias.map(function (s) { return L.DIAS[s.dia].toLowerCase(); }).join(' y ') : 'suma ejercicios de ' + zona.zona + ' a tu rutina') +
      ', sube el peso cuando completes todas las repeticiones y deja descansar el músculo entre sesiones. El cambio se nota con semanas de constancia.',
      { acciones: [dias.length ? boton('Ver ese día', 'rutina', { dia: dias[0].dia }) : boton('Ir a Rutina', 'rutina')], sugerencias: ['Otros ejercicios de ' + zona.zona] });
  }
  var CONSEJO_DE_ZONA = /\bconsejos? (?:para |de |sobre )?(?:crecer |mejorar |trabajar |entrenar |tonificar )?(?:mis? |las? |los |el )?(\w+)/;
  function consejoDeZona(q) { var m = CONSEJO_DE_ZONA.exec(q); return m && zonasEn(m[1])[0] || null; }
  var PIDE_CONSEJO = /que me pongo a hacer|(?:dame|quiero|necesito) (?:un )?consejo|^(?:y )?cual me (?:recomiendas|aconsejas)$|no quiero descansar|entrenar (?:hoy )?aunque|^\W*(?:ayer|antier|anteayer) .*(?:que (?:hago|entreno|me toca))|me (?:aconsejas|recomiendas|sugieres) (?:algo|que)|no se que (?:hacer|entrenar)(?: hoy)?$|(?:quiero|puedo|voy a) (?:ir a )?entrenar(?: hoy)?$|(?:quiero|puedo) ir al (?:gym|gimnasio)(?: hoy)?$|ya (?:llegue|estoy) (?:\w+ )?(?:gym|gimnasio)|que (?:me )?(?:aconsejas|recomiendas|sugieres|propones)(?: (?:hoy|entrenar|hacer|entrenar hoy|hacer hoy|para hoy))?$|(?:aconsejame|recomiendame|sugiereme) (?:algo|que (?:hacer|entrenar)|un entreno)|que (?:deberia|debo|puedo) (?:entrenar|hacer) hoy|que entreno (?:me )?(?:conviene|recomiendas|aconsejas)/;

  function cambiarPlan(q, estado, perfil, hoy) {
    var descarta = zonasEn(q).some(function (z) { return z.modo === 'rechaza'; });
    if (DE_COMIDA.test(q) || /^\W*(?:y )?por ?que\b|(?:cambi|cual|cuando).*dia (?:libre|de descanso)/.test(q) || (/por ?que/.test(q) && !descarta)) return null;
    // Si nombra un ejercicio ("cambia el hip thrust"), eso va por otro lado.
    var sinMusculos = q.split(/[^a-z0-9]+/).filter(function (p) { return !PALABRA_ZONA.some(function (z) { return z[0].test(p); }); }).join(' ');
    var zonas = zonasEn(q);
    if (ejercicioNombrado(sinMusculos, estado).length && !/\bcardio\b/.test(q)) return null;
    var rechaza = zonas.filter(function (z) { return z.modo === 'rechaza'; });
    var quiere = zonas.filter(function (z) { return z.modo !== 'rechaza' && z.modo !== 'hecho'; });
    var otra = OTRA_COSA.test(q);
    if (/como (?:se|hago|hacer)|calent|calient|estir|video|tecnica|cuant|cuando|que dia|ultima vez|duele|\barma|crea|quit|agreg|peso/.test(q) && !rechaza.length && !/cardio|menos peso/.test(q)) return null;
    // "¿Puedo entrenar hoy lo de mañana?"
    var de = q.match(/(?:puedo|quiero|hago|hacer|entrenar) (?:\w+ ){0,3}?(?:lo|la rutina|el entreno|la sesion) del? (manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/);
    if (de) {
      var cualDia = de[1] === 'manana' ? L.diaFuente(estado, diaDe(sumarDias(hoy, 1)), sumarDias(hoy, 1)) : DIAS.indexOf(de[1]);
      if (D.sesiones(estado).some(function (s) { return s.dia === cualDia; })) return aconsejar({ dia: cualDia }, estado, perfil, hoy);
      return respuesta('Ese día no tiene entreno en tu rutina.', { acciones: [boton('Ver mi rutina', 'rutina')], sugerencias: ['¿Qué me aconsejas hoy?'] });
    }
    if (/cardio/.test(q) && /quiero|puedo|voy a|mejor|es bueno|prefiero|debo|deberia/.test(q) && !/llevo|hice/.test(q)) return cardio(estado, perfil, hoy);
    if (/(?:algo|entreno|rutina|sesion) (?:mas |muy )?(?:suave|liviano|facil|tranquilo)|menos peso/.test(q) && !zonas.length) {
      return respuesta('Claro, hoy va suave: en Rutina toca "Cansada" y la app te baja series y peso en la misma sesión.', { acciones: [boton('Ir a Rutina', 'rutina'), boton('Hoy quiero descansar', 'descansar')], sugerencias: ['Hoy quiero hacer otra cosa'] });
    }
    if (/\b(?:en|desde) (?:la |mi )?casa\b|sin maquinas?\b/.test(q)) return enCasa(estado, perfil, hoy);
    if (/cambiar (?:solo )?un ejercicio/.test(q)) return cualCambio(estado, perfil, hoy, '¿Cuál quieres cambiar?');
    if (/full body|cuerpo completo|\bdos musculos\b/.test(q)) {
      return respuesta('Puedes trabajar varios músculos el mismo día; tus sesiones ya combinan los que se llevan bien. No sumes dos sesiones completas en un día: es mucho para recuperarte.', { acciones: [boton('Ver mi rutina', 'rutina')], sugerencias: ['¿Qué me aconsejas hoy?'] });
    }
    if (/\b(?:mover|pasar|correr|dejar|dejemos|cambiar)\b.*(?:para|por) (?:el )?(?:manana|otro dia|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(q) && !zonas.length) {
      return respuesta('Si hoy no vas, toca descansar y otro día escoges esa sesión desde el chat o en Rutina. Para mover tu día libre, en Rutina toca "Cambiar mi día libre esta semana".', { acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')], sugerencias: ['Hoy quiero hacer otra cosa'] });
    }
    if (NO_ENTRENAR.test(q) && !otra && !zonas.length) {
      return respuesta('Está bien, descansar también cuenta. Si es por cansancio, en Rutina puedes marcar "Cansada" o "Poco tiempo" y te la hago más corta.',
        { acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')], sugerencias: ['Hoy quiero hacer otra cosa'] });
    }
    if (quiere.length && (rechaza.length || /\by si\b|\bsi (?:mejor )?(?:hago|entreno)|\bmejor\b|prefiero|quiero|quisiera|puedo|\bhago\b|\bentreno\b|cambi|ganas de|aconsej|recomiend|no se si|conviene|me toca (?:\w+ )+o |buena idea|esta bien (?:si|hacer)|\botr[ao]s? ejercicios?\b|\balternativa/.test(q))) {
      if (/\botr[ao]s? ejercicios?\b|\balternativas?\b/.test(q)) return ideas(quiere[0].zona, estado, perfil, hoy);
      if (quiere.length > 1 && /\w o (?:de |la |el |mejor )?(?:pierna|gluteo|espalda|pecho|hombro|brazo|bicep|tricep|abdomen)|tren (?:inf|sup)erior/.test(q)) return entreVarias(quiere, estado, perfil, hoy);
      if (!/ejercicio/.test(q)) return aconsejar(quiere[0], estado, perfil, hoy, rechaza.length > 0, rechaza);
      return null;
    }
    if (rechaza.length || otra) return alternativas(rechaza, estado, perfil, hoy);
    // Pide consejo a secas: lo que toca hoy, con su razón, y cómo cambiarlo.
    if (!consejoDeZona(q) && PIDE_CONSEJO.test(q.replace(/[^a-z0-9]+$/, ''))) return consejo(estado, perfil, hoy);
    return null;
  }

  // Los ejercicios de hoy, para que diga cuál.
  function cualCambio(estado, perfil, hoy, antes) {
    var d = decisionDeHoy(estado, perfil, hoy);
    var lista = d.tipo === 'entrenar' ? d.ejercicios.map(function (x) { return x.ejercicio; }) : d.tipo === 'preguntar' ? d.sesion.ejercicios : [];
    return respuesta(antes + (lista.length ? '' : ' Dime el nombre y te digo con qué cambiarlo.'), { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: lista.slice(0, 8).map(function (x) { return '¿Con qué cambio ' + x.nombre + '?'; }) });
  }

  function enCasa(estado, perfil, hoy) {
    var d = decisionDeHoy(estado, perfil, hoy);
    if (d.tipo === 'no') return respuesta(d.texto, { acciones: [boton('Ir a Rutina', 'rutina')] });
    var lista = ['SQ1', 'CD1', 'EH2', 'CD4', 'ZA3'].filter(function (id) { return !R.chocaCon(id, perfil); }).map(function (id) { return R.porId(id); });
    if (!lista.length) return null;
    return respuesta('En casa, sin máquinas, puedes hacer 2 o 3 vueltas de:\n' + lista.map(function (e) { return '• ' + e.nombre + ': ' + e.tecnica + '.'; }).join('\n') + '\nCalienta antes y detente si algo duele.', {
      acciones: lista.slice(0, 3).map(function (e) { return boton('▶ ' + e.nombre, 'video', { catalogoId: e.id, nombre: e.nombre }); }), sugerencias: ['¿Cómo caliento hoy?']
    });
  }

  // Un ejercicio que no está en su rutina pero sí en la app: "¿cómo se hace una zancada?".
  function delCatalogo(q) {
    var m = q.match(/(?:como (?:se )?(?:hace|hago|hacer|es)|que es|video de|cambio|reemplazo|levanto en|encuentro) (?:l[ao]s? |el |un[ao]? |del |maquina de )*([a-z ]+?)\W*$/);
    if (!m) return null;
    var id = V.idDe(m[1]) || V.idDe(m[1].replace(/s\b/g, ''));
    return id ? R.porId(id) || null : null;
  }

  function cardio(estado, perfil, hoy) {
    var d = decisionDeHoy(estado, perfil, hoy);
    if (d.tipo === 'no') return respuesta(d.texto, { acciones: [boton('Ir a Rutina', 'rutina')] });
    return respuesta('Haz 20 a 25 minutos de cardio a un ritmo en el que puedas hablar; si también vas a hacer pesas, déjalo para el final. Anótalo en Asistencia.',
      { acciones: [boton('Ver mi asistencia', 'asistencia')], sugerencias: ['¿Qué me toca hoy?'] });
  }

  // La sesión que mejor le queda hoy, con su razón, y una segunda opción.
  function consejo(estado, perfil, hoy) {
    var d = decisionDeHoy(estado, perfil, hoy), base = deHoy(estado, perfil, hoy);
    if (!estado.rutina.length || d.tipo === 'no' || yaEntreno(estado, hoy)) return base;
    var dia = d.tipo === 'entrenar' ? d.dia : d.tipo === 'preguntar' ? d.sesion.dia : null;
    var e = elegibles(estado, perfil, hoy, [], dia), otra = e.lista[0];
    var hacer = otra ? [boton('Hacer ' + nombreSesion(estado, otra.dia, otra.titulo), 'elegir', { dia: otra.dia })] : [];
    base.sugerencias = ['Hoy quiero hacer otra cosa', '¿Cómo caliento hoy?'];
    if (dia === null) {
      return Object.assign(base, {
        texto: base.texto + (otra ? '\nSi igual quieres entrenar, te aconsejo ' + nombreSesion(estado, otra.dia, otra.titulo) + ': ' + tiempoSin(otra) + '.' : ''),
        acciones: hacer.concat(base.acciones)
      });
    }
    var toca = e.todas.find(function (x) { return x.dia === dia; });
    var suya = estado.eleccion && estado.eleccion.fecha === hoy && estado.eleccion.dia === dia;
    return Object.assign(base, {
      texto: 'Te aconsejo ' + nombreSesion(estado, dia, (d.sesion || d).titulo) + ': ' + (suya ? 'la escogiste para hoy' : (toca && toca.deHoy ? 'es la de hoy en tu semana y ' : '') + (toca ? tiempoSin(toca) : 'es lo que sigue')) + '.' +
        (otra ? '\nSi no la quieres, la segunda opción es ' + nombreSesion(estado, otra.dia, otra.titulo) + '.' : '') +
        (d.tipo === 'preguntar' ? '\nResponde en Rutina cómo llegas y te la ajusto.' : ''),
      acciones: base.acciones.slice(0, 1).concat(hacer)
    });
  }
  function tiempoSin(x) { return x.dias === 999 ? 'aún no la has registrado' : x.dias === 1 ? 'la hiciste ayer' : 'llevas ' + x.dias + ' días sin hacerla'; }

  // "¿Pecho o espalda?": la más descansada de las que nombró.
  function entreVarias(quiere, estado, perfil, hoy) {
    var orden = elegibles(estado, perfil, hoy, [], null).lista.map(function (x) { return x.dia; });
    function lugar(z) { var s = sesionDeZona(estado, z), i = s ? orden.indexOf(s.dia) : -1; return i === -1 ? 99 : i; }
    return aconsejar(quiere.slice().sort(function (a, b) { return lugar(a) - lugar(b); })[0], estado, perfil, hoy, true, []);
  }

  // Cuántas veces trabajó este mes el músculo principal de la sesión y si es el que más ha hecho.
  function delMes(estado, s, hoy) {
    var veces = {}, principal = zonasDe(estado, s)[0] || s.zonas[0];
    M.resumenMes(estado, hoy.slice(0, 7)).zonas.forEach(function (z) { if (z.zona !== 'cardio' && z.zona !== 'abdomen') veces[z.zona] = z.dias.length; });
    var mias = veces[principal] || 0, otras = Object.keys(veces).filter(function (z) { return z !== principal; }).map(function (z) { return veces[z]; });
    return { mias: mias, repetida: mias >= 2 && otras.length > 0 && mias > Math.max.apply(null, otras) };
  }

  // Las sesiones que sí se pueden aconsejar hoy: las mismas reglas que usa "¿puedo hacer pierna?".
  function elegibles(estado, perfil, hoy, fuera, excluida) {
    var sesiones = D.sesiones(estado), o = D.opciones(estado, perfil, hoy, chequeoDe(estado, hoy));
    function de(x) { return sesiones.find(function (y) { return y.dia === x.dia; }); }
    var lista = o.sesiones.filter(function (x) {
      return !x.imposible && !x.choca && x.dias > 2 && x.dia !== excluida && !zonasDe(estado, de(x)).some(function (z) { return fuera.indexOf(z) !== -1; });
    });
    var variadas = lista.filter(function (x) { return !delMes(estado, de(x), hoy).repetida; });
    return { lista: variadas.length ? variadas : lista, todas: o.sesiones, mucha: o.mucha };
  }

  // "¿Cómo anoto mi peso?", "¿cómo subo glúteo?": preguntan cómo hacerlo, no el dato.
  function comoLoHago(q, estado, perfil, hoy) {
    if (!/\b(?:como|donde)\b/.test(q) || DOLOR.test(q)) return null;
    var nombrado = ejercicioNombrado(q, estado).length > 0 || /levant|ejercicio|\bseries?\b|repeticion/.test(q);
    if (/\b(?:como|donde) (?:\w+ ){0,3}?(?:anot|registr|apunt|guard|pong|pon|marc|ingres|actualiz)\w*/.test(q)) {
      if (/\bpag|mensualidad/.test(q)) return respuesta('Se anota en Perfil, en tu mensualidad.', { acciones: [boton('Ver mi mensualidad', 'perfil')] });
      if (/medida|cintura|cadera/.test(q)) return respuesta('Se anotan en Progreso, en Medidas.', { acciones: [boton('Ir a Medidas', 'progreso', { seccion: 'medidas' })] });
      if (/\bpeso\b/.test(q) && !nombrado) return respuesta('Se anota en Progreso, en Peso.', { acciones: [boton('Ir a Peso', 'progreso', { seccion: 'peso' })] });
      if (/\bpeso\b|repeticion|\bseries?\b/.test(q)) return respuesta('Se anota al entrenar: en Rutina toca Empezar y marca cada serie con su peso.', { acciones: [boton('Ir a Rutina', 'rutina')] });
      if (/\bfui\b|asistencia|cardio|\bgym\b|gimnasio|entren/.test(q)) return respuesta('Se anota en Asistencia: toca el día y marca lo que hiciste.', { acciones: [boton('Ir a Asistencia', 'asistencia')] });
      return null;
    }
    if (/\bcomo (?:\w+ ){0,3}?cambi\w* (?:\w+ ){0,3}?(?:rutina|entreno|entrenamiento|plan)\b/.test(q)) {
      if (!estado.rutina.length) return sinRutina();
      var r = alternativas([], estado, perfil, hoy), listo = 'Listo, hoy cambiamos. ';
      r.texto = 'Para cambiarla del todo, abre Rutina: ahí editas, quitas o agregas ejercicios.' + (r.texto.indexOf(listo) === 0 ? '\nSi es solo por hoy: ' + r.texto.slice(listo.length) : '');
      if (!r.acciones.some(function (a) { return a.a === 'rutina'; })) r.acciones.push(boton('Ir a Rutina', 'rutina'));
      return r;
    }
    if (nombrado && /\bpeso\b|kilos|\bkg\b/.test(q)) return null;
    if (/\bcomo (?:\w+ ){0,3}?(?:baj|pierd|perd|reduc|adelgaz|elimin|quit)\w*/.test(q) && /\bpeso\b|grasa|barriga|kilos|adelgaz|cintura|abdomen|gordit/.test(q)) {
      return respuesta('No hay un truco rápido: cumple tu rutina, sigue tu menú, duerme bien y mira el cambio en tus medidas, no solo en la báscula. La grasa no se baja de una sola zona. Si quieres una meta de peso, defínela con un profesional.',
        { acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' })], sugerencias: ['¿Qué me aconsejas hoy?', '¿Qué como hoy?'] });
    }
    var zona = zonasEn(q)[0];
    if (zona && /\bcomo (?:\w+ ){0,3}?(?:sub|aument|crec|crez|agrand|levant|tonific|fortale|marc|gan|desarroll)\w*/.test(q)) {
      return mejorarZona(estado, zona);
    }
    return null;
  }

  // Ejercicios sueltos de un músculo, distintos a los de su rutina.
  function ideas(zona, estado, perfil, hoy, antes) {
    var d = decisionDeHoy(estado, perfil, hoy);
    if (d.tipo === 'no') return respuesta(d.texto, { acciones: [boton('Ir a Rutina', 'rutina')] });
    var tiene = estado.rutina.map(codigoDe);
    var lista = Object.keys(V.CODIGOS).map(function (id) { return R.porId(id); }).filter(function (e) {
      return e && M.ZONA_DE[e.patron] === zona && tiene.indexOf(e.id) === -1 && !R.chocaCon(e.id, perfil) && !/peso muerto/i.test(e.nombre);
    }).slice(0, 4);
    if (!lista.length) return respuesta('No tengo otros ejercicios de ' + zona + ' para sugerirte. Pregunta a un entrenador.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    var ya = estado.rutina.some(function (x) { var e = R.porId(codigoDe(x)); return e && M.ZONA_DE[e.patron] === zona; });
    return respuesta((antes || '') + (ya ? 'Otros ejercicios de ' : 'Ejercicios de ') + zona + ':\n' + lista.map(function (e) { return '• ' + e.nombre + ': ' + e.tecnica + '.'; }).join('\n') +
      '\nEmpieza liviano. Para sumarlo, toca "Agregar un ejercicio" en Rutina.', {
      acciones: lista.slice(0, 3).map(function (e) { return boton('▶ ' + e.nombre, 'video', { catalogoId: e.id, nombre: e.nombre }); }).concat(boton('Ir a Rutina', 'rutina'))
    });
  }

  function yaEntreno(estado, hoy) { return estado.entrenos.some(function (r) { return r.fecha === hoy && !r.soloPeso; }); }

  // "Hoy no quiero espalda, quiero otra cosa": propone otras sesiones de su rutina, la más descansada primero.
  function alternativas(rechaza, estado, perfil, hoy) {
    if (yaEntreno(estado, hoy)) return respuesta('Hoy ya entrenaste. Descansa y mañana escoges otra cosa.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    var d = decisionDeHoy(estado, perfil, hoy);
    if (d.tipo === 'no') return respuesta(d.texto, { acciones: [boton('Ir a Rutina', 'rutina')] });
    var fuera = rechaza.map(function (z) { return z.zona; });
    var deHoy = d.tipo === 'entrenar' ? d.dia : d.tipo === 'preguntar' ? d.sesion.dia : null;
    var sesiones = D.sesiones(estado);
    // Sin músculo nombrado, lo que no quiere es lo que toca hoy.
    var o = elegibles(estado, perfil, hoy, fuera, fuera.length ? null : deHoy), lista = o.lista.slice(0, 3);
    var sin = fuera.length ? 'hoy sin ' + fuera.filter(function (z, i) { return fuera.indexOf(z) === i; }).join(' ni ') : 'hoy cambiamos';
    if (!lista.length) {
      var otra = M.ZONAS.filter(function (z) { return z !== 'abdomen' && fuera.indexOf(z) === -1; })[0];
      // Todas sus sesiones traen ese músculo: la mejor, sin esos ejercicios.
      var parcial = fuera.length ? elegibles(estado, perfil, hoy, [], null).lista.map(function (x) {
        var s = sesiones.find(function (y) { return y.dia === x.dia; });
        return { x: x, quedan: s.ejercicios.filter(function (e) { var c = R.porId(codigoDe(e)), z = c && M.ZONA_DE[c.patron]; return z && fuera.indexOf(z) === -1 && !R.chocaCon(c.id, perfil); }) };
      }).filter(function (p) { return p.quedan.length > 1; })[0] : null;
      if (parcial) {
        return respuesta('Listo, ' + sin + '. Te aconsejo ' + nombreSesion(estado, parcial.x.dia, parcial.x.titulo) + ', pero haz solo estos y sáltate los demás:\n' + parcial.quedan.map(function (e) { return '• ' + e.nombre + ': ' + e.series + ' × ' + e.reps + sufijo(e.unidad); }).join('\n'),
          { acciones: [boton('Hacer ' + nombreSesion(estado, parcial.x.dia, parcial.x.titulo), 'elegir', { dia: parcial.x.dia }), boton('Hoy quiero descansar', 'descansar')] });
      }
      if (estado.rutina.length) {
        return respuesta('Listo, ' + sin + '. Las demás sesiones de tu rutina trabajan lo mismo o aún se están recuperando. Hoy puedes descansar o hacer una caminata suave.',
          { acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')], sugerencias: ['Otros ejercicios de ' + otra] });
      }
      return ideas(otra, estado, perfil, hoy, 'Listo, ' + sin + '. Aún no tienes rutina, pero te doy ideas.\n');
    }
    return respuesta('Listo, ' + sin + '. ' + (o.mucha ? 'Llevas varios días seguidos: lo mejor hoy es descansar. Si igual quieres ir, ve suave con ' : 'Te aconsejo ') + nombreSesion(estado, lista[0].dia, lista[0].titulo) + ': ' +
      (lista[0].dias === 999 ? 'aún no la has registrado y no choca con lo que hiciste ayer.' : 'llevas ' + lista[0].dias + ' días sin hacerla y ya se recuperó.') +
      (lista.length > 1 ? '\nTambién puedes hacer:\n' : '') + lista.slice(1).map(function (x) {
      return '• ' + mayuscula(nombreSesion(estado, x.dia, x.titulo)) + ': ' + (x.dias === 999 ? 'aún no la has registrado' : 'hace ' + x.dias + ' días que no la haces') + '.';
    }).join('\n') + '\nToca la que quieras y la dejo para hoy.', {
      acciones: lista.map(function (x) { return boton('Hacer ' + nombreSesion(estado, x.dia, x.titulo), 'elegir', { dia: x.dia }); }).concat(boton('Hoy quiero descansar', 'descansar')),
      sugerencias: ['Otros ejercicios de ' + (zonasDe(estado, sesiones.find(function (s) { return s.dia === lista[0].dia; })).filter(function (z) { return fuera.indexOf(z) === -1; })[0] || 'pierna')]
    });
  }
  function mayuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // "¿Y si mejor hago pierna?": responde con lo que ella ha hecho, no con un "no puedo".
  var ZONA_PEDIDA = /\b(pierna|gluteo|espalda|pecho|hombro|bicep|tricep)s?\b/;
  // cambia: ya dijo que no quiere lo de hoy, así que lo que pide va de primero.
  function aconsejar(z, estado, perfil, hoy, cambia, rechaza) {
    var s = z.dia !== undefined ? D.sesiones(estado).find(function (x) { return x.dia === z.dia; }) : sesionDeZona(estado, z);
    if (!s) return ideas(z.zona, estado, perfil, hoy, 'Tu rutina no tiene un día de ' + z.zona + '.\n');
    var nombre = nombreSesion(estado, s.dia, s.titulo);
    if (yaEntreno(estado, hoy)) {
      return respuesta('Hoy ya entrenaste. Deja ' + nombre + ' para otro día.', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    var d = decisionDeHoy(estado, perfil, hoy);
    var sugerida = d.tipo === 'entrenar' ? { dia: d.dia, titulo: nombreSesion(estado, d.dia, d.titulo) }
      : d.tipo === 'preguntar' ? { dia: d.sesion.dia, titulo: nombreSesion(estado, d.sesion.dia, d.sesion.titulo) } : null;
    var chequeo = chequeoDe(estado, hoy);
    var opciones = D.opciones(estado, perfil, hoy, chequeo);
    var o = opciones.sesiones.find(function (x) { return x.dia === s.dia; });
    if (d.tipo === 'no' || !o) {
      return respuesta('No te lo aconsejo hoy. ' + (d.tipo === 'no' ? d.texto : 'Con lo que marcaste en salud no te propongo ' + nombre + '.'),
        { acciones: [boton('Ir a Rutina', 'rutina')] });
    }
    if (o.imposible) {
      var fuera = (rechaza || []).map(function (x) { return x.zona; }).concat(z.zona || []);
      var otra = elegibles(estado, perfil, hoy, fuera, s.dia).lista[0], nombreOtra = otra && nombreSesion(estado, otra.dia, otra.titulo);
      return respuesta('No te aconsejo ' + nombre + ' hoy: ' + o.razon.replace('Hoy no: ', '').replace('Hoy no se puede', 'hoy no se puede') + '.' + (otra ? '\nMejor ' + nombreOtra + ': ' + tiempoSin(otra) + '.' : ''),
        { acciones: (otra ? [boton('Hacer ' + nombreOtra, 'elegir', { dia: otra.dia })] : []).concat(boton('Ir a Rutina', 'rutina')) });
    }
    if (sugerida && sugerida.dia === s.dia) {
      return respuesta('¡Justo esa es la sugerida de hoy: ' + nombre + '!', { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo caliento hoy?'] });
    }
    var mes = delMes(estado, s, hoy), mias = mes.mias;
    var motivos = [];
    if (o.dias === 1) motivos.push('la hiciste ayer');
    else if (o.dias === 2) motivos.push('la hiciste hace 2 días y aún se está recuperando');
    if (o.choca && o.dias !== 1) motivos.push('ayer trabajaste esa zona');
    if (mes.repetida) motivos.push('es la que más has hecho este mes (' + mias + ' veces)');
    if (opciones.mucha) motivos.push('llevas varios días seguidos entrenando');
    var dato = o.dias === 999 ? 'Aún no la tienes registrada.' : 'La última vez fue hace ' + o.dias + (o.dias === 1 ? ' día' : ' días') +
      ' y este mes la has trabajado ' + mias + (mias === 1 ? ' vez.' : ' veces.');
    var texto = motivos.length
      ? 'No te aconsejo ' + nombre + ' hoy: ' + motivos.join('; ') + '.\n' + dato +
        (sugerida ? '\nMejor sigue con ' + sugerida.titulo + '.' : '\nMejor descansa.')
      : (cambia ? 'Sí, puedes cambiarlo. Te aconsejo ' + nombre + ': no choca con lo que hiciste ayer.\n' : 'Sí puedes hacer ' + nombre + '.\n') + dato + '\nEn tu semana va el ' + L.DIAS[s.dia].toLowerCase() + '.' +
        (sugerida ? ' Quedaría pendiente ' + sugerida.titulo + '.' : '');
    // Si esa sesión también trae lo que no quiere, se le avisa.
    var trae = (rechaza || []).map(function (x) { return x.zona; }).filter(function (x) { return zonasDe(estado, s).indexOf(x) !== -1; })[0];
    if (trae) texto += '\nOjo: ese día también trae ' + trae + '; sáltate esos ejercicios.';
    var acciones = [boton((motivos.length ? 'Cambiar de todas formas' : 'Hacer ' + nombre), 'elegir', { dia: s.dia })];
    if (sugerida) acciones[cambia && !motivos.length ? 'push' : 'unshift'](boton('Seguir con ' + sugerida.titulo, 'rutina'));
    return respuesta(texto, { acciones: acciones });
  }


  // Si la app puede responder lo escrito, lo hace sin costo. Devuelve null si no.
  function detectarUna(pregunta, estado, perfil, hoy) {
    hoy = hoy || L.fechaLocal();
    var q = normalizar(pregunta);
    // Lo delicado va primero, y la crisis antes que lo físico.
    var enCrisis = crisis(q);
    if (enCrisis && enCrisis.urgente) return enCrisis;
    if (esUrgente(q)) {
      return respuesta('Detente. Con eso no se entrena: llama al 123 o ve a urgencias ahora.', { urgente: true, acciones: [llamar('123')] });
    }
    var delicado = sangrado(q) || cabeza(q) || enCrisis || alimentacion(q) || brazo(q) || corazon(q);
    if (delicado) return delicado;
    var limpio = q.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(hola+|holi+|hey|ola|buenas|buenos dias|buenas tardes|buenas noches|que mas|como (estas|vas))( (como (estas|vas)|que mas))?$/.test(limpio)) {
      return respuesta('¡Hola! ¿En qué te ayudo?', { sugerencias: BASICAS, saludo: true });
    }
    if (/^(muchas |mil )?gracias( \w+)?$|^(ok|vale|listo|perfecto|super|chevere|bueno|genial)$/.test(limpio)) {
      return respuesta('¡Con gusto! ¿Algo más?', { sugerencias: BASICAS.slice(0, 3), saludo: true });
    }

    var como = comoLoHago(q, estado, perfil, hoy);
    if (como) return como;
    var mios = misDatos(q, limpio, estado, perfil, hoy);
    if (mios) return mios;

    if (!/hoy que|que hago|que entreno|\bquiero\b|\bpuedo\b/.test(q) && /ultimo entreno|ultima vez que (entren|fui|hice|trabaj)|que (entrene|hice) ayer|ayer (que )?(entrene|hice)|cuando (fue (la|mi) (ultima vez|ultimo entreno)|fui|entrene)|hace cuanto( tiempo)? (no )?(entreno|hago|trabajo|voy|fui|hice)/.test(q)) {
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

    // "Sin lastimarme" es una pregunta de cuidado, no un reporte de dolor.
    var sinPrevenir = q.replace(PREVENIR, ' ');
    var prevenir = sinPrevenir !== q;
    var agujetas = /agujetas|adolorid|dolorid/.test(q);
    var resto = sinPrevenir.replace(/dolor (de|por) (las )?agujetas|adolorid\w*|dolorid\w*/g, ' ');
    if (LESION.test(resto) && !/^\W*que es\b/.test(resto)) {
      return respuesta('Detente: eso puede ser una lesión y hoy no se entrena. Si no puedes apoyar o mover la zona, se deformó, se hincha mucho o sientes hormigueo o pérdida de fuerza, ve a urgencias. Si no mejora en un par de días, consulta. Anótalo en Rutina con "Dolor o enferma".',
        { sinMezclar: true, acciones: [boton('Anotarlo en Rutina', 'rutina'), boton('Hoy quiero descansar', 'descansar')] });
    }
    if (/\bembarazad[ao]\b|\bembarazo\b/.test(q) && /\bestoy\b|\bcreo\b|\bentren|ejercicio|\bmi embarazo\b/.test(q) && !/no estoy/.test(q)) {
      return respuesta('Antes de seguir entrenando, consulta con tu médico: la rutina de la app no está pensada para el embarazo. Actualiza tu salud en Perfil. Si hay sangrado, dolor fuerte, mareo o contracciones, ve a urgencias.',
        { sinMezclar: true, privada: true, acciones: [boton('Actualizar mi salud', 'perfil')] });
    }
    if (DOLOR.test(resto)) {
      return respuesta('Con dolor punzante, en una articulación, que empeora, hinchazón, fiebre o malestar, hoy no se entrena. Anótalo en Rutina con "Dolor o enferma" y consulta si no mejora. Si es dolor en el pecho, falta de aire, desmayo o pérdida de fuerza, llama al 123.',
        { acciones: [boton('Anotarlo en Rutina', 'rutina')] });
    }
    if (agujetas && !/por que|porque/.test(q)) {
      return respuesta('Las agujetas son dolor muscular parejo, de 1 a 3 días, que mejora al moverte. Es común. Si es punzante, en una articulación, hay hinchazón fuerte u orina oscura, no son agujetas: consulta o ve a urgencias.',
        { acciones: [boton('Anotar agujetas en Rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (/poco tiempo|(?:solo|solamente|apenas) tengo (?:\w+ ){0,3}?(?:minutos|hora)|poquito tiempo|tengo media hora|(?:algo|entreno|rutina) mas cort[ao]|tengo (?:solo |apenas |como )?\d+ minutos|de afan|estoy afanada/.test(q) && !/porque|por que/.test(q)) {
      return respuesta('Entonces hazla corta: en Rutina toca "Poco tiempo" y te dejo lo principal en unos 45 minutos. Si tienes menos, haz los primeros ejercicios y termina ahí.',
        { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (CANSANCIO.test(q) && !/por que|porque/.test(q)) {
      if (zonasEn(q).some(function (z) { return z.modo === 'rechaza'; })) {
        var suave = cambiarPlan(q, estado, perfil, hoy);
        if (suave) return Object.assign(suave, { texto: suave.texto + '\nComo estás cansada, en Rutina marca "Cansada" y te bajo series y peso.' });
      }
      return respuesta('Si estás cansada, en Rutina toca "Cansada": la app te baja series y peso. Si tienes poco tiempo, toca "Poco tiempo". Si hay dolor, fiebre o malestar, hoy no entrenes.',
        { acciones: [boton('Ir a Rutina', 'rutina'), boton('Hoy quiero descansar', 'descansar')] });
    }
    var cambio = cambiarPlan(q, estado, perfil, hoy);
    if (cambio) return cambio;
    if (q.length > 140) return null;
    if (/^ayuda(?:me)?$/.test(limpio)) {
      return respuesta('¿Con qué te ayudo? Puedo contarte tu rutina, tus datos, tus pagos y tu menú, o proponerte otro entreno. Si no estás bien, no esperes: llama al 123 o a la línea 106.', { saludo: true, sugerencias: BASICAS, acciones: botonesDeAyuda() });
    }
    if (/como (?:borro|quito|elimino) (?:un |el |mi )?(?:entreno|dia|registro)/.test(q)) return respuesta('En Asistencia toca ese día y luego "Quitar este día". Después puedes deshacerlo.', { acciones: [boton('Ir a Asistencia', 'asistencia')] });
    if (/quien eres|en que (me )?(ayudas|puedes)|que (puedes|sabes) hacer/.test(q)) {
      return respuesta('Soy la ayuda de tu app. Te cuento tu rutina, técnica y videos, pesos, menú, recetas y mercado. También te sugiero otro entreno si hoy no quieres el que toca.',
        { sugerencias: BASICAS, saludo: true });
    }
    if (/(quito|quitar|agrego|agregar|edito|editar|borro) (un |el )?ejercicio/.test(q)) {
      return respuesta('En Rutina abre el ejercicio para editarlo o quitarlo. Para sumar uno, toca "Agregar un ejercicio".', { acciones: [boton('Ir a Rutina', 'rutina')] });
    }

    var ejercicios = ejercicioNombrado(sinPrevenir, estado);
    var nombres = ejercicios.map(function (x) { return x.nombre; });
    if (/no hay (?:\w+ )?(?:maquina|polea|mancuerna|barra|banco|disco)|cambi|reemplaz|sustitu|ocupad|no encuentro|danad[ao]|en vez de|otra opcion|alternativa|no me gusta|no quiero|que otro|otro ejercicio|parecid/.test(q) && !/porque|por que/.test(q)) {
      if (ejercicios.length === 1) return cambios(ejercicios[0], perfil);
      if (ejercicios.length) return cual(nombres, '¿Con qué cambio');
      if (/dia (libre|de descanso)/.test(q)) return respuesta('En Rutina toca "Cambiar mi día libre esta semana".', { acciones: [boton('Ir a Rutina', 'rutina')] });
      var ajeno = delCatalogo(q);
      if (ajeno) return cambios({ nombre: ajeno.nombre, catalogoId: ajeno.id, dia: diaDe(hoy) }, perfil);
      if (/ocupad|no hay|no encuentro|danad/.test(q)) {
        var hoyToca = decisionDeHoy(estado, perfil, hoy);
        var deAhora = hoyToca.tipo === 'entrenar' ? hoyToca.ejercicios.map(function (x) { return x.ejercicio; }) : hoyToca.tipo === 'preguntar' ? hoyToca.sesion.ejercicios : [];
        if (!/ocupad/.test(q)) return cualCambio(estado, perfil, hoy, '¿Qué ejercicio ibas a hacer? Te doy otro parecido.');
        return respuesta('Mientras se desocupa, sigue con otro ejercicio de hoy y vuelve después. ' + (deAhora.length ? '¿Cuál está ocupada? Te digo con qué cambiarla.' : 'Dime el nombre y te digo con qué cambiarla.'),
          { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: deAhora.slice(0, 8).map(function (x) { return '¿Con qué cambio ' + x.nombre + '?'; }) });
      }
      return cambioDePlato(q, estado, perfil, hoy);
    }
    if (!/porque|por que/.test(q)) {
      if (/creatina|proteina en polvo|suplement/.test(q)) return suplementos(estado, perfil, hoy);
      if (/cuanta proteina/.test(q)) return proteina(estado, perfil, hoy);
    }
    var otroEjercicio = !ejercicios.length && delCatalogo(q);
    if (otroEjercicio) {
      if (/levanto|peso le/.test(q)) return respuesta(otroEjercicio.nombre + ' no está en tu rutina de ahora, así que no tengo un peso para darte.', { acciones: [boton('Ver mi rutina', 'rutina')] });
      return respuesta(otroEjercicio.nombre + '\nTécnica: ' + otroEjercicio.tecnica + '.\nNo está en tu rutina; si lo pruebas, empieza liviano.', { acciones: [boton('▶ Ver video', 'video', { catalogoId: otroEjercicio.id, nombre: otroEjercicio.nombre })], sugerencias: ['¿Con qué cambio ' + otroEjercicio.nombre + '?'] });
    }
    if (/peso muerto/.test(q) && !ejercicios.length && !/porque|por que/.test(q)) {
      return respuesta('El peso muerto no está en tu rutina de ahora, así que no tengo un peso para darte.', { acciones: [boton('Ver mi rutina', 'rutina')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (RAZONAR.test(q)) return null;

    var comida = /desayun|almuerz|merienda|\bcena|\bceno|comida|\bcomer\b|menu|receta|prepar|cocin|ingrediente|que (como|comeria)\b/.test(q);
    var comoSeHace = /como (se )?(hace|hago|es|uso|preparo|prepara)|tecnica|video|muestrame|ensename|sin lastim|para no lastim|e[sx]plicame|(donde|como) (pongo|van) |que (musculo )?trabaja|que es (el|la|un|una)\b|cuantas? (series|repeticiones|reps)/.test(q);
    var platos = buscar(q, platosDeLaSemana(), function (x) { return x.nombre; });
    if (platos.length && (/receta|prepar|cocin|ingrediente/.test(q) || (comoSeHace && !ejercicios.length)) && !/desayun|almuerz|merienda|\bcena/.test(q)) {
      return platos.length === 1 ? recetaDe(platos[0], estado, perfil, hoy) : cual(platos.map(function (x) { return x.nombre; }), 'Receta de');
    }
    if (/\bcompr|mercado/.test(q)) {
      var lista = compras(q, estado, perfil, hoy);
      if (!lista.privada && /vale|cuesta|precio|plata|costo/.test(q)) lista.texto = Menu.COSTO_MERCADO + '\n\n' + lista.texto;
      return lista;
    }
    // No está en el menú: lo piensa la inteligencia artificial o se aclara en sinInteligencia.
    if (comida && COMIDA_APARTE.test(q)) return null;
    if (OTRO_PLATO.test(q)) {
      var otros = otrosPlatos(q, estado, perfil, hoy);
      if (otros) return otros;
    }
    if (comida) return menuDe(q, estado, perfil, hoy);
    if (/calent|calient/.test(q)) return suaves(q, estado, perfil, hoy, 'calentar');
    if (/estir/.test(q)) return suaves(q, estado, perfil, hoy, 'estirar');
    var pesas = /peso|le pongo|cuanto.*pongo|levant|\balc[eoé]|subid|subi\b|avanz|progres|mejorado|como voy (en|con)|kilos|\bkg\b/.test(q.replace(/peso muerto/g, ''));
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
    if (/medida/.test(q)) return cuerpo(estado);
    if (/descans/.test(q)) return descansar(q, estado);
    if (/\bmetas?\b|objetivo|logro/.test(q)) return metas(estado, perfil, hoy);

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

  // Sin inteligencia artificial, lo último antes de decir "no sé": un consejo con lo que la app tiene.
  function sinInteligencia(pregunta, estado, perfil, hoy) {
    hoy = hoy || L.fechaLocal();
    var q = normalizar(pregunta), zona = zonasEn(q)[0];
    var deZona = consejoDeZona(q);
    if (deZona) return mejorarZona(estado, deZona);
    if (/(?:debo|deberia|tengo que) pesar|peso ideal/.test(q)) {
      return respuesta('No hay un peso único que sirva para todas, así que no te doy un número. Mira cómo cambian tus medidas y tu fuerza, y si quieres una meta de peso, defínela con un profesional.',
        { acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' })], sugerencias: ['¿Cuáles son mis medidas?'] });
    }
    if (/\bimc\b|calorias?/.test(q) && !/puedo comer/.test(q)) {
      // Las cifras que la app ya calcula, con sus mismas reglas para mostrarlas o no.
      var cifras = N.permisos(perfil, estado, hoy).nivel === 'completo' ? Salud.cifras(perfil, estado, hoy) : null, pideImc = /\bimc\b/.test(q);
      if (cifras && pideImc && cifras.imc && !cifras.oculto) return respuesta('Tu IMC es ' + String(Math.round(cifras.imc * 10) / 10).replace('.', ',') + '. ' + cifras.textoImc, { privada: true, acciones: [boton('Ver medidas', 'progreso', { seccion: 'medidas' })] });
      if (cifras && !pideImc && cifras.calorias && !cifras.oculto) return respuesta('Tu rango estimado es de ' + cifras.calorias.map(function (n) { return String(n).replace(/\B(?=(\d{3})+$)/, '.'); }).join(' a ') + ' calorías al día. Es un punto de partida, no una orden médica.', { privada: true, acciones: [boton('Ver el menú', 'comida', {})] });
      return respuesta('No tengo esa cifra para mostrarte: depende de tu perfil, tu peso y lo que marcaste en salud. Un profesional puede orientarte.', { privada: true, acciones: [boton('Ver mi perfil', 'perfil')] });
    }
    if (/me (?:veo|siento) (?:\w+ )?(?:gord|fea|horrible|mal con mi cuerpo)|odio mi cuerpo/.test(q)) {
      return respuesta('Siento que te estés viendo así hoy. Tu cuerpo no define cuánto vales, y un mal día no borra lo que has hecho. Si ese pensamiento vuelve seguido o te quita las ganas de comer, habla con alguien de confianza o llama a la línea 106: es gratis y confidencial.', { acciones: [llamar('106')], sugerencias: ['¿Cómo voy este mes?'] });
    }
    if (/^(?:hoy )?me siento (?:muy |re )?(?:mal|maluca|indispuesta)(?: hoy)?\W*$/.test(q)) {
      return respuesta('Hoy no entrenes. Si es malestar del cuerpo, descansa y consulta si no mejora; si es fuerte o empeora, llama al 123. Si es tristeza o angustia, la línea 106 te escucha gratis, las 24 horas.', { acciones: botonesDeAyuda().concat(boton('Hoy quiero descansar', 'descansar')) });
    }
    if (/orgullos|\blo logre\b|levante mas|rompi mi record/.test(q)) return respuesta('¡Felicitaciones! Eso es constancia. Anótalo para que quede en tu progreso.', { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['¿Cómo voy este mes?'] });
    if (/colico|con la regla|\bmenstruacion\b|con el periodo/.test(q)) {
      return respuesta('Si te sientes bien, puedes entrenar con la regla. Si tienes cólicos o poca energía, ve suave o descansa. Si el dolor es muy fuerte, sangras mucho o te mareas, no entrenes y consulta.', { acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')] });
    }
    if (/\bagua\b/.test(q)) {
      var agua = N.permisos(perfil, estado, hoy).nivel === 'completo' ? Salud.cifras(perfil, estado, hoy).agua : null;
      return respuesta(agua ? 'Tu rango estimado es de ' + String(agua[0]).replace('.', ',') + ' a ' + String(agua[1]).replace('.', ',') + ' litros al día, repartidos. Es un punto de partida, no una orden médica.' : 'Toma agua a lo largo del día y lleva una botella al gimnasio. La app calcula tu rango cuando completas tu perfil y tu peso.', { privada: true, acciones: [boton('Ir a Comida', 'comida', {})] });
    }
    if (/(?:antes|despues) de (?:entren|ir|hacer|el gym)/.test(q) && DE_COMIDA.test(q)) {
      var plato = N.menuDelDia(diaDe(hoy), perfil, estado, hoy).platos[2];
      return respuesta('Tu menú no trae una comida especial para antes o después de entrenar.' + (plato ? ' De lo de hoy, la merienda es lo más fácil de acomodar: ' + plato.nombre + '.' : ' Completa tu perfil para ver el menú.'), { privada: !plato, acciones: [boton('Ver el menú', 'comida', {})] });
    }
    if (/no tengo|no hay|no quiero cocinar|quiero (?:pollo|pechuga|carne|pescado|huevo)|\bpechuga\b/.test(q)) {
      var platos = cambioDePlato(q.replace(/pechuga/, 'pollo'), estado, perfil, hoy);
      if (platos) return platos;
      if (/cocinar/.test(q)) {
        var hoyMenu = N.menuDelDia(diaDe(hoy), perfil, estado, hoy).platos.slice().sort(function (a, b) { return a.minutos - b.minutos; })[0];
        if (hoyMenu) return respuesta('Lo más rápido de tu menú de hoy: ' + hoyMenu.nombre + ' (' + hoyMenu.minutos + ' minutos).', { acciones: [boton('Ver el menú', 'comida', {})] });
      }
    }
    if (OTRO_PLATO.test(q)) {
      var cambiosDePlato = otrosPlatos(q, estado, perfil, hoy);
      if (cambiosDePlato) return cambiosDePlato;
    }
    if (/yoga|pilates|zumba|\bbail(?:ar|e)\b|\bnadar|natacion|\bcorrer\b|\btrotar\b|senderismo/.test(q) && /quiero|puedo|mejor|prefiero|es bueno/.test(q)) {
      return respuesta('Claro, moverte distinto también cuenta. Hazlo suave si ayer entrenaste fuerte y márcalo en Asistencia. Tu rutina te espera otro día.', { acciones: [boton('Ir a Asistencia', 'asistencia')], sugerencias: ['¿Qué me toca hoy?'] });
    }
    if (DE_COMIDA.test(q)) {
      var m = menuDe('', estado, perfil, hoy);
      return m.privada ? m : Object.assign(m, { texto: (COMIDA_APARTE.test(q) ? 'Eso no lo tengo en la app. Esto es lo de hoy en tu menú.\n' : 'Esto es lo de hoy; en cada plato el menú trae un cambio posible.\n') + m.texto });
    }
    if (/por ?que/.test(q) && /\btoca\b/.test(q) && estado.rutina.length) {
      var d = decisionDeHoy(estado, perfil, hoy);
      return respuesta(d.tipo === 'preguntar' ? 'Porque ' + nombreSesion(estado, d.sesion.dia, d.sesion.titulo) + ' es lo que sigue según tu semana y lo que ya entrenaste.' : d.tipo === 'entrenar' ? d.razon : d.texto,
        { acciones: [boton('Ir a Rutina', 'rutina')], sugerencias: ['Hoy quiero hacer otra cosa'] });
    }
    if (zona && zona.modo === 'hecho' && /\bhoy\b|\bya\b/.test(q)) return respuesta('¡Bien hecho! Si aún no lo anotaste, márcalo en Asistencia. Ahora estira y descansa.', { acciones: [boton('Ir a Asistencia', 'asistencia')], sugerencias: ['¿Qué como hoy?', '¿Cómo voy este mes?'] });
    if (zona && zona.modo === 'rechaza') return alternativas(zonasEn(q).filter(function (z) { return z.modo === 'rechaza'; }), estado, perfil, hoy);
    if (zona && !/duele|dolor/.test(q)) return ideas(zona.zona, estado, perfil, hoy);
    return null;
  }

  // "¿Cuánto es mi peso y qué me toca hoy?": dos preguntas de temas distintos, dos respuestas.
  var TEMAS = [['comida', DE_COMIDA], ['pago', /\bpag(?:o|ue|ar)\b|\bvence|mensualidad/], ['fue', /\bfui\b|ultima vez|\bracha\b/], ['medida', /\bmido\b|medidas?\b|cintura|cadera/], ['peso', /\bpeso\b/], ['entreno', /\btoca\b|entren|rutina|otra cosa|espalda|pierna|gluteo|pecho|hombro|brazo/]];
  function tema(q) { var t = TEMAS.find(function (x) { return x[1].test(q); }); return t ? t[0] : null; }
  function detectar(pregunta, estado, perfil, hoy) {
    var una = detectarUna(pregunta, estado, perfil, hoy);
    if (una && (una.urgente || una.sinMezclar || una.saludo || (una.acciones || []).some(function (a) { return a.a === 'llamar'; }) || DOLOR.test(normalizar(pregunta)))) return una;
    var corte = String(pregunta).match(/^(.+?)\s+y\s+((?:tambien\s+)?(?:qu[eé]|q|cu[aá]nto|cu[aá]ndo|cu[aá]l|c[oó]mo)\s.+)$/i);
    if (!corte || (una && /^(?:Medidas del|Aún no has registrado medidas)/.test(una.texto))) return una;
    var ta = tema(normalizar(corte[1])), tb = tema(normalizar(corte[2]));
    if (!ta || !tb || ta === tb) return una;
    var a = detectarUna(corte[1], estado, perfil, hoy), b = detectarUna(corte[2], estado, perfil, hoy);
    if (!a || !b || a.saludo || b.saludo || a.texto === b.texto) return una;
    return respuesta(a.texto + '\n\n' + b.texto, { privada: a.privada || b.privada, acciones: a.acciones.slice(0, 2).concat(b.acciones.slice(0, 2)), sugerencias: a.sugerencias.slice(0, 2) });
  }

  // "Esa no, otra" o "la primera" dependen de lo que el chat acaba de ofrecer.
  function seguirHilo(pregunta, previas) {
    var ofrecidas = (previas || []).filter(function (a) { return a.a === 'elegir' && /^Hacer /.test(a.t); });
    if (!ofrecidas.length) return null;
    var q = normalizar(pregunta).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    function nombre(a) { return a.t.replace(/^Hacer /, ''); }
    var cual = /\bsegunda\b/.test(q) ? 1 : /\btercera\b/.test(q) ? 2 : 0;
    if (/^(?:bueno |ok |dale |si )*(?:la )?(?:primera|segunda|tercera)(?: opcion)?(?: por favor)?$|^(?:si|dale|si dale|si por favor|cambiala|si cambiala|si esa|esa|hazlo|esa me gusta|bueno esa)$/.test(q)) {
      var a = ofrecidas[cual];
      return a ? respuesta('Perfecto: ' + nombre(a) + '. Toca el botón y la dejo para hoy.', { acciones: [a] })
        : respuesta('Solo te propuse ' + ofrecidas.length + '. ¿Cuál quieres?', { acciones: ofrecidas });
    }
    if (/^(?:y )?cual(?: de (?:esas|las dos|todas))? (?:me (?:recomiendas|aconsejas)|es mejor)$/.test(q)) {
      return respuesta('De esas, ' + nombre(ofrecidas[0]) + '. Es la que mejor te queda hoy según lo que has entrenado.', { acciones: ofrecidas });
    }
    if (/^(?:no )?(?:(?:y |esa |esa tampoco |dame |quiero |mejor )*(?:no )?(?:otra|otro)(?: opcion| cosa| mas)?|esa no|esa tampoco|no me gusta(?: esa)?|ninguna|mas opciones)$/.test(q)) {
      var quedan = /ninguna/.test(q) ? [] : ofrecidas.slice(1);
      return quedan.length ? respuesta('Entonces te aconsejo ' + nombre(quedan[0]) + '.' + (quedan.length > 1 ? ' También está ' + quedan.slice(1).map(nombre).join(' y ') + '.' : ''), { acciones: quedan.concat(boton('Hoy quiero descansar', 'descansar')) })
        : respuesta('No me queda otra sesión buena para hoy: las demás se están recuperando o ya las descartaste. Puedes hacer 20 minutos de cardio suave o descansar.', { acciones: [boton('Hoy quiero descansar', 'descansar'), boton('Ir a Rutina', 'rutina')] });
    }
    return null;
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

  var api = { seguirHilo: seguirHilo, sinInteligencia: sinInteligencia, paraEnviar: paraEnviar, dependeDelHilo: dependeDelHilo, GRATIS: GRATIS, responderGratis: responderGratis, detectar: detectar, botonesDeAyuda: botonesDeAyuda, hablaDeAyuda: hablaDeAyuda, contexto: contexto };
  if (enNode) module.exports = api;
  else raiz.Chat = api;
})(this);
