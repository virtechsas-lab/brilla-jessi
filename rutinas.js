// rutinas.js — Sugeridor de rutinas, con las reglas diseñadas por Yeson (v1).
// Son reglas fijas: la misma respuesta siempre produce la misma rutina.
// ADVERTENCIA: un fisioterapeuta debe revisar filtro, exclusiones y plantillas
// antes de compartir la app. No es un protocolo clínico validado.
(function (raiz) {
  'use strict';

  var L = typeof require === 'function' && typeof module !== 'undefined' ? require('./logica.js') : raiz.Logica;

  var OBJETIVOS = [['musculo', 'Ganar músculo'], ['fuerza', 'Ganar fuerza'], ['salud', 'Salud y condición general']];
  var EXPERIENCIAS = [['P', 'Menos de 6 meses constantes, o llevo 3 meses o más sin entrenar'], ['I', '6 meses o más entrenando con constancia']];
  var MINUTOS = [45, 60, 90, 120];
  var EQUIPOS = [['MC', 'Mancuernas'], ['BA', 'Banco'], ['MQ', 'Máquinas'], ['PO', 'Poleas'], ['BD', 'Bandas elásticas']];

  var M = {
    URG: 'No vamos a generar una rutina. No hagas ejercicio hasta que un médico te evalúe. Si ahora sientes dolor en el pecho, te falta el aire o te desmayaste, llama a emergencias (en Colombia, 123) o ve a urgencias.',
    NEU: 'No vamos a generar una rutina. Detén el ejercicio y busca atención médica. Si la pérdida de fuerza o de sensibilidad es repentina o intensa, ve a urgencias.',
    PRO: 'No vamos a generar una rutina. Por lo que marcaste, un médico o fisioterapeuta debe valorarte e indicarte qué ejercicio puedes hacer. Esta app no reemplaza esa valoración.',
    EDAD: 'Esta app solo sugiere rutinas para personas de 18 a 74 años. Pide orientación a un profesional de la salud o del ejercicio.',
    LIM: 'La app no tiene reglas seguras para tu caso. Esto no significa que no puedas entrenar: un fisioterapeuta o un profesional de ejercicio adaptado puede crear tu plan.',
    AUT: 'Antes de sugerirte ejercicios, un profesional de la salud debe autorizarte a entrenar y decirte qué evitar.',
    EQ: 'Con lo que marcaste no logramos armar una rutina segura y suficiente. Consulta a un fisioterapeuta o profesional del ejercicio.'
  };

  // El orden importa: si hay varios "Sí", se muestra el mensaje más urgente.
  var PREGUNTAS = [
    ['S1', 'URG', '¿Sientes dolor o presión en el pecho, en reposo o al hacer actividad?'],
    ['S2', 'URG', '¿Te has desmayado, mareado hasta perder el equilibrio o te falta el aire de forma inusual?'],
    ['S3', 'NEU', '¿Tienes dolor que baja por una pierna o un brazo, hormigueo, adormecimiento o pérdida de fuerza?'],
    ['S4', 'PRO', '¿Te han diagnosticado enfermedad del corazón, presión alta, diabetes, enfermedad de pulmón o riñón, u otra enfermedad crónica?'],
    ['S5', 'PRO', '¿Tomas medicamentos de forma permanente o que te causen mareo o sueño?'],
    ['S6', 'PRO', '¿Estás en embarazo o tuviste un parto en los últimos 12 meses?'],
    ['S7', 'PRO', '¿Tuviste una cirugía en los últimos 12 meses o tienes restricciones por una cirugía?'],
    ['S8', 'PRO', '¿Tienes una lesión de las últimas 6 semanas, o un dolor fuerte, nuevo o que está empeorando?'],
    ['S9', 'PRO', '¿Tienes una condición neurológica (por ejemplo lesión de médula, derrame cerebral, epilepsia, esclerosis múltiple, Parkinson o parálisis cerebral)?'],
    ['S10', 'PRO', '¿Un profesional te ha dicho que no hagas ejercicio o que solo lo hagas con supervisión?'],
    ['S11', 'PRO', '¿Tienes o has tenido en el último año un trastorno de la conducta alimentaria?']
  ];

  var ZONAS = [['cue', 'Cuello'], ['hom', 'Hombro'], ['cod', 'Codo'], ['mun', 'Muñeca o mano'], ['lum', 'Espalda baja'], ['cad', 'Cadera'], ['rod', 'Rodilla'], ['tob', 'Tobillo o pie']];
  var MOVILIDAD = [['sil', 'Uso silla de ruedas'], ['pie', 'No puedo estar de pie varios minutos'], ['sue', 'No puedo bajar al suelo y levantarme'], ['equ', 'Tengo dificultad de equilibrio'], ['vis', 'Discapacidad visual'], ['aud', 'Discapacidad auditiva']];
  var BLOQUEAN = [['amp', 'Amputación o uso de un solo brazo o pierna'], ['int', 'Discapacidad intelectual o cognitiva'], ['otra', 'Otra limitación que no aparece aquí']];

  // id, nombre, patrón, equipo, nivel, excluye, unidad (r/s), por lado, técnica
  var CATALOGO = [
    ['SQ3', 'Prensa de pierna', 'RD', 'MQ', 1, 'lum cad rod tob sil', 'r', 0, 'Cadera apoyada, sin trabar rodillas'],
    ['SQ2', 'Sentadilla copa a banco', 'RD', 'MC BA', 1, 'hom cod mun lum cad rod tob sil pie equ', 'r', 0, 'Pesa al pecho, tocar el banco con control'],
    ['SQ1', 'Sentarse y pararse de silla', 'RD', '', 1, 'cad rod tob sil pie', 'r', 0, 'Pies firmes, bajar despacio'],
    ['KE1', 'Extensión de rodilla', 'RD', 'MQ', 1, 'rod sil', 'r', 0, 'Subir sin golpe'],
    ['CD3', 'Peso muerto rumano con mancuernas', 'CD', 'MC', 2, 'hom cod mun lum cad sil pie equ', 'r', 0, 'Cadera atrás, espalda estable'],
    ['CD2', 'Empuje de cadera en banco', 'CD', 'MC BA', 2, 'cue hom lum cad sue sil', 'r', 0, 'Barbilla recogida, no arquear'],
    ['CD1', 'Puente de glúteo', 'CD', '', 1, 'cue cad sue sil', 'r', 0, 'Empujar con los pies sin arquear'],
    ['CD4', 'Bisagra de cadera sin peso', 'CD', '', 1, 'lum cad sil pie equ', 'r', 0, 'Manos en cadera, llevarla atrás'],
    ['FR1', 'Curl femoral sentado en máquina', 'FR', 'MQ', 1, 'rod sil', 'r', 0, 'Cadera pegada al asiento'],
    ['FR3', 'Curl femoral sentado con banda', 'FR', 'BD', 1, 'rod tob sil', 'r', 1, 'Anclaje firme, doblar con control'],
    ['FR2', 'Curl femoral de pie con apoyo', 'FR', '', 1, 'rod sil pie equ', 'r', 1, 'Rodillas juntas, talón hacia atrás'],
    ['UP1', 'Zancada en el puesto con apoyo', 'UP', '', 1, 'cad rod tob sil pie equ', 'r', 1, 'Bajar recto, recorrido cómodo'],
    ['AB1', 'Abrir piernas en máquina', 'AB', 'MQ', 1, 'cad sil', 'r', 0, 'Abrir sin impulso'],
    ['AB2', 'Abrir rodillas sentado con banda', 'AB', 'BD', 1, 'cad sil', 'r', 0, 'Banda sobre rodillas, volver despacio'],
    ['AB3', 'Elevar pierna acostado de lado', 'AB', '', 1, 'cad sue sil', 'r', 1, 'Cadera quieta'],
    ['PA1', 'Talones de pie con apoyo', 'PA', '', 1, 'tob sil pie', 'r', 0, 'Subir y bajar lento'],
    ['PA2', 'Talones sentado', 'PA', '', 1, 'tob sil', 'r', 0, 'Pies planos, subir talones'],
    ['EH1', 'Press de pecho en máquina', 'EH', 'MQ', 1, 'hom cod mun sil', 'r', 0, 'Espalda apoyada, hombros abajo'],
    ['EH4', 'Press con mancuernas en banco', 'EH', 'MC BA', 2, 'hom cod mun sil', 'r', 0, 'Muñecas rectas, bajar con control'],
    ['EH3', 'Press de pecho sentado con banda', 'EH', 'BD', 1, 'hom cod mun', 'r', 0, 'Banda anclada atrás, empujar al frente'],
    ['EH2', 'Flexión contra la pared', 'EH', '', 1, 'hom cod mun sil pie', 'r', 0, 'Cuerpo en línea'],
    ['EV2', 'Press de hombro en máquina', 'EV', 'MQ', 1, 'cue hom cod mun lum sil', 'r', 0, 'Costillas abajo'],
    ['EV1', 'Press de hombro sentado con mancuernas', 'EV', 'MC', 1, 'cue hom cod mun lum', 'r', 0, 'Peso liviano, sin arquear'],
    ['EV3', 'Press de hombro sentado con banda', 'EV', 'BD', 1, 'cue hom cod mun lum', 'r', 0, 'Subir sin encoger hombros'],
    ['TH1', 'Remo en máquina con apoyo', 'TH', 'MQ', 1, 'hom cod mun sil', 'r', 0, 'Pecho apoyado, codos atrás'],
    ['TH3', 'Remo con mancuerna apoyado en banco', 'TH', 'MC BA', 1, 'hom cod mun lum sil pie equ', 'r', 1, 'Espalda estable, codo a la cadera'],
    ['TH2', 'Remo sentado con banda', 'TH', 'BD', 1, 'hom cod mun', 'r', 0, 'Anclaje firme, sin balanceo'],
    ['TH4', 'Juntar omóplatos sentado (respaldo)', 'TH', '', 1, 'hom', 'r', 0, 'Llevar hombros atrás suavemente'],
    ['TV1', 'Jalón al pecho en polea', 'TV', 'PO', 1, 'cue hom cod mun sil', 'r', 0, 'Al pecho, nunca tras la nuca'],
    ['TV2', 'Jalón sentado con banda', 'TV', 'BD', 1, 'cue hom cod mun', 'r', 0, 'Anclaje alto seguro, codos abajo'],
    ['HP1', 'Aperturas hacia atrás con banda', 'HP', 'BD', 1, 'cue hom cod mun', 'r', 0, 'Brazos suaves, banda liviana'],
    ['BI1', 'Curl de bíceps sentado', 'BI', 'MC', 1, 'cod mun', 'r', 0, 'Codos quietos'],
    ['BI2', 'Curl de bíceps con banda', 'BI', 'BD', 1, 'cod mun', 'r', 0, 'Subir sin balanceo'],
    ['TR2', 'Extensión de tríceps con banda', 'TR', 'BD', 1, 'hom cod mun', 'r', 0, 'Codos pegados al cuerpo'],
    ['ZA1', 'Bicho muerto', 'ZA', '', 1, 'cad sue sil', 'r', 1, 'Boca arriba, brazo y pierna contrarios'],
    ['ZA2', 'Plancha inclinada en pared', 'ZA', '', 1, 'hom cod mun lum sil pie', 's', 0, 'Cuerpo en línea, respirar'],
    ['ZA3', 'Plancha en antebrazos', 'ZA', '', 2, 'cue hom cod mun lum sue sil', 's', 0, 'No hundir la cadera'],
    ['ZA4', 'Presión de manos en muslos, sentado', 'ZA', '', 1, 'hom cod mun cad', 's', 0, 'Apretar abdomen suave, respirar'],
    ['ZL2', 'Press antirrotación sentado con banda', 'ZL', 'BD', 1, 'hom cod mun lum', 'r', 1, 'Banda de lado, empujar sin girar'],
    ['ZL1', 'Plancha lateral con rodillas', 'ZL', '', 1, 'cue hom cod lum cad sue sil', 's', 1, 'Cuerpo en línea'],
    ['BL1', 'Apoyo en un pie sujetándose', 'BL', '', 1, 'cad rod tob sil pie equ', 's', 1, 'Mano en apoyo firme'],
    ['CA2', 'Bicicleta reclinada', 'CA', 'MQ', 1, 'cad rod sil', 's', 0, 'Ritmo en que puedas hablar'],
    ['CA1', 'Caminadora', 'CA', 'MQ', 1, 'cad rod tob sil pie equ', 's', 0, 'Paso cómodo'],
    ['CA3', 'Caminata', 'CA', '', 1, 'cad rod tob sil pie equ', 's', 0, 'Terreno plano'],
    ['CA4', 'Marcha de brazos sentado', 'CA', '', 1, 'hom cod', 's', 0, 'Balancear brazos sin dolor']
  ].map(function (f) {
    return {
      id: f[0], nombre: f[1], patron: f[2], equipo: f[3] ? f[3].split(' ') : [], nivel: f[4],
      excluye: f[5].split(' '), unidad: f[6], porLado: f[7] === 1, tecnica: f[8]
    };
  });

  var SESIONES = {
    A: 'RD EH TH CD ZA FR AB BI PA HP',
    B: 'CD TV EV RD ZL UP TH TR AB PA',
    C: 'RD TH EH FR ZA CD TV AB BI PA',
    I1: 'RD CD FR UP ZA AB PA ZL RD',
    S1: 'EH TH EV TV BI TR HP ZA TH',
    I2: 'CD RD UP FR ZL PA AB ZA CD',
    S2: 'TV EH TH EV TR BI HP ZL TV',
    F5: 'AB PA ZL BI TR HP ZA UP FR'
  };

  var TITULOS = {
    A: 'Cuerpo completo A', B: 'Cuerpo completo B', C: 'Cuerpo completo C',
    I1: 'Piernas y glúteos 1', I2: 'Piernas y glúteos 2', S1: 'Tren superior 1', S2: 'Tren superior 2',
    F5: 'Accesorios (esfuerzo 6 a 7)'
  };

  // Qué se hace cada día de entrenamiento, según cuántos días se escogieron.
  // CM = cardio suave y movilidad. MOV = solo movilidad. suave = el de 4 días.
  function calendario(cuantos, avanzado) {
    if (cuantos === 2) return ['A', 'B'];
    if (cuantos === 3) return ['A', 'B', 'C'];
    if (cuantos === 4) return avanzado ? ['I1', 'S1', 'I2', 'S2'] : ['A', 'B', 'C', 'suave'];
    if (cuantos === 5) return avanzado ? ['I1', 'S1', 'I2', 'S2', 'F5'] : ['A', 'CM', 'B', 'CM', 'C'];
    return avanzado ? ['I1', 'S1', 'CM', 'I2', 'S2', 'F5'] : ['A', 'CM', 'B', 'CM', 'C', 'MOV'];
  }

  function textoMovilidad(codigos) {
    var partes = [['cue', 'cuello'], ['hom', 'hombros'], ['mun', 'muñecas'], ['cad', 'cadera'], ['tob', 'tobillos']]
      .filter(function (p) { return codigos.indexOf(p[0]) === -1; }).map(function (p) { return p[1]; });
    var t = partes.length ? 'círculos suaves de ' + partes.join(', ') : '';
    if (codigos.indexOf('lum') === -1) t += (t ? ' y ' : '') + 'giros suaves de tronco';
    if (!t) t = 'respiración tranquila';
    var sentado = codigos.indexOf('pie') !== -1 || codigos.indexOf('sue') !== -1;
    return t + (sentado ? '. Hazlo sentado, sin bajar al suelo' : '') + '. Sin dolor.';
  }

  // Con índice de masa corporal de 35 o más, estos ejercicios de suelo van al final.
  var AL_FINAL_IMC = ['CD1', 'CD2', 'AB3', 'ZA1', 'ZA3', 'ZL1'];

  var SUSTITUTOS = { RD: ['CD', 'AB'], CD: ['AB', 'FR'], FR: ['CD'], UP: ['AB'], TH: ['TV'], TV: ['TH'], ZA: ['ZL'], ZL: ['ZA'] };

  var GRUPOS = {
    RD: 'sentadillas y parte delantera del muslo', CD: 'glúteos y bisagra de cadera', FR: 'parte trasera del muslo',
    UP: 'zancadas', AB: 'lado de la cadera', PA: 'pantorrillas', EH: 'pecho', EV: 'hombros', TH: 'remo (espalda)',
    TV: 'jalón (espalda)', HP: 'parte trasera del hombro', BI: 'bíceps', TR: 'tríceps', ZA: 'abdomen', ZL: 'costados del abdomen'
  };

  // Minutos disponibles -> ejercicios, series (desde la semana 3), calentamiento, cardio y cierre.
  var TIEMPOS = {
    45: { P: [3, 3, 3, 2, 2], I: [3, 3, 3, 2, 2], calentamiento: 7, cardio: 0, cierre: 4 },
    60: { P: [3, 3, 3, 2, 2, 2], I: [3, 3, 3, 3, 2, 2], calentamiento: 10, cardio: 0, cierre: 5 },
    90: { P: [3, 3, 3, 2, 2, 2, 2], I: [4, 4, 3, 3, 3, 2, 2, 2], calentamiento: 12, cardio: 15, cierre: 8 },
    120: { P: [3, 3, 3, 2, 2, 2, 2], I: [4, 4, 3, 3, 3, 2, 2, 2, 2], calentamiento: 15, cardio: 20, cierre: 10 }
  };

  var TEXTO_FIJO = 'Sugerencia general, no es un plan médico. Detente si hay dolor agudo, hormigueo, pérdida de fuerza o dolor que baja por la pierna y busca atención. Con dolor en el pecho, falta de aire inusual o desmayo, ve a urgencias.';

  // Ejercicios de rutinas escritas a mano. El sugeridor automático NO los usa.
  var EXTRAS = [];
  function porId(id) {
    function es(e) { return e.id === id; }
    return CATALOGO.find(es) || EXTRAS.find(es) || null;
  }
  function agregarExtras(lista) {
    lista.forEach(function (e) { if (!porId(e.id)) EXTRAS.push(e); });
  }

  // ¿Este ejercicio choca con una limitación marcada en el perfil?
  function chocaCon(catalogoId, perfil) {
    var e = porId(catalogoId);
    if (!e || !perfil) return false;
    var codigos = (perfil.limitaciones || []).slice();
    if (codigos.indexOf('sil') !== -1) codigos.push('pie', 'sue');
    if (codigos.indexOf('vis') !== -1) codigos.push('equ');
    return e.excluye.some(function (c) { return codigos.indexOf(c) !== -1; });
  }

  function bloqueo(codigo) { return { bloqueo: codigo, mensaje: M[codigo] }; }

  function enLista(valor, opciones, nombre) {
    var ok = opciones.some(function (o) { return (Array.isArray(o) ? o[0] : o) === valor; });
    if (!ok) throw new Error('Elige: ' + nombre + '.');
    return valor;
  }

  // Devuelve {bloqueo, mensaje} o {rutina, plan, extras}. Lanza Error si falta un dato.
  function sugerir(d, hoy) {
    hoy = hoy || L.fechaLocal();
    var respuestas = d.respuestas || {};

    // 1. Seguridad primero: cualquier "Sí" bloquea aunque falten otros datos.
    var si = PREGUNTAS.filter(function (p) { return respuestas[p[0]] === 'si'; });
    if (si.length) return bloqueo(si[0][1]);
    if (PREGUNTAS.some(function (p) { return respuestas[p[0]] !== 'no'; })) {
      throw new Error('Responde Sí o No en todas las preguntas de seguridad.');
    }

    // 2. Datos
    var edad = L.leerNumero(d.edad);
    if (edad === null || !Number.isInteger(edad) || edad < 10 || edad > 100) throw new Error('Edad: escribe un número entero entre 10 y 100.');
    if (edad < 18 || edad > 74) return bloqueo('EDAD');
    function opcional(valor, min, max, nombre) {
      if (valor === undefined || valor === null || String(valor).trim() === '') return null;
      var n = L.leerNumero(valor);
      if (n === null || n < min || n > max) throw new Error(nombre + ': escribe un número entre ' + min + ' y ' + max + ', o déjalo vacío.');
      return n;
    }
    var extras = { peso: opcional(d.peso, 20, 400, 'Peso'), estatura: opcional(d.estatura, 100, 230, 'Estatura (cm)') };
    var objetivo = enLista(d.objetivo, OBJETIVOS, 'tu objetivo');
    var experiencia = enLista(d.experiencia, EXPERIENCIAS, 'tu experiencia');
    var minutos = enLista(Number(d.minutos), MINUTOS, 'el tiempo disponible');
    var dias = Array.from(new Set((d.dias || []).map(Number)))
      .filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 6; })
      .sort(function (a, b) { return a - b; });
    if (dias.length < 2 || dias.length > 6) throw new Error('Escoge entre 2 y 6 días de entrenamiento (al menos 1 de descanso).');
    var equipo = d.equipo || [];

    // 3. Limitaciones
    var marcadas = d.limitaciones || [];
    function tiene(c) { return marcadas.indexOf(c) !== -1; }
    if (BLOQUEAN.some(function (b) { return tiene(b[0]); })) return bloqueo('LIM');
    var cuentan = ZONAS.concat(MOVILIDAD).map(function (x) { return x[0]; })
      .filter(function (c) { return c !== 'aud' && tiene(c); });
    if (cuentan.length > 2) return bloqueo('LIM');
    var conservador = cuentan.length > 0 || edad >= 65;
    if (conservador && !d.autorizado) return bloqueo('AUT');

    var codigos = cuentan.slice();
    if (tiene('sil')) codigos.push('pie', 'sue');
    if (tiene('vis')) codigos.push('equ');

    // Peso y estatura solo cambian ejercicios desde un índice de masa corporal de 35.
    var indice = extras.peso && extras.estatura ? extras.peso / Math.pow(extras.estatura / 100, 2) : null;
    var suaveInicio = indice !== null && indice >= 35 && !tiene('sil');
    if (suaveInicio && d.cuestaSuelo && codigos.indexOf('sue') === -1) codigos.push('sue');

    // 4. Catálogo permitido
    var nivel = !conservador && experiencia === 'I' ? 2 : 1;
    function permitidos(patron) {
      var lista = CATALOGO.filter(function (e) {
        return e.patron === patron && e.nivel <= nivel &&
          e.equipo.every(function (q) { return equipo.indexOf(q) !== -1; }) &&
          !e.excluye.some(function (c) { return codigos.indexOf(c) !== -1; });
      });
      // TH4 es el último recurso: solo si no hay otro remo.
      if (lista.length > 1) lista = lista.filter(function (e) { return e.id !== 'TH4'; });
      if (suaveInicio) {
        var final = function (e) { return AL_FINAL_IMC.indexOf(e.id) === -1 ? 0 : 1; };
        lista.sort(function (a, b) { return final(a) - final(b); });
      }
      return lista;
    }

    // 5. Sesiones
    var porNivel = conservador ? 'P' : experiencia;
    var tiempo = TIEMPOS[minutos];
    var nombres = calendario(dias.length, !conservador && experiencia === 'I');

    var tope = porNivel === 'I' ? 12 : 9;
    var usadas = {};      // veces que se eligió cada patrón en la semana
    var seriesSemana = {};
    var omitidos = [];
    var rutina = [];
    var planDias = [];
    var distintos = new Set();
    var sobraTiempo = false;
    var cardio = permitidos('CA')[0] || null;

    function parametros(indice, e) {
      var principal = indice < 3;
      var p;
      if (conservador || objetivo === 'salud') p = { reps: '10-15', descanso: principal ? '90 s' : '60 s', segundos: principal ? 90 : 60 };
      else if (objetivo === 'fuerza' && experiencia === 'I' && e.equipo.some(function (q) { return q === 'MQ' || q === 'PO' || q === 'MC'; })) {
        p = principal ? { reps: '5-8', descanso: '150-180 s', segundos: 150 } : { reps: '8-12', descanso: '90-120 s', segundos: 90 };
      } else p = principal ? { reps: '8-12', descanso: '90-120 s', segundos: 90 } : { reps: '10-15', descanso: '60-90 s', segundos: 60 };
      if (e.unidad === 's') p.reps = porNivel === 'I' ? '30-45' : '15-30';
      return p;
    }

    // Un día sin pesas: cardio suave y/o movilidad.
    function diaSuave(tipo, diaSemana) {
      var texto = '', cierre = 'Movilidad suave, sin dolor.', titulo = 'Día suave';
      if (tipo === 'MOV') {
        titulo = 'Movilidad';
        cierre = '15 a 20 minutos: ' + textoMovilidad(codigos);
      } else if (cardio) {
        var duracion = tipo === 'suave' ? (conservador ? 10 : 20)
          : conservador || suaveInicio ? 10 : minutos === 45 ? 20 : minutos === 60 ? 25 : 30;
        texto = duracion + ' minutos de ' + cardio.nombre.toLowerCase() + ', a un ritmo en que puedas hablar (esfuerzo 3 a 5).';
        if (tipo === 'CM' && (conservador || suaveInicio)) texto += ' Sube 5 minutos cada 2 semanas hasta 20.';
        if (tipo === 'CM') cierre = '10 minutos: ' + textoMovilidad(codigos);
      } else if (tipo === 'CM') cierre = '10 a 20 minutos: ' + textoMovilidad(codigos);
      return { dia: diaSemana, titulo: titulo, calentamiento: '', cardio: texto, cierre: cierre, minutos: 0 };
    }

    for (var n = 0; n < nombres.length; n++) {
      var nombreSesion = nombres[n];
      var dia = dias[n];
      if (nombreSesion === 'suave' || nombreSesion === 'CM' || nombreSesion === 'MOV') {
        planDias.push(diaSuave(nombreSesion, dia));
        continue;
      }
      var accesorios = nombreSesion === 'F5';
      var seriesPorPuesto = tiempo[porNivel];
      var cantidad = seriesPorPuesto.length;
      if (conservador) cantidad = Math.min(tiempo.P.length, 6);
      if (accesorios) cantidad = Math.min(cantidad, 6);
      var elegidos = [];
      var puestos = SESIONES[nombreSesion].split(' ');

      for (var i = 0; i < puestos.length && elegidos.length < cantidad; i++) {
        var series = conservador || accesorios ? 2 : seriesPorPuesto[elegidos.length];
        var opciones = [puestos[i]].concat(SUSTITUTOS[puestos[i]] || []);
        var escogido = null;
        for (var o = 0; o < opciones.length && !escogido; o++) {
          var patron = opciones[o];
          var candidatos = permitidos(patron);
          if (!candidatos.length || (seriesSemana[patron] || 0) + series > tope) continue;
          var inicio = (usadas[patron] || 0) % candidatos.length;
          for (var k = 0; k < candidatos.length && !escogido; k++) {
            var c = candidatos[(inicio + k) % candidatos.length];
            if (!elegidos.some(function (x) { return x.ejercicio.id === c.id; })) escogido = c;
          }
        }
        if (!escogido) {
          if (!permitidos(puestos[i]).length && omitidos.indexOf(puestos[i]) === -1) omitidos.push(puestos[i]);
          continue;
        }
        usadas[escogido.patron] = (usadas[escogido.patron] || 0) + 1;
        seriesSemana[escogido.patron] = (seriesSemana[escogido.patron] || 0) + series;
        // Los accesorios usan los rangos de los ejercicios secundarios.
        elegidos.push({ ejercicio: escogido, series: series, p: parametros(accesorios ? 3 : elegidos.length, escogido) });
      }

      if (elegidos.length < 3) {
        if (!accesorios) return bloqueo('EQ');
        planDias.push(diaSuave('CM', dia));
        continue;
      }

      // Equilibrio para personas de 65 a 74 años.
      var equilibrio = edad >= 65 ? permitidos('BL')[0] : null;
      if (equilibrio) elegidos.unshift({ ejercicio: equilibrio, series: 2, p: { reps: '20', descanso: '60 s', segundos: 60 } });

      var cardioMin = cardio && !accesorios ? tiempo.cardio : 0;
      if (conservador) cardioMin = Math.min(cardioMin, 10);
      var cardioMeta = cardioMin;
      if (suaveInicio) cardioMin = Math.min(cardioMin, 10);

      var estimar = function () {
        return tiempo.calentamiento + tiempo.cierre + cardioMin + elegidos.reduce(function (total, x) {
          var trabajo = x.ejercicio.unidad === 's' ? Number(x.p.reps.split('-').pop()) : 40;
          return total + x.series * (trabajo * (x.ejercicio.porLado ? 2 : 1) + x.p.segundos) / 60 + 1;
        }, 0);
      };
      if (estimar() > minutos) cardioMin = 0;
      while (estimar() > minutos && elegidos.length > 4) elegidos.pop();
      for (var j = elegidos.length - 1; j >= 0 && estimar() > minutos; j--) {
        while (elegidos[j].series > 2 && estimar() > minutos) elegidos[j].series -= 1;
      }
      var estimado = Math.round(estimar());
      if (minutos - estimado > 15) sobraTiempo = true;

      elegidos.forEach(function (x) {
        var e = x.ejercicio;
        if (e.patron !== 'BL') distintos.add(e.id);
        var fila = {
          dia: dia, nombre: e.nombre, series: x.series, reps: x.p.reps, pesoObjetivo: null,
          origen: 'sugerida', catalogoId: e.id, unidad: e.unidad, porLado: e.porLado, descanso: x.p.descanso
        };
        if (porNivel === 'P' && !conservador && !accesorios && x.series > 2) fila.series12 = 2;
        rutina.push(fila);
      });

      var base = cardio ? '5 minutos de ' + cardio.nombre.toLowerCase() + ', ' : '';
      planDias.push({
        dia: dia, titulo: TITULOS[nombreSesion], minutos: estimado,
        calentamiento: tiempo.calentamiento + ' minutos: ' + base + 'movilidad suave sin dolor y 1 o 2 series livianas de los dos primeros ejercicios.',
        cardio: cardioMin ? cardioMin + ' minutos de ' + cardio.nombre.toLowerCase() + ' al final. ' + cardio.tecnica + '.' +
          (cardioMeta > cardioMin ? ' Sube 5 minutos cada 2 semanas hasta ' + cardioMeta + '.' : '') : '',
        cierre: tiempo.cierre + ' minutos: respiración y movilidad suave sin dolor.'
      });
    }

    if (distintos.size < 5) return bloqueo('EQ');

    var avisos = [TEXTO_FIJO];
    if (conservador) avisos.push('Rutina en modo conservador: revísala con el profesional que te autorizó.');
    if (tiene('equ')) avisos.push('Entrena cerca de un apoyo y acompañado.');
    if (tiene('vis')) avisos.push('Pide acompañamiento y que te describan cada ejercicio.');
    omitidos.forEach(function (p) {
      avisos.push('No incluimos ' + GRUPOS[p] + ' porque con lo que marcaste no tenemos un ejercicio que podamos sugerir. Consulta a tu profesional.');
    });
    if (['BD', 'MC', 'MQ'].every(function (q) { return equipo.indexOf(q) === -1; })) {
      avisos.push('Sin bandas, mancuernas ni máquinas, el trabajo de espalda es muy limitado.');
    }
    var deFuerza = rutina.map(function (x) { return x.dia; });
    var seguidos = deFuerza.some(function (a) { return deFuerza.indexOf((a + 1) % 7) !== -1; });
    if (porNivel === 'P' && seguidos) avisos.push('Procura dejar un día entre sesiones de fuerza.');
    if (dias.length >= 5) avisos.push('Descansar o moverte suave también hace parte del progreso.');
    if (indice !== null && indice >= 40) avisos.push('Te recomendamos una valoración médica antes de empezar.');
    if (sobraTiempo) avisos.push('No necesitas llenar todo el tiempo. Más series no siempre es mejor.');

    return {
      rutina: rutina,
      plan: { fecha: hoy, minutos: minutos, experiencia: porNivel, conservador: conservador, avisos: avisos, dias: planDias },
      extras: extras
    };
  }

  // Semana 1 = los primeros 7 días desde que se generó la rutina.
  function semana(plan, hoy) {
    return Math.floor((L.numeroDeDia(hoy || L.fechaLocal()) - L.numeroDeDia(plan.fecha)) / 7) + 1;
  }

  function esfuerzo(plan, hoy) {
    if (plan.conservador || semana(plan, hoy) <= 2) return '5 a 6';
    return plan.experiencia === 'I' ? '7 a 8' : '6 a 7';
  }

  // Otros ejercicios del mismo tipo que respetan equipo y limitaciones de la persona.
  function alternativas(catalogoId, perfil, edadActual) {
    var actual = porId(catalogoId);
    if (!actual || !perfil) return [];
    var marcadas = perfil.limitaciones || [];
    var codigos = marcadas.filter(function (c) { return c !== 'aud'; });
    if (marcadas.indexOf('sil') !== -1) codigos.push('pie', 'sue');
    if (marcadas.indexOf('vis') !== -1) codigos.push('equ');
    if (perfil.cuestaSuelo) codigos.push('sue');
    var conservador = marcadas.some(function (c) { return c !== 'aud'; }) || edadActual >= 65;
    var nivel = !conservador && perfil.experiencia === 'I' ? 2 : 1;
    return CATALOGO.filter(function (e) {
      return e.patron === actual.patron && e.id !== actual.id && e.nivel <= nivel &&
        e.equipo.every(function (q) { return (perfil.equipo || []).indexOf(q) !== -1; }) &&
        !e.excluye.some(function (c) { return codigos.indexOf(c) !== -1; });
    });
  }

  var api = {
    alternativas: alternativas, agregarExtras: agregarExtras, chocaCon: chocaCon, OBJETIVOS: OBJETIVOS, EXPERIENCIAS: EXPERIENCIAS, MINUTOS: MINUTOS, EQUIPOS: EQUIPOS,
    PREGUNTAS: PREGUNTAS, ZONAS: ZONAS, MOVILIDAD: MOVILIDAD, BLOQUEAN: BLOQUEAN,
    CATALOGO: CATALOGO, MENSAJES: M, porId: porId, sugerir: sugerir, semana: semana, esfuerzo: esfuerzo
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Rutinas = api;
})(this);
