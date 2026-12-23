// menu.js — Menú semanal sencillo para ganar músculo, diseñado por el agente
// Yeson. Calorías y proteína son aproximaciones, no una tabla oficial.
// Ingredientes: medida casera y, entre [corchetes], los gramos (se ocultan si
// la persona decide no ver cifras). Alérgenos: L lácteos, H huevo, G gluten,
// P pescado, C camarón, M maní, S soya.
(function (raiz) {
  'use strict';

  var ALERGENOS = { L: 'Lácteos', H: 'Huevo', G: 'Gluten', P: 'Pescado', C: 'Camarón (crustáceos)', M: 'Maní', S: 'Soya (posible)' };

  // código: [nombre, ingredientes, preparación, minutos, proteína g, kcal, alérgenos, sustituto]
  var PLATOS = {
    D1: ['Patacón con huevos pericos y leche', ['Medio plátano verde grande [120 g en crudo]', '2 huevos', 'Tomate y cebolla picados [80 g en crudo]', '1 cucharadita de aceite', '1 vaso de leche'], '1) Cocina el plátano en trozos en agua con sal hasta que ablande. 2) Aplástalo y dóralo. 3) Sofríe el tomate y la cebolla y agrega los huevos. 4) Revuelve hasta que cuajen del todo. 5) Sirve con la leche.', 20, 23, 510, 'LH', 'Queso en vez de huevo.'],
    D2: ['Batido de avena, banano y fresas con huevo cocido', ['1 vaso de leche', 'Medio vaso pequeño de yogur [100 g]', '3 cucharadas de avena [30 g]', '1 banano [100 g sin cáscara]', 'Un puñado de fresas [100 g]', '1 huevo cocido'], '1) Lava y desinfecta las fresas. 2) Licúa la leche, el yogur, la avena y la fruta. 3) Come el huevo aparte, bien cocido.', 5, 24, 525, 'LGH', 'Queso en vez de huevo; papaya en vez de fresas.'],
    D3: ['Avena trasnochada con yogur griego, fresas y maní', ['Media taza escasa de avena [40 g]', '1 vaso pequeño de yogur griego [150 g]', 'Un chorrito largo de leche [100 ml]', 'Un puñado de fresas [100 g]', 'Un puñado pequeño de maní [15 g]'], '1) La noche anterior mezcla la avena, el yogur y la leche en un recipiente tapado. 2) Guárdalo en la nevera. 3) Por la mañana agrega las fresas lavadas y el maní.', 5, 26, 470, 'LGM', 'Banano en vez de fresas.'],
    D4: ['Avena caliente con banano, maní y huevo', ['Media taza escasa de avena [40 g]', '1 vaso de leche', '1 banano [100 g sin cáscara]', 'Unos pocos maníes [10 g]', '1 huevo cocido'], '1) Pon la avena y la leche a fuego bajo. 2) Revuelve hasta que espese. 3) Agrega el banano y el maní. 4) Come el huevo aparte.', 10, 23, 525, 'LGHM', 'Queso en vez de huevo; papaya en vez de banano.'],
    D5: ['Papas con huevos revueltos, mandarina y leche', ['1 papa grande [150 g en crudo]', '2 huevos', 'Tomate y cebolla picados [80 g en crudo]', '1 cucharadita de aceite', '1 mandarina', '1 vaso de leche'], '1) Cocina la papa en cubos hasta que ablande. 2) Dórala en el aceite con el tomate y la cebolla. 3) Agrega los huevos y revuelve hasta que cuajen del todo. 4) Sirve con la mandarina y la leche.', 25, 25, 530, 'LH', 'Pollo o carne en vez de huevo.'],
    D6: ['Yogur griego con fruta y huevo cocido', ['1 vaso de yogur griego [170 g]', '1 banano [100 g sin cáscara]', 'Una taza pequeña de papaya [100 g]', '1 huevo cocido', '1 mandarina'], '1) Pica el banano y la papaya. 2) Mézclalos con el yogur. 3) Acompaña con el huevo y la mandarina.', 5, 24, 405, 'LH', 'Queso en vez de huevo; piña o melón en vez de papaya.'],
    D7: ['Caldo de papa con huevo y plátano', ['1 papa grande [150 g en crudo]', 'Un trozo de plátano verde [60 g en crudo]', '2 huevos', 'Media zanahoria [50 g en crudo]', '1 tajada de queso [30 g]', 'Cebolla larga, ajo y cilantro', '1 banano [100 g sin cáscara]'], '1) Hierve agua con cebolla larga, ajo y sal. 2) Agrega plátano y zanahoria y cocina 10 minutos. 3) Agrega la papa y cocina hasta que ablande. 4) Rompe los huevos en el caldo y déjalos hasta que la clara y la yema estén firmes. 5) Agrega cilantro y queso; come el banano aparte.', 30, 23, 525, 'LH', 'Pollo en vez de huevo.'],

    A1: ['Pollo con fríjoles, maduro y poco arroz', ['Un filete de pechuga [90 g en crudo]', 'Media taza de fríjoles [90 g cocidos]', 'Medio tazón de arroz [80 g cocido]', '1 maduro mediano [150 g en crudo]', '1 tomate pequeño [80 g]', '1 cucharadita de aceite'], '1) Adoba el pollo con ajo, limón y sal. 2) Ásalo con el aceite hasta que no quede rosado. 3) Asa el maduro. 4) Calienta arroz y fríjoles. 5) Sirve con el tomate.', 20, 33, 570, '', 'Carne en vez de pollo; papa en vez de arroz.'],
    A2: ['Lentejas con carne, papa y maduro', ['1 taza de lentejas [180 g cocidas]', 'Una porción pequeña de carne [60 g en crudo]', '1 papa grande [150 g en crudo]', 'Un trozo de maduro [80 g en crudo]', '1 tomate pequeño [80 g]', '1 cucharadita de aceite'], '1) Cocina la papa. 2) Asa la carne en el aceite y el maduro aparte. 3) Calienta las lentejas hasta que hiervan. 4) Sirve con el tomate.', 25, 34, 580, '', 'Pollo en vez de carne.'],
    A3: ['Carne molida con puré de papa y maduro', ['Una porción de carne molida [100 g en crudo]', '2 papas medianas [220 g en crudo]', 'Un chorrito de leche [50 ml]', '1 cucharada de queso crema [20 g]', 'Un trozo de maduro [80 g en crudo]', 'Tomate y cebolla picados [60 g en crudo]', 'Un trozo de zanahoria rallada [40 g]', '1 cucharadita de aceite'], '1) Cocina las papas y hazlas puré con la leche y el queso crema. 2) Sofríe tomate, cebolla y zanahoria. 3) Agrega la carne y cocínala hasta que no quede nada rosado. 4) Asa el maduro y sirve.', 30, 30, 600, 'L', 'Pollo picado en vez de carne.'],
    A4: ['Pasta con pollo y verduras', ['Un plato hondo de pasta [200 g cocida]', 'Un filete pequeño de pechuga [80 g en crudo]', '1 tomate grande [120 g]', 'Media zanahoria [50 g en crudo]', '2 cucharaditas de aceite'], '1) Cocina la pasta. 2) Dora el pollo en tiras hasta que no quede rosado. 3) Agrega tomate picado, zanahoria rallada y ajo. 4) Mezcla con la pasta.', 25, 31, 535, 'G', 'Carne en vez de pollo; papa en vez de pasta.'],
    A5: ['Mojarra con patacón y poco arroz', ['1 mojarra pequeña, entera y con espinas [280 g limpia; unos 120 g de carne]', '1 trozo grande de plátano verde [150 g en crudo]', 'Medio tazón de arroz [80 g cocido]', 'Pepino y tomate en ensalada [100 g]', '2 cucharaditas de aceite'], '1) Cocina el plátano, aplástalo y dóralo con una cucharadita de aceite. 2) Haz cortes a la mojarra y adóbala con limón, ajo y sal. 3) Ásala tapada a fuego medio por ambos lados o en horno. 4) Está lista cuando la carne junto al espinazo se ve blanca y se separa fácil. 5) Come despacio, revisando las espinas.', 40, 29, 515, 'P', 'Filete de tilapia si no quieres espinas.'],
    A6: ['Fríjoles con carne, maduro y ensalada', ['Tres cuartos de taza larga de fríjoles [150 g cocidos]', 'Una porción de carne [80 g en crudo]', '1 maduro mediano [150 g en crudo]', 'Lechuga y tomate [100 g]', '1 cucharadita de aceite'], '1) Asa la carne en el aceite. 2) Asa el maduro. 3) Calienta los fríjoles hasta que hiervan. 4) Sirve con la ensalada con limón.', 20, 33, 565, '', 'Pollo en vez de carne.'],
    A7: ['Sudado de pollo', ['Un filete de pechuga [100 g en crudo]', '2 papas medianas [200 g en crudo]', 'Medio tazón de arroz [80 g cocido]', 'Un trozo de maduro [100 g en crudo]', 'Tomate y cebolla picados [80 g en crudo]', 'Media zanahoria [50 g en crudo]', '1 cucharadita de aceite'], '1) Sofríe tomate, cebolla y ajo. 2) Agrega pollo, zanahoria y un poco de agua; tapa 10 minutos. 3) Añade papa y maduro y cocina hasta que ablanden. 4) Sirve con el arroz.', 35, 31, 585, '', 'Carne en vez de pollo, con más tiempo de cocción.'],

    M1: ['Batido de banano, leche y maní', ['1 vaso de leche', '1 banano [100 g sin cáscara]', 'Medio vaso de yogur griego [100 g]', 'Un puñado pequeño de maní [15 g]'], '1) Pon todo en la licuadora. 2) Licúa y toma de una vez.', 5, 22, 420, 'LM', 'Avena en vez de maní.'],
    M2: ['Yogur griego con piña, melón, banano y avena', ['1 vaso de yogur griego [170 g]', 'Una taza de piña picada [150 g]', 'Una taza de melón picado [150 g]', '1 banano [100 g sin cáscara]', '2 cucharadas de avena [20 g]'], '1) Pica la fruta. 2) Mézclala con el yogur y la avena.', 5, 21, 445, 'LG', 'Papaya en vez de piña o melón.'],
    M3: ['Yogur griego con papaya, banano y maní', ['1 vaso de yogur griego [170 g]', 'Una taza de papaya picada [150 g]', '1 banano [100 g sin cáscara]', 'Un puñado pequeño de maní [15 g]'], '1) Pica la fruta. 2) Mézclala con el yogur y el maní.', 5, 21, 395, 'LM', 'Melón en vez de papaya.'],
    M4: ['Batido de fresas y avena', ['1 vaso de leche', 'Un vaso pequeño de yogur [150 g]', 'Una taza de fresas [150 g]', '3 cucharadas de avena [30 g]'], '1) Lava y desinfecta las fresas. 2) Licúa todo.', 5, 19, 410, 'LG', 'Banano en vez de fresas.'],

    C1: ['Patacón con pollo desmechado', ['Medio plátano verde grande [120 g en crudo]', 'Pechuga para desmechar [90 g en crudo]', 'Tomate y cebolla picados [80 g en crudo]', 'Queso rallado [20 g]', '2 cucharaditas de aceite'], '1) Cocina el plátano, aplástalo y dóralo con el aceite. 2) Calienta el pollo ya desmechado con tomate y cebolla hasta que humee. 3) Ponlo sobre el patacón con el queso.', 25, 26, 415, 'L', 'Carne desmechada en vez de pollo.'],
    C2: ['Trucha con papa y ensalada', ['1 trucha pequeña, entera con espinas o en filete [200 g entera limpia o 110 g en filete]', '2 papas grandes [250 g en crudo]', 'Lechuga y tomate [100 g]', '2 cucharaditas de aceite'], '1) Cocina las papas. 2) Adoba la trucha con limón y ajo. 3) Ásala por ambos lados hasta que la carne se separe en láminas. 4) Si es entera, retira el espinazo y revisa las espinas pequeñas. 5) Sirve con la ensalada.', 30, 28, 465, 'P', 'Filete de tilapia.'],
    C3: ['Tilapia con verduras, papa y maduro', ['Un filete de tilapia [110 g en crudo]', '1 papa grande [150 g en crudo]', 'Habichuela picada [60 g en crudo]', 'Zanahoria picada [40 g en crudo]', 'Un trozo de maduro [80 g en crudo]', '1 cucharadita de aceite'], '1) Cocina la papa, la habichuela y la zanahoria hasta que ablanden. 2) Cocina la tilapia en el aceite hasta que esté blanca por dentro. 3) Desmenúzala, revisa que no tenga espinas y mézclala con las verduras. 4) Asa el maduro y sirve.', 30, 28, 405, 'P', 'Pollo en vez de pescado.'],
    C4: ['Sopa de lentejas con papa y huevo', ['Tres cuartos de taza de lentejas [150 g cocidas]', '1 papa grande [150 g en crudo]', '1 huevo', 'Tomate y cebolla picados [60 g en crudo]', 'Zanahoria picada [40 g en crudo]', '1 cucharadita de aceite'], '1) Sofríe el tomate y la cebolla. 2) Agrega agua, papa y zanahoria y hierve hasta que ablanden. 3) Agrega las lentejas. 4) Rompe el huevo en la sopa y hierve hasta que esté firme.', 30, 24, 440, 'H', 'Un trocito de carne en vez de huevo.'],
    C5: ['Maduro relleno de carne y queso', ['1 maduro mediano [150 g en crudo]', 'Una porción pequeña de carne molida [70 g en crudo]', '1 tajada de queso [30 g]', 'Tomate y cebolla picados [80 g en crudo]', '1 cucharadita de aceite'], '1) Asa el maduro tapado a fuego bajo. 2) Cocina la carne con tomate y cebolla hasta que no quede rosada. 3) Abre el maduro, rellénalo y pon el queso.', 30, 23, 440, 'L', 'Pollo desmechado en vez de carne.'],
    C6: ['Pollo con papa y ahuyama', ['Un filete pequeño de pechuga [80 g en crudo]', '2 papas grandes [250 g en crudo]', 'Un trozo de ahuyama [150 g en crudo]', '2 cucharaditas de aceite'], '1) Cocina las papas y la ahuyama en trozos. 2) Asa el pollo en el aceite hasta que no quede rosado. 3) Sirve junto.', 30, 25, 420, '', 'Pescado en vez de pollo.'],
    C7: ['Pasta con camarones y tomate', ['Un plato de pasta [150 g cocida]', 'Un puñado de camarones pelados [90 g en crudo]', '1 tomate grande [100 g]', 'Cebolla, ajo y limón', '2 cucharaditas de aceite'], '1) Cocina la pasta. 2) Sofríe cebolla y ajo en el aceite. 3) Agrega los camarones limpios y cocínalos hasta que estén rosados y opacos por dentro. 4) Suma el tomate, mezcla con la pasta y pon limón.', 20, 28, 420, 'GC', 'Filete de tilapia en vez de camarones.']
  };

  var COMIDAS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena'];
  // Lunes a domingo: desayuno, almuerzo, merienda, cena.
  var SEMANA = [
    ['D1', 'A1', 'M1', 'C6'], ['D2', 'A2', 'M3', 'C7'], ['D4', 'A4', 'M4', 'C3'], ['D3', 'A3', 'M1', 'C4'],
    ['D6', 'A5', 'M2', 'C5'], ['D7', 'A6', 'M4', 'C1'], ['D5', 'A7', 'M1', 'C2']
  ];

  // [dibujo, nombre, cantidad para una persona por semana]
  // [dibujo, nombre, cantidad para una persona por semana]
  var MERCADO = [
    ['Proteínas', [['huevos', 'Huevos', '12'], ['pechuga', 'Pechuga de pollo', '450 g'], ['carneCruda', 'Carne magra', '350 g']]],
    ['Pescado y camarón', [['mojarra', 'Mojarra entera', '1 de unos 280 g'], ['trucha', 'Trucha', '1 entera de unos 200 g'], ['pescado', 'Filete de tilapia', '120 g'], ['camaron', 'Camarón pelado', '100 g']]],
    ['Lácteos', [['jarraLeche', 'Leche', '2,5 litros'], ['queso', 'Queso campesino', '100 g'], ['quesoCrema', 'Queso crema', '1 empaque pequeño'], ['yogurGriego', 'Yogur griego', '1 kg'], ['yogur', 'Yogur', '400 g']]],
    ['Granos y maní', [['bolsaArroz', 'Arroz (en seco)', '100 g'], ['pastaSeca', 'Pasta (en seco)', '160 g'], ['bolsaFrijol', 'Fríjol (en seco)', '110 g'], ['bolsaLenteja', 'Lenteja (en seco)', '140 g'],
      ['bolsaAvena', 'Avena', '200 g'], ['mani', 'Maní', '100 g']]],
    ['Papa y plátanos', [['papa', 'Papa', '2 kg'], ['platano', 'Maduros', '5'], ['platanoVerde', 'Plátanos verdes', '3']]],
    ['Frutas', [['banano', 'Bananos', '9'], ['mandarina', 'Mandarinas', '2'], ['papaya', 'Papaya', '400 g'], ['melon', 'Melón', '300 g'], ['pina', 'Piña', '300 g'], ['fresas', 'Fresas', '550 g']]],
    ['Verduras y básicos', [['tomate', 'Tomate', '1 kg'], ['cebolla', 'Cebolla', '250 g'], ['cebollaLarga', 'Cebolla larga', '2 tallos'], ['zanahoria', 'Zanahoria', '300 g'],
      ['habichuela', 'Habichuela', '100 g'], ['ahuyama', 'Ahuyama', '250 g'], ['lechuga', 'Lechuga', '1 pequeña'], ['pepino', 'Pepino', '1'],
      ['cilantro', 'Cilantro', '1 atado'], ['ajo', 'Ajo', '1 cabeza'], ['limon', 'Limón', '4'], ['aceite', 'Aceite', 'el de casa']]]
  ];

  var COSTO_MERCADO = 'Costo estimado: $125.000 a $195.000 COP por semana, sin verificar con precios actuales. El camarón es lo más costoso por kilo y va una sola vez. Lo que ya tengas en casa lo reduce.';
  var ADELANTAR = 'El día del mercado congela lo crudo que no uses en 1 día. Domingo y miércoles cocina arroz y guiso para los días que siguen. Los granos se cocinan el domingo y la porción de jueves y de sábado se congela. Pasa lo cocido a la nevera antes de 2 horas.';

  // Guía para cocinar por adelantado: [momento, [[qué, cuánto, cómo guardarlo]]].
  var PREPARAR = [
    ['El día del mercado', [
      ['Huevos', '10 para la semana', 'En la nevera; descarta los que estén rotos'],
      ['Pollo en bolsas', 'Lunes 90 g y 80 g · miércoles 80 g · sábado 90 g · domingo 100 g', 'Marca cada bolsa con su día'],
      ['Carne en bolsas', 'Martes 60 g · jueves 100 g molida · viernes 70 g molida · sábado 80 g', 'Marca cada bolsa con su día'],
      ['Pescado y camarón', 'Martes 90 g de camarón · miércoles 110 g de tilapia · viernes la mojarra · domingo la trucha', 'Limpios y tapados. Congela lo que no vayas a usar en 1 día']
    ]],
    ['Domingo', [
      ['Huevos duros', '2: para martes y miércoles', 'Nevera, hasta 3 días'],
      ['Arroz', '60 g en crudo: para el almuerzo de domingo y lunes', 'Nevera, hasta el lunes'],
      ['Fríjol, remojado desde la noche anterior', '110 g en crudo: salen unas 250 g cocidas', '90 g para el lunes en la nevera; 150 g para el sábado, congeladas'],
      ['Lenteja', '140 g en crudo: salen unas 340 g cocidas', '180 g para el martes en la nevera; 150 g para el jueves, congeladas'],
      ['Guiso de tomate y cebolla', 'Unos 80 g: para el lunes', 'Nevera, hasta 3 días']
    ]],
    ['Miércoles', [
      ['Huevo duro', '1: para el viernes', 'Nevera, hasta 3 días'],
      ['Arroz', '30 g en crudo: para el viernes', 'Nevera, hasta 3 días'],
      ['Guiso de tomate y cebolla', 'Unos 280 g: jueves, viernes y sábado', 'Nevera, hasta 3 días'],
      ['Pollo desmechado', 'La bolsa de 90 g de la cena del sábado', 'Nevera, hasta 3 días'],
      ['Avena trasnochada', 'El desayuno del jueves', 'Nevera, para la mañana siguiente']
    ]]
  ];
  var SEGURIDAD = [
    'Pasa del congelador a la nevera la noche anterior; no descongeles sobre el mesón.',
    'Lava manos, tabla y cuchillo después de tocar huevo, carne, pollo, pescado o camarón crudos.',
    'Pollo y carne molida: cocidos del todo, sin partes rosadas.',
    'Huevo: cocínalo hasta que la clara y la yema estén firmes. No lo pongas crudo en batidos.',
    'Pescado: cocido hasta que se vea opaco y se separe fácil. Camarón: rosado y opaco por dentro.',
    'Mojarra y trucha enteras: come despacio y revisa las espinas. Si una se atora y te cuesta respirar, llama al 123.',
    'Compra pescado y camarón frescos o bien congelados; si huelen fuerte o están babosos, no los uses.',
    'Lo cocido va a la nevera antes de 2 horas. Allí dura máximo 3 días; congelado, 2 meses.',
    'Recalienta una sola vez, hasta que humee. Si huele, se ve o sabe raro, bótalo.'
  ];

  var SUPLEMENTOS = [
    {
      nombre: 'Creatina monohidratada', etiqueta: 'Opcional',
      puntos: [
        ['Para qué', 'Apoya la fuerza y la masa muscular junto con el entrenamiento.'],
        ['Cuánto', '3 g al día (rango usual: 3 a 5 g). No necesita fase de carga.'],
        ['Cómo', 'Con agua o con una comida, a cualquier hora, también los días de descanso.'],
        ['Ten en cuenta', 'Puede subir un poco el peso por agua o causar molestia estomacal. Puede elevar la creatinina en exámenes: avísale a tu médico.'],
        ['Costo estimado', '300 g por $85.000 a $115.000; con 3 g al día son unos $26.000 a $35.000 al mes.']
      ]
    },
    {
      nombre: 'Proteína en polvo', etiqueta: 'Solo si te falta proteína',
      puntos: [
        ['Para qué', 'Es alimento concentrado. Sirve si no completas la proteína con comida. Si sigues el menú y llegas a tu rango, no parece necesaria.'],
        ['Cuánto', 'La que complete lo que falta, unos 20 a 25 g.'],
        ['Cómo', 'Con leche o agua, en la merienda.'],
        ['Costo estimado', '$145.000 a $250.000 por tarro de 2 libras (unas 30 porciones).']
      ]
    }
  ];
  var NO_SIN_CONSULTAR = 'No los tomes sin consultar si eres menor de 18 años o tienes 65 o más, estás en embarazo o lactancia, tienes enfermedad de riñón o hígado, un solo riñón o trasplante, diabetes, presión alta u otra enfermedad, tomas medicamentos (incluidos antiinflamatorios), tienes alergia a un ingrediente o un trastorno alimentario.';
  var AL_COMPRAR = 'Al comprar: verifica en la consulta del INVIMA que el registro sanitario exista y coincida con el producto; revisa sello, vencimiento e ingredientes. Prefiere creatina monohidratada sola y desconfía de promesas llamativas.';

  var api = {
    ALERGENOS: ALERGENOS, PLATOS: PLATOS, COMIDAS: COMIDAS, SEMANA: SEMANA, MERCADO: MERCADO,
    COSTO_MERCADO: COSTO_MERCADO, ADELANTAR: ADELANTAR, PREPARAR: PREPARAR, SEGURIDAD: SEGURIDAD, SUPLEMENTOS: SUPLEMENTOS,
    NO_SIN_CONSULTAR: NO_SIN_CONSULTAR, AL_COMPRAR: AL_COMPRAR
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Menu = api;
})(this);
