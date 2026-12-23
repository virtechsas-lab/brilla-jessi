// logica.js — Los datos y los cálculos de la app. No toca la pantalla.
// Por eso se puede probar por separado (ver tests/logica.test.js).
(function (raiz) {
  'use strict';

  var VERSION = 1;
  var DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  var MEDIDAS = [
    { clave: 'cintura', nombre: 'Cintura' },
    { clave: 'cadera', nombre: 'Cadera' },
    { clave: 'pecho', nombre: 'Pecho' },
    { clave: 'brazo', nombre: 'Bíceps' },
    { clave: 'muslo', nombre: 'Muslo' },
    { clave: 'pantorrilla', nombre: 'Pantorrilla' }
  ];
  // Límites para atrapar errores de dedo (por ejemplo, 625 en vez de 62,5).
  var RANGOS = {
    pesoCorporal: [20, 400],
    pesoLevantado: [0, 1000],
    medida: [10, 300],
    series: [1, 20],
    reps: [1, 200],
    estatura: [100, 230]
  };

  // ---------- Fechas (siempre en hora local, nunca en UTC) ----------
  function dos(n) { return String(n).padStart(2, '0'); }

  function fechaLocal(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }

  function diaDeSemana(d) { return ((d || new Date()).getDay() + 6) % 7; } // Lunes = 0

  function numeroDeDia(fecha) {
    var p = fecha.split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000;
  }

  function fechaValida(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    var p = texto.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }

  function exigirFecha(fecha, hoy) {
    if (!fechaValida(fecha)) throw new Error('Elige una fecha válida.');
    if (fecha < '2000-01-01') throw new Error('Revisa el año de la fecha.');
    if (fecha > (hoy || fechaLocal())) throw new Error('La fecha no puede ser del futuro.');
    return fecha;
  }

  // ---------- Números (acepta coma o punto decimal) ----------
  function leerNumero(valor) {
    if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
    var t = String(valor == null ? '' : valor).trim();
    if (!/^\d+([.,]\d+)?$/.test(t)) return null;
    return Number(t.replace(',', '.'));
  }

  function exigirNumero(valor, rango, nombre, entero) {
    var n = leerNumero(valor);
    if (n === null) throw new Error(nombre + ': escribe un número.');
    if (entero && !Number.isInteger(n)) throw new Error(nombre + ': debe ser un número entero.');
    if (n < rango[0] || n > rango[1]) {
      throw new Error(nombre + ': debe estar entre ' + rango[0] + ' y ' + rango[1] + '.');
    }
    return Math.round(n * 100) / 100;
  }

  function vacio(v) { return v === null || v === undefined || String(v).trim() === ''; }

  function exigirTexto(valor, nombre, maximo) {
    var t = String(valor == null ? '' : valor).trim().replace(/\s+/g, ' ');
    if (!t) throw new Error(nombre + ': no puede quedar vacío.');
    if (t.length > maximo) throw new Error(nombre + ': máximo ' + maximo + ' caracteres.');
    return t;
  }

  var contador = 0;
  function nuevoId() {
    contador += 1;
    return Date.now().toString(36) + '-' + contador.toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }

  // "Press  Banca" y "press banca" son el mismo ejercicio.
  function claveEjercicio(nombre) {
    return String(nombre).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim().replace(/\s+/g, ' ');
  }

  function porFecha(a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; }

  // ---------- Estado inicial ----------
  function estadoVacio() {
    return { version: VERSION, rutinaEsEjemplo: false, rutina: [], entrenos: [], peso: [], medidas: [] };
  }

  function estadoInicial() {
    var e = estadoVacio();
    e.rutinaEsEjemplo = true;
    [
      [0, 'Sentadilla', 3, '10'], [0, 'Prensa de pierna', 3, '12'], [0, 'Peso muerto rumano', 3, '10'],
      [2, 'Press de pecho', 3, '10'], [2, 'Jalón al pecho', 3, '12'], [2, 'Remo sentado', 3, '12'],
      [4, 'Hip thrust', 3, '10'], [4, 'Zancadas', 3, '12'], [4, 'Press de hombro', 3, '10']
    ].forEach(function (f) {
      e.rutina.push({ id: nuevoId(), dia: f[0], nombre: f[1], series: f[2], reps: f[3], pesoObjetivo: null });
    });
    return e;
  }

  // ---------- Rutina ----------
  // Datos extra que solo tienen los ejercicios de una rutina sugerida.
  var EXTRAS = ['origen', 'catalogoId', 'unidad', 'porLado', 'descanso', 'series12', 'nota', 'grupo'];

  function limpiarEjercicio(d) {
    var r = {
      dia: exigirNumero(d.dia, [0, 6], 'Día', true),
      nombre: exigirTexto(d.nombre, 'Ejercicio', 60),
      series: exigirNumero(d.series, RANGOS.series, 'Series', true),
      reps: exigirTexto(d.reps, 'Repeticiones', 20),
      pesoObjetivo: vacio(d.pesoObjetivo) ? null
        : exigirNumero(d.pesoObjetivo, RANGOS.pesoLevantado, 'Peso objetivo')
    };
    if (d.origen === 'sugerida') r.origen = 'sugerida';
    if (d.catalogoId !== undefined) r.catalogoId = exigirTexto(d.catalogoId, 'Código', 10);
    if (d.unidad === 'r' || d.unidad === 's') r.unidad = d.unidad;
    if (typeof d.porLado === 'boolean') r.porLado = d.porLado;
    if (d.descanso !== undefined) r.descanso = exigirTexto(d.descanso, 'Descanso', 20);
    if (d.series12 !== undefined) r.series12 = exigirNumero(d.series12, RANGOS.series, 'Series', true);
    if (d.nota !== undefined) r.nota = exigirTexto(d.nota, 'Nota', 300);
    if (d.grupo !== undefined) r.grupo = exigirTexto(d.grupo, 'Grupo', 40);
    return r;
  }

  // El "plan" son las indicaciones de una rutina sugerida: calentamiento, avisos, etc.
  function limpiarPlan(p, hoy) {
    function texto(v, nombre) {
      if (typeof v !== 'string' || v.length > 400) throw new Error('Plan dañado: ' + nombre + '.');
      return v;
    }
    if (!p || !Array.isArray(p.avisos) || !Array.isArray(p.dias) || p.avisos.length > 40 || p.dias.length > 7) {
      throw new Error('Plan dañado.');
    }
    var limpio = {
      fecha: exigirFecha(p.fecha, hoy),
      minutos: exigirNumero(p.minutos, [1, 300], 'Minutos', true),
      experiencia: p.experiencia === 'I' ? 'I' : 'P',
      conservador: p.conservador === true,
      avisos: p.avisos.map(function (a) { return texto(a, 'aviso'); }),
      dias: p.dias.map(function (d) {
        return {
          dia: exigirNumero(d.dia, [0, 6], 'Día', true), titulo: texto(d.titulo, 'título'),
          minutos: exigirNumero(d.minutos, [0, 300], 'Minutos', true),
          calentamiento: texto(d.calentamiento, 'calentamiento'), cardio: texto(d.cardio, 'cardio'),
          cierre: texto(d.cierre, 'cierre')
        };
      })
    };
    if (p.propia === true) limpio.propia = true; // rutina escrita a mano, no sugerida
    return limpio;
  }

  // ---------- Historial de rutinas ----------
  var MAX_GUARDADAS = 50;

  function nombreDeRutina(estado) {
    if (estado.nombreRutina) return estado.nombreRutina;
    if (estado.rutinaEsEjemplo) return 'Rutina de ejemplo';
    if (estado.plan) return estado.plan.propia ? 'Mi rutina de siempre' : 'Rutina sugerida';
    return 'Mi rutina';
  }

  // Dos rutinas son la misma si tienen los mismos ejercicios, días, series y repeticiones.
  function firma(rutina) {
    return JSON.stringify(rutina.map(function (x) { return [x.dia, x.nombre, x.series, x.reps]; }));
  }

  function copiar(v) { return JSON.parse(JSON.stringify(v)); }

  // Guarda la rutina actual en el historial. La de ejemplo y las vacías no se guardan.
  function archivarRutina(estado, hoy) {
    hoy = hoy || fechaLocal();
    if (!estado.rutina.length || estado.rutinaEsEjemplo) return null;
    var guardada = {
      id: nuevoId(), nombre: nombreDeRutina(estado),
      desde: estado.rutinaDesde || (estado.plan ? estado.plan.fecha : hoy), hasta: hoy,
      rutina: copiar(estado.rutina)
    };
    if (estado.plan) guardada.plan = copiar(estado.plan);
    // Si ya estaba guardada igual, se actualiza en vez de repetirla.
    var lista = (estado.historialRutinas || []).filter(function (r) {
      return !(r.nombre === guardada.nombre && firma(r.rutina) === firma(guardada.rutina));
    });
    estado.historialRutinas = lista.concat(guardada).slice(-MAX_GUARDADAS);
    return guardada;
  }

  function ponerRutina(estado, rutina, plan, nombre, hoy) {
    estado.rutina = rutina.map(function (x) { return Object.assign({ id: nuevoId() }, limpiarEjercicio(x)); });
    if (plan) estado.plan = limpiarPlan(plan, hoy); else delete estado.plan;
    estado.nombreRutina = exigirTexto(nombre, 'Nombre de la rutina', 40);
    estado.rutinaDesde = hoy || fechaLocal();
    estado.rutinaEsEjemplo = false;
  }

  // Empieza una rutina nueva (en blanco o copiando la actual). La actual queda guardada.
  function nuevaRutina(estado, nombre, conCopia, hoy) {
    var limpio = exigirTexto(nombre, 'Nombre de la rutina', 40);
    var rutina = conCopia ? copiar(estado.rutina) : [];
    var plan = conCopia && estado.plan ? copiar(estado.plan) : null;
    archivarRutina(estado, hoy);
    ponerRutina(estado, rutina, plan, limpio, hoy);
  }

  function guardadaPorId(estado, id) {
    var r = (estado.historialRutinas || []).find(function (x) { return x.id === id; });
    if (!r) throw new Error('Esa rutina ya no está en el historial.');
    return r;
  }

  function borrarRutinaGuardada(estado, id) {
    var lista = (estado.historialRutinas || []).filter(function (x) { return x.id !== id; });
    if (lista.length) estado.historialRutinas = lista; else delete estado.historialRutinas;
  }

  function usarRutinaGuardada(estado, id, hoy) {
    var elegida = guardadaPorId(estado, id);
    archivarRutina(estado, hoy);
    borrarRutinaGuardada(estado, id);
    ponerRutina(estado, elegida.rutina, elegida.plan, elegida.nombre, hoy);
  }

  // id vacío = la rutina que está en uso.
  function renombrarRutina(estado, id, nombre) {
    var limpio = exigirTexto(nombre, 'Nombre de la rutina', 40);
    if (id) guardadaPorId(estado, id).nombre = limpio; else estado.nombreRutina = limpio;
  }

  // Vuelve a poner un ejercicio que se acaba de quitar.
  function restaurarEjercicio(estado, ejercicio, posicion) {
    if (estado.rutina.some(function (x) { return x.id === ejercicio.id; })) return;
    estado.rutina.splice(posicion, 0, Object.assign({ id: ejercicio.id }, limpiarEjercicio(ejercicio)));
  }

  // Reemplaza la rutina por una sugerida. El historial no se toca.
  function aplicarSugerencia(estado, sugerencia, hoy) {
    var rutina = sugerencia.rutina.map(function (x) { return Object.assign({ id: nuevoId() }, limpiarEjercicio(x)); });
    var plan = limpiarPlan(sugerencia.plan, hoy);
    var extras = sugerencia.extras || {};
    if (!vacio(extras.estatura)) estado.estatura = exigirNumero(extras.estatura, RANGOS.estatura, 'Estatura');
    if (!vacio(extras.peso)) registrarPeso(estado, { fecha: hoy || fechaLocal(), kg: extras.peso }, hoy);
    archivarRutina(estado, hoy);
    estado.rutina = rutina;
    estado.plan = plan;
    estado.rutinaEsEjemplo = false;
    estado.nombreRutina = plan.propia ? 'Mi rutina de siempre' : 'Rutina sugerida';
    estado.rutinaDesde = hoy || fechaLocal();
  }

  function guardarEjercicio(estado, datos, id) {
    var limpio = limpiarEjercicio(datos);
    if (id) {
      var actual = estado.rutina.find(function (x) { return x.id === id; });
      if (!actual) throw new Error('Ese ejercicio ya no existe.');
      // Si pasa a ser otro ejercicio, ya no aplican la técnica ni los datos sugeridos.
      if (claveEjercicio(actual.nombre) !== claveEjercicio(limpio.nombre)) {
        EXTRAS.forEach(function (k) { delete actual[k]; });
      }
      // Si ella cambia las series a mano, manda su número desde la primera semana.
      if (actual.series !== limpio.series) delete actual.series12;
      Object.assign(actual, limpio);
      // Si cambia el nombre, el historial de ese ejercicio lo sigue.
      estado.entrenos.forEach(function (r) { if (r.ejercicioId === id) r.ejercicio = limpio.nombre; });
    } else {
      estado.rutina.push(Object.assign({ id: nuevoId() }, limpio));
    }
    estado.rutinaEsEjemplo = false;
  }

  // Quita el ejercicio de la rutina. El historial NO se borra.
  function quitarEjercicio(estado, id) {
    estado.rutina = estado.rutina.filter(function (x) { return x.id !== id; });
    estado.rutinaEsEjemplo = false;
  }

  function vaciarRutina(estado) { estado.rutina = []; delete estado.plan; estado.rutinaEsEjemplo = false; }

  // ---------- Registros ----------
  function limpiarEntreno(d, hoy) {
    if (d.soloPeso === true) {
      return {
        ejercicioId: String(d.ejercicioId || ''),
        ejercicio: exigirTexto(d.ejercicio, 'Ejercicio', 60),
        fecha: exigirFecha(d.fecha, hoy),
        peso: exigirNumero(d.peso, RANGOS.pesoLevantado, 'Peso'),
        series: 1, reps: 1, soloPeso: true // series y reps no se conocen y no se muestran
      };
    }
    var r = {
      ejercicioId: String(d.ejercicioId || ''),
      ejercicio: exigirTexto(d.ejercicio, 'Ejercicio', 60),
      fecha: exigirFecha(d.fecha, hoy),
      peso: exigirNumero(d.peso, RANGOS.pesoLevantado, 'Peso'),
      series: exigirNumero(d.series, RANGOS.series, 'Series', true),
      reps: exigirNumero(d.reps, RANGOS.reps, d.unidad === 's' ? 'Segundos' : 'Repeticiones', true)
    };
    if (d.unidad === 's') r.unidad = 's'; // en este caso "reps" guarda segundos
    return r;
  }

  function registrarEntreno(estado, datos, hoy) {
    estado.entrenos.push(Object.assign({ id: nuevoId() }, limpiarEntreno(datos, hoy)));
    estado.entrenos.sort(porFecha);
  }

  // Anota el peso alzado en varios ejercicios de una vez. Las casillas vacías se ignoran.
  function registrarPesos(estado, fecha, filas, hoy) {
    var nuevos = filas.filter(function (f) { return !vacio(f.peso); }).map(function (f) {
      return limpiarEntreno({ ejercicio: f.ejercicio, ejercicioId: f.ejercicioId, fecha: fecha, peso: f.peso, soloPeso: true }, hoy);
    });
    if (!nuevos.length) throw new Error('Escribe el peso de al menos un ejercicio.');
    nuevos.forEach(function (n) {
      var clave = claveEjercicio(n.ejercicio);
      // Volver a anotar el mismo día corrige el valor, no lo duplica.
      estado.entrenos = estado.entrenos.filter(function (r) {
        return !(r.soloPeso && r.fecha === n.fecha && claveEjercicio(r.ejercicio) === clave);
      });
      estado.entrenos.push(Object.assign({ id: nuevoId() }, n));
    });
    estado.entrenos.sort(porFecha);
    return nuevos.length;
  }

  // Un solo peso corporal por día: si ya había uno, se reemplaza.
  function registrarPeso(estado, datos, hoy) {
    var fecha = exigirFecha(datos.fecha, hoy);
    var kg = exigirNumero(datos.kg, RANGOS.pesoCorporal, 'Peso');
    var previo = estado.peso.find(function (x) { return x.fecha === fecha; });
    if (previo) { previo.kg = kg; return 'reemplazado'; }
    estado.peso.push({ id: nuevoId(), fecha: fecha, kg: kg });
    estado.peso.sort(porFecha);
    return 'nuevo';
  }

  function limpiarMedidas(d, hoy) {
    var r = { fecha: exigirFecha(d.fecha, hoy) };
    var alguna = false;
    MEDIDAS.forEach(function (m) {
      if (vacio(d[m.clave])) return;
      r[m.clave] = exigirNumero(d[m.clave], RANGOS.medida, m.nombre);
      alguna = true;
    });
    if (!alguna) throw new Error('Escribe al menos una medida.');
    return r;
  }

  // Si ya había medidas ese día, solo se actualizan las que escribas.
  function registrarMedidas(estado, datos, hoy) {
    var limpio = limpiarMedidas(datos, hoy);
    var previo = estado.medidas.find(function (x) { return x.fecha === limpio.fecha; });
    if (previo) { Object.assign(previo, limpio); return 'actualizado'; }
    estado.medidas.push(Object.assign({ id: nuevoId() }, limpio));
    estado.medidas.sort(porFecha);
    return 'nuevo';
  }

  function borrarRegistro(estado, lista, id) {
    if (['entrenos', 'peso', 'medidas'].indexOf(lista) === -1) throw new Error('Lista desconocida.');
    var quitado = estado[lista].find(function (x) { return x.id === id; });
    estado[lista] = estado[lista].filter(function (x) { return x.id !== id; });
    // Si ese día tenía músculos anotados a mano, se conserva la asistencia: solo se borra el registro.
    if (lista === 'entrenos' && quitado && (estado.musculos || {})[quitado.fecha] && !fechasDeGym(estado).has(quitado.fecha)) {
      ponerCheck(estado, quitado.fecha, true);
    }
  }

  // ---------- Asistencia al gimnasio ----------
  // Un día cuenta si se marcó a mano o si tiene ejercicios registrados.
  function fechasDeGym(estado) {
    var fechas = new Set(estado.asistencias || []);
    estado.entrenos.forEach(function (r) { if (!r.soloPeso) fechas.add(r.fecha); });
    return fechas;
  }

  // Pone o quita el check de un día.
  function marcarAsistencia(estado, fecha, hoy) {
    exigirFecha(fecha, hoy);
    if (estado.entrenos.some(function (r) { return r.fecha === fecha && !r.soloPeso; })) {
      throw new Error('Ese día ya cuenta porque tiene ejercicios registrados.');
    }
    var estaba = (estado.asistencias || []).indexOf(fecha) !== -1;
    ponerCheck(estado, fecha, !estaba);
    if (estaba) {
      ponerHorario(estado, fecha, null);
      if (estado.musculos) ponerMusculos(estado, fecha, [], hoy);
    } else if (estado.descansos) registrarDescanso(estado, fecha, false, hoy);
    return estaba ? 'quitado' : 'marcado';
  }

  // ---------- Quitar el entreno de un día (con vuelta atrás) ----------
  // Un día con ejercicios guardados cuenta solo por ellos: para quitarlo hay que quitar esos registros.
  function quitarDia(estado, fecha, hoy) {
    exigirFecha(fecha, hoy);
    var quitados = estado.entrenos.filter(function (r) { return r.fecha === fecha && !r.soloPeso; });
    var copia = {
      fecha: fecha, entrenos: JSON.parse(JSON.stringify(quitados)), asistencia: (estado.asistencias || []).indexOf(fecha) !== -1,
      horario: (estado.horarios || {})[fecha] || null, musculos: (estado.musculos || {})[fecha] || null
    };
    estado.entrenos = estado.entrenos.filter(function (r) { return !(r.fecha === fecha && !r.soloPeso); });
    ponerCheck(estado, fecha, false);
    ponerHorario(estado, fecha, null);
    if (estado.musculos) ponerMusculos(estado, fecha, [], hoy);
    return copia;
  }
  function restaurarDia(estado, copia, hoy) {
    if (!copia || !fechaValida(copia.fecha) || !Array.isArray(copia.entrenos)) throw new Error('No hay nada que deshacer.');
    exigirFecha(copia.fecha, hoy);
    copia.entrenos.forEach(function (r) {
      if (!estado.entrenos.some(function (x) { return x.id === r.id; })) estado.entrenos.push(r);
    });
    estado.entrenos.sort(porFecha);
    if (copia.asistencia) ponerCheck(estado, copia.fecha, true);
    if (copia.horario) ponerHorario(estado, copia.fecha, copia.horario);
    if (copia.musculos) ponerMusculos(estado, copia.fecha, copia.musculos, hoy);
  }

  // ---------- Mensualidad del gimnasio: dura un mes desde que paga ----------
  function sumarMes(fecha) {
    var p = fecha.split('-').map(Number);
    var ultimo = new Date(p[0], p[1] + 1, 0).getDate(); // 31 de enero + 1 mes = fin de febrero
    return fechaLocal(new Date(p[0], p[1], Math.min(p[2], ultimo)));
  }
  function limpiarMensualidad(m, hoy) {
    var fecha = exigirFecha(m && m.fecha, hoy);
    var r = { id: m && typeof m.id === 'string' && m.id ? m.id : nuevoId(), fecha: fecha, vence: sumarMes(fecha) };
    // "90.000" o "90,000" son noventa mil: se quitan los puntos y comas de miles.
    if (typeof m.monto === 'string' && /^\s*\d{1,3}([.,]\d{3})+\s*$/.test(m.monto)) m.monto = m.monto.replace(/[.,\s]/g, '');
    if (m.monto !== undefined && !vacio(m.monto)) r.monto = exigirNumero(m.monto, [0, 10000000], 'Valor');
    return r;
  }
  function registrarMensualidad(estado, datos, hoy) {
    var nueva = limpiarMensualidad(datos, hoy);
    var lista = (estado.mensualidades || []).filter(function (x) { return x.fecha !== nueva.fecha; });
    estado.mensualidades = encadenarPagos(lista.concat(nueva)).slice(-60);
    return nueva;
  }
  // Si pagó antes de que venciera, el mes nuevo empieza cuando termina el anterior: no pierde días.
  function encadenarPagos(lista) {
    var hasta = null;
    return lista.sort(porFecha).map(function (x) {
      x.vence = sumarMes(hasta && hasta > x.fecha ? hasta : x.fecha);
      hasta = x.vence;
      return x;
    });
  }
  function quitarMensualidad(estado, id) {
    var lista = (estado.mensualidades || []).filter(function (x) { return x.id !== id; });
    if (lista.length) estado.mensualidades = encadenarPagos(lista); else delete estado.mensualidades;
  }
  // Cómo va la mensualidad: sin registro, vigente, por vencer (5 días o menos) o vencida.
  function estadoMensualidad(estado, hoy) {
    hoy = hoy || fechaLocal();
    var lista = estado.mensualidades || [];
    if (!lista.length) return { tiene: false };
    var ultima = lista.slice().sort(function (a, b) { return a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : 0; }).pop();
    var dias = numeroDeDia(ultima.vence) - numeroDeDia(hoy);
    return { tiene: true, pago: ultima.fecha, vence: ultima.vence, monto: ultima.monto, dias: dias,
      estado: dias < 0 ? 'vencida' : dias <= 5 ? 'pronto' : 'vigente' };
  }

  // ---------- Mercado: lo que ella agrega y lo que ya compró ----------
  function limpiarCompra(c) {
    var r = {
      id: c && typeof c.id === 'string' && c.id ? c.id : nuevoId(),
      nombre: exigirTexto(c && c.nombre, 'Qué compras', 40), comprado: !!(c && c.comprado)
    };
    if (c.cantidad !== undefined && String(c.cantidad).trim() !== '') r.cantidad = exigirTexto(c.cantidad, 'Cantidad', 30);
    return r;
  }
  function agregarCompra(estado, datos) {
    var lista = estado.compras || [];
    if (lista.length >= 80) throw new Error('Ya tienes 80 cosas agregadas: quita alguna.');
    var nueva = limpiarCompra({ nombre: datos.nombre, cantidad: datos.cantidad });
    var clave = claveEjercicio(nueva.nombre); // sin tildes ni mayúsculas
    var igual = lista.find(function (c) { return claveEjercicio(c.nombre) === clave; });
    if (igual) throw new Error('"' + igual.nombre + '" ya está en tu lista. Para cambiar la cantidad, quítalo y agrégalo de nuevo.');
    estado.compras = lista.concat(nueva);
    return nueva;
  }
  function marcarCompra(estado, id) {
    (estado.compras || []).forEach(function (c) { if (c.id === id) c.comprado = !c.comprado; });
  }
  function quitarCompra(estado, id) {
    var lista = (estado.compras || []).filter(function (c) { return c.id !== id; });
    if (lista.length) estado.compras = lista; else delete estado.compras;
  }
  // Marca o desmarca un alimento del menú como ya comprado.
  function marcarMercado(estado, clave) {
    var nombre = exigirTexto(clave, 'Alimento', 30);
    var lista = estado.tengo || [];
    lista = lista.indexOf(nombre) === -1 ? lista.concat(nombre) : lista.filter(function (x) { return x !== nombre; });
    if (lista.length) estado.tengo = lista; else delete estado.tengo;
  }
  function mercadoNuevo(estado) {
    delete estado.tengo;
    (estado.compras || []).forEach(function (c) { c.comprado = false; });
  }

  // ---------- Descansos elegidos ----------
  // Un descanso no cuenta como asistencia y es distinto de la pausa por salud.
  function registrarDescanso(estado, fecha, activo, hoy) {
    exigirFecha(fecha, hoy);
    if (activo && fechasDeGym(estado).has(fecha)) throw new Error('Ese día ya cuenta como asistencia.');
    var lista = (estado.descansos || []).filter(function (f) { return f !== fecha; });
    if (activo) lista = lista.concat(fecha).sort();
    if (lista.length) estado.descansos = lista; else delete estado.descansos;
    if (activo && estado.eleccion && estado.eleccion.fecha === fecha) delete estado.eleccion;
  }

  // ---------- Músculos que dijo haber trabajado ----------
  var MUSCULOS = ['pierna', 'glúteo', 'espalda', 'pecho', 'hombro', 'brazos', 'abdomen', 'cardio'];
  function ponerMusculos(estado, fecha, zonas, hoy) {
    exigirFecha(fecha, hoy);
    if (!Array.isArray(zonas) || zonas.some(function (z) { return MUSCULOS.indexOf(z) === -1; })) throw new Error('Músculo desconocido.');
    if (zonas.length && !fechasDeGym(estado).has(fecha)) throw new Error('Primero marca que ese día fuiste.');
    var todos = Object.assign({}, estado.musculos);
    var limpias = MUSCULOS.filter(function (z) { return zonas.indexOf(z) !== -1; });
    if (limpias.length) todos[fecha] = limpias; else delete todos[fecha];
    if (Object.keys(todos).length) estado.musculos = todos; else delete estado.musculos;
  }

  // ---------- Cambiar el día libre solo por una semana ----------
  function lunesDe(fecha) {
    var p = fecha.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return fechaLocal(new Date(p[0], p[1] - 1, p[2] - diaDeSemana(d)));
  }
  function cambioDeSemana(estado, fecha) {
    var c = estado.cambioSemana;
    return c && c.semana === lunesDe(fecha || fechaLocal()) ? c : null;
  }
  // Qué día de la rutina toca en ese día del calendario. null = libre por el cambio.
  function diaFuente(estado, dia, fecha) {
    var c = cambioDeSemana(estado, fecha);
    if (!c) return dia;
    if (dia === c.libre) return null;
    return dia === c.trabaja ? c.libre : dia;
  }
  // libre: día que quiere descansar. trabaja: día libre en el que hará esa rutina.
  function cambiarDiaLibre(estado, libre, trabaja, hoy) {
    hoy = hoy || fechaLocal();
    function hay(d) { return estado.rutina.some(function (x) { return x.dia === d; }); }
    if (!(libre >= 0 && libre <= 6 && trabaja >= 0 && trabaja <= 6) || !hay(libre) || hay(trabaja)) {
      throw new Error('Elige un día con rutina para descansar y un día libre para hacerla.');
    }
    estado.cambioSemana = { semana: lunesDe(hoy), libre: libre, trabaja: trabaja };
  }
  function quitarCambioDeDia(estado) { delete estado.cambioSemana; }

  // ---------- Entrenar aunque tocara descansar ----------
  function elegirSesion(estado, fecha, dia, hoy) {
    exigirFecha(fecha, hoy);
    if (!(Number.isInteger(dia) && dia >= 0 && dia <= 6) || !estado.rutina.some(function (x) { return x.dia === dia; })) {
      throw new Error('Elige un día que tenga rutina.');
    }
    if (estado.descansos) registrarDescanso(estado, fecha, false, hoy);
    estado.eleccion = { fecha: fecha, dia: dia };
  }
  function quitarEleccion(estado) { delete estado.eleccion; }

  function ponerCheck(estado, fecha, fue) {
    var lista = (estado.asistencias || []).filter(function (f) { return f !== fecha; });
    if (fue) lista = lista.concat(fecha).sort();
    if (lista.length) estado.asistencias = lista; else delete estado.asistencias;
  }

  function ponerHorario(estado, fecha, horario) {
    var todos = Object.assign({}, estado.horarios);
    if (horario) todos[fecha] = horario; else delete todos[fecha];
    if (Object.keys(todos).length) estado.horarios = todos; else delete estado.horarios;
  }

  // Hora de ingreso y de salida, en formato de 24 horas ("18:30").
  function limpiarHorario(d) {
    var forma = /^([01]\d|2[0-3]):[0-5]\d$/;
    var entrada = String(d.entrada || '').trim(), salida = String(d.salida || '').trim();
    if (!entrada && !salida) return null;
    if (!entrada) throw new Error('Escribe primero la hora de ingreso.');
    if (!forma.test(entrada)) throw new Error('Revisa la hora de ingreso.');
    if (!salida) return { entrada: entrada };
    if (!forma.test(salida)) throw new Error('Revisa la hora de salida.');
    if (salida <= entrada) throw new Error('La hora de salida debe ser después de la de ingreso.');
    return { entrada: entrada, salida: salida };
  }

  // Guarda las horas de un día. Escribir una hora marca la asistencia.
  function guardarHorario(estado, fecha, datos, hoy) {
    exigirFecha(fecha, hoy);
    var horario = limpiarHorario(datos);
    ponerHorario(estado, fecha, horario);
    if (horario) ponerCheck(estado, fecha, true);
    return horario;
  }

  function minutosEnGym(horario) {
    if (!horario || !horario.salida) return null;
    function aMinutos(h) { return Number(h.slice(0, 2)) * 60 + Number(h.slice(3)); }
    return aMinutos(horario.salida) - aMinutos(horario.entrada);
  }

  // Visitas con hora de un mes y cuánto tiempo sumaron.
  function horasDelMes(estado, mes) {
    var visitas = Object.keys(estado.horarios || {}).filter(function (f) { return f.slice(0, 7) === mes; }).sort()
      .map(function (f) {
        var h = estado.horarios[f];
        return { fecha: f, entrada: h.entrada, salida: h.salida || null, minutos: minutosEnGym(h) };
      });
    var completas = visitas.filter(function (v) { return v.minutos !== null; });
    var total = completas.reduce(function (t, v) { return t + v.minutos; }, 0);
    return { visitas: visitas, total: total, promedio: completas.length ? Math.round(total / completas.length) : null };
  }

  // mes con formato "2026-11". Devuelve las casillas del calendario, de lunes a domingo.
  function mesDeGym(estado, mes, hoy) {
    hoy = hoy || fechaLocal();
    var ano = Number(mes.slice(0, 4)), n = Number(mes.slice(5, 7)) - 1;
    var fechas = fechasDeGym(estado);
    var total = new Date(ano, n + 1, 0).getDate();
    var dias = [];
    for (var d = 1; d <= total; d++) {
      var fecha = mes + '-' + dos(d);
      var semana = diaDeSemana(new Date(ano, n, d));
      var fuente = diaFuente(estado, semana, fecha);
      dias.push({
        fecha: fecha, numero: d, dia: semana, fue: fechas.has(fecha), esHoy: fecha === hoy, futuro: fecha > hoy,
        descanso: !fechas.has(fecha) && (estado.descansos || []).indexOf(fecha) !== -1,
        pausa: !fechas.has(fecha) && (estado.pausas || []).some(function (x) { return fecha >= x.desde && fecha <= x.hasta; }),
        planeado: fuente !== null && (estado.rutina.some(function (x) { return x.dia === fuente; }) ||
          !!(estado.plan && estado.plan.dias.some(function (x) { return x.dia === fuente; })))
      });
    }
    return {
      dias: dias, vacios: diaDeSemana(new Date(ano, n, 1)),
      asistidos: dias.filter(function (x) { return x.fue; }).length,
      planeados: dias.filter(function (x) { return x.planeado; }).length
    };
  }

  // ---------- Videos propios ----------
  // Solo se aceptan enlaces seguros de YouTube.
  function limpiarVideo(texto) {
    var url;
    try { url = new URL(String(texto).trim()); } catch (e) { url = null; }
    var sitios = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];
    if (!url || url.protocol !== 'https:' || sitios.indexOf(url.hostname) === -1 || url.href.length > 300) {
      throw new Error('Pega un enlace de YouTube que empiece por https://');
    }
    return url.href;
  }

  // El video queda unido al nombre del ejercicio. Texto vacío = quitarlo.
  function guardarVideo(estado, ejercicio, enlace) {
    var clave = claveEjercicio(ejercicio);
    var videos = Object.assign({}, estado.videos);
    if (vacio(enlace)) delete videos[clave]; else videos[clave] = limpiarVideo(enlace);
    if (Object.keys(videos).length) estado.videos = videos; else delete estado.videos;
    return videos[clave] || null;
  }

  function miVideo(estado, ejercicio) {
    var clave = claveEjercicio(ejercicio);
    return estado.videos && Object.prototype.hasOwnProperty.call(estado.videos, clave) ? estado.videos[clave] : null;
  }

  // ---------- Traer datos de otra app ----------
  // Agrega pesos y medidas SIN reemplazar lo que ya está.
  function agregarDatos(estado, datos, hoy) {
    if (!datos || datos.tipo !== 'migym-agregar' || !Array.isArray(datos.peso) || !Array.isArray(datos.medidas)) {
      throw new Error('Ese archivo no es de datos para agregar.');
    }
    var nuevos = datos.peso.map(function (p) {
      return { fecha: exigirFecha(p.fecha, hoy), kg: exigirNumero(p.kg, RANGOS.pesoCorporal, 'Peso') };
    });
    var medidas = datos.medidas.map(function (m) { return limpiarMedidas(m, hoy); });
    var cuenta = { pesos: 0, medidas: 0 };
    nuevos.forEach(function (p) {
      if (estado.peso.some(function (x) { return x.fecha === p.fecha; })) return;
      registrarPeso(estado, p, hoy);
      cuenta.pesos += 1;
    });
    medidas.forEach(function (m) {
      var previo = estado.medidas.find(function (x) { return x.fecha === m.fecha; });
      var faltan = {};
      MEDIDAS.forEach(function (c) {
        if (m[c.clave] !== undefined && (!previo || previo[c.clave] === undefined)) faltan[c.clave] = m[c.clave];
      });
      if (!Object.keys(faltan).length) return;
      registrarMedidas(estado, Object.assign({ fecha: m.fecha }, faltan), hoy);
      cuenta.medidas += 1;
    });
    return cuenta;
  }

  // ---------- Cálculos de avance ----------
  function resumenSerie(puntos) {
    if (!puntos.length) return null;
    var primero = puntos[0];
    var ultimo = puntos[puntos.length - 1];
    var anterior = puntos.length > 1 ? puntos[puntos.length - 2] : null;
    return {
      cantidad: puntos.length,
      primero: primero,
      ultimo: ultimo,
      maximo: puntos.reduce(function (m, p) { return p.valor > m.valor ? p : m; }, primero),
      cambioTotal: redondear(ultimo.valor - primero.valor),
      cambioAnterior: anterior ? redondear(ultimo.valor - anterior.valor) : null
    };
  }

  function redondear(n) { var r = Math.round(n * 100) / 100; return r === 0 ? 0 : r; }

  // Ritmo semanal: la pendiente de la línea que mejor se ajusta a los últimos
  // 28 días. Con pocos datos devuelve null: no se inventa una tendencia.
  function ritmoSemanal(puntos) {
    if (!puntos.length) return null;
    var fin = numeroDeDia(puntos[puntos.length - 1].fecha);
    var r = puntos.filter(function (p) { return fin - numeroDeDia(p.fecha) <= 28; });
    if (r.length < 3 || fin - numeroDeDia(r[0].fecha) < 14) return null;
    var xs = r.map(function (p) { return numeroDeDia(p.fecha); });
    var mx = xs.reduce(function (a, b) { return a + b; }, 0) / r.length;
    var my = r.reduce(function (a, p) { return a + p.valor; }, 0) / r.length;
    var arriba = 0, abajo = 0;
    r.forEach(function (p, i) {
      arriba += (xs[i] - mx) * (p.valor - my);
      abajo += (xs[i] - mx) * (xs[i] - mx);
    });
    return redondear(arriba / abajo * 7);
  }

  function seriePeso(estado) {
    return estado.peso.slice().sort(porFecha).map(function (x) { return { fecha: x.fecha, valor: x.kg }; });
  }

  function serieMedida(estado, clave) {
    return estado.medidas.slice().sort(porFecha)
      .filter(function (x) { return typeof x[clave] === 'number'; })
      .map(function (x) { return { fecha: x.fecha, valor: x[clave] }; });
  }

  function ejerciciosConHistorial(estado) {
    var mapa = new Map();
    estado.entrenos.slice().sort(porFecha).forEach(function (r) {
      mapa.set(claveEjercicio(r.ejercicio), r.ejercicio);
    });
    return Array.from(mapa, function (p) { return { clave: p[0], nombre: p[1] }; })
      .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
  }

  // Una marca es mejor si tiene más peso; con el mismo peso, más repeticiones;
  // y con las mismas repeticiones, más series.
  function esMejorMarca(a, b) {
    if (a.valor !== b.valor) return a.valor > b.valor;
    if (a.reps !== b.reps) return a.reps > b.reps;
    return a.series > b.series;
  }

  function marcaDe(r) {
    var marca = { fecha: r.fecha, valor: r.peso, reps: r.soloPeso ? 0 : r.reps, series: r.soloPeso ? 0 : r.series };
    if (r.unidad) marca.unidad = r.unidad;
    if (r.soloPeso) marca.soloPeso = true;
    return marca;
  }

  // La mejor marca de cada fecha.
  function serieEjercicio(estado, clave) {
    var porDia = new Map();
    estado.entrenos.forEach(function (r) {
      if (claveEjercicio(r.ejercicio) !== clave) return;
      var marca = marcaDe(r);
      if (!porDia.has(r.fecha) || esMejorMarca(marca, porDia.get(r.fecha))) porDia.set(r.fecha, marca);
    });
    return Array.from(porDia.values()).sort(porFecha);
  }

  function mejorMarca(serie) {
    return serie.reduce(function (m, p) { return !m || esMejorMarca(p, m) ? p : m; }, null);
  }

  // Cuánto cambió entre dos marcas: kilos, repeticiones y series por separado.
  function cambioEntreMarcas(antes, ahora) {
    var sinDetalle = antes.soloPeso || ahora.soloPeso;
    return {
      peso: redondear(ahora.valor - antes.valor),
      reps: sinDetalle ? 0 : ahora.reps - antes.reps,
      series: sinDetalle ? 0 : ahora.series - antes.series
    };
  }

  function ultimoEntreno(estado, nombre) {
    var clave = claveEjercicio(nombre);
    var lista = estado.entrenos.filter(function (r) { return claveEjercicio(r.ejercicio) === clave; })
      .sort(porFecha);
    return lista.length ? lista[lista.length - 1] : null;
  }

  // Días en que fuiste durante la semana actual (lunes a domingo).
  function diasEntrenadosEstaSemana(estado, hoy) {
    hoy = hoy || fechaLocal();
    var p = hoy.split('-').map(Number);
    var lunes = numeroDeDia(hoy) - diaDeSemana(new Date(p[0], p[1] - 1, p[2]));
    return Array.from(fechasDeGym(estado)).filter(function (f) {
      var n = numeroDeDia(f);
      return n >= lunes && n <= lunes + 6;
    }).length;
  }

  // ---------- Evaluación del mes ----------
  function mesAnterior(mes, cuantos) {
    var d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 - (cuantos || 1), 1);
    return fechaLocal(d).slice(0, 7);
  }

  // Compara la mejor marca de cada ejercicio en el mes contra el último mes
  // anterior en que se hizo. Sube o baja según el peso; con igual peso, según reps.
  function evaluacionDelMes(estado, mes, hoy) {
    var ejercicios = ejerciciosConHistorial(estado).map(function (e) {
      var serie = serieEjercicio(estado, e.clave);
      var ahora = mejorMarca(serie.filter(function (m) { return m.fecha.slice(0, 7) === mes; }));
      if (!ahora) return null;
      var previas = serie.filter(function (m) { return m.fecha.slice(0, 7) < mes; });
      var antes = null;
      if (previas.length) {
        var ultimoMes = previas[previas.length - 1].fecha.slice(0, 7);
        antes = mejorMarca(previas.filter(function (m) { return m.fecha.slice(0, 7) === ultimoMes; }));
      }
      var resultado = 'nuevo';
      if (antes) {
        var c = cambioEntreMarcas(antes, ahora);
        var signo = c.peso || c.reps;
        resultado = signo > 0 ? 'sube' : signo < 0 ? 'baja' : 'igual';
      }
      return { clave: e.clave, nombre: e.nombre, antes: antes, ahora: ahora, resultado: resultado };
    }).filter(Boolean);

    function contar(r) { return ejercicios.filter(function (e) { return e.resultado === r; }).length; }
    function cambioDe(serie) {
      var delMes = serie.filter(function (p) { return p.fecha.slice(0, 7) === mes; });
      if (!delMes.length) return null;
      var previas = serie.filter(function (p) { return p.fecha.slice(0, 7) < mes; });
      var ahora = delMes[delMes.length - 1];
      var antes = previas.length ? previas[previas.length - 1] : null;
      return { antes: antes, ahora: ahora, cambio: antes ? redondear(ahora.valor - antes.valor) : null };
    }
    var kilos = estado.entrenos.reduce(function (t, r) {
      if (r.fecha.slice(0, 7) !== mes || r.soloPeso || r.unidad === 's') return t;
      return t + r.peso * r.reps * r.series;
    }, 0);
    return {
      ejercicios: ejercicios, suben: contar('sube'), igual: contar('igual'), bajan: contar('baja'), nuevos: contar('nuevo'),
      asistidos: mesDeGym(estado, mes, hoy).asistidos, kilos: Math.round(kilos),
      peso: cambioDe(seriePeso(estado)),
      medidas: MEDIDAS.map(function (m) {
        var c = cambioDe(serieMedida(estado, m.clave));
        return c ? Object.assign({ clave: m.clave, nombre: m.nombre }, c) : null;
      }).filter(Boolean)
    };
  }

  // Días de asistencia de los últimos meses, del más antiguo al más reciente.
  function asistenciaPorMes(estado, mes, cuantos) {
    var fechas = Array.from(fechasDeGym(estado));
    var lista = [];
    for (var i = cuantos - 1; i >= 0; i--) {
      var m = i ? mesAnterior(mes, i) : mes;
      lista.push({ mes: m, dias: fechas.filter(function (f) { return f.slice(0, 7) === m; }).length });
    }
    return lista;
  }

  // ---------- Cardio, descanso, progresión y ajuste de comida ----------
  function limpiarCardio(c, hoy) {
    if (!c) throw new Error('Registro de cardio dañado.');
    return { fecha: exigirFecha(c.fecha, hoy), minutos: exigirNumero(c.minutos, [1, 300], 'Minutos de cardio', true) };
  }

  // Un registro de cardio por día: si ya había, se reemplaza.
  function registrarCardio(estado, datos, hoy) {
    var nuevo = limpiarCardio(datos, hoy);
    estado.cardios = (estado.cardios || []).filter(function (c) { return c.fecha !== nuevo.fecha; }).concat(nuevo).sort(porFecha);
  }

  // Cómo dijo que llegaba cada día (una respuesta por fecha).
  var RESPUESTAS = ['bien', 'cansada', 'agujetas', 'tiempo', 'dolor'];
  var ZONAS_CUERPO = ['pierna', 'glúteo', 'espalda', 'pecho', 'hombro', 'brazos', 'abdomen', 'varias'];
  function registrarChequeo(estado, datos, hoy) {
    if (!datos || RESPUESTAS.indexOf(datos.respuesta) === -1) throw new Error('Respuesta desconocida.');
    var nuevo = { fecha: exigirFecha(datos.fecha, hoy), respuesta: datos.respuesta };
    if (datos.respuesta === 'agujetas') {
      var zonas = Array.isArray(datos.zonas) ? datos.zonas : [datos.zona];
      if (!zonas.length || zonas.some(function (z) { return ZONAS_CUERPO.indexOf(z) === -1; })) {
        throw new Error('Elige dónde sientes las agujetas.');
      }
      nuevo.zonas = zonas.filter(function (z, i) { return zonas.indexOf(z) === i; });
    }
    estado.chequeos = (estado.chequeos || []).filter(function (c) { return c.fecha !== nuevo.fecha; })
      .concat(nuevo).sort(porFecha).slice(-90);
  }
  function quitarChequeo(estado, fecha) {
    var lista = (estado.chequeos || []).filter(function (c) { return c.fecha !== fecha; });
    if (lista.length) estado.chequeos = lista; else delete estado.chequeos;
  }

  function ponerDescanso(estado, id, segundos) {
    var x = estado.rutina.find(function (r) { return r.id === id; });
    if (x) x.descanso = exigirNumero(segundos, [15, 600], 'Descanso', true) + ' s';
  }

  // Las series de la última fecha en que se hizo el ejercicio, una por una.
  function ultimasSeries(estado, nombre) {
    var ultimo = ultimoEntreno(estado, nombre);
    if (!ultimo) return [];
    var clave = claveEjercicio(nombre);
    var lista = [];
    estado.entrenos.forEach(function (r) {
      if (r.fecha !== ultimo.fecha || claveEjercicio(r.ejercicio) !== clave) return;
      for (var i = 0; i < r.series; i++) {
        lista.push({ fecha: r.fecha, peso: r.peso, reps: r.soloPeso ? null : r.reps, unidad: r.unidad });
      }
    });
    return lista;
  }

  // ¿La última vez se completó el tope de repeticiones en todas las series?
  function completoLaMeta(estado, ejercicio, series) {
    if (ejercicio.unidad === 's') return false;
    var hechas = ultimasSeries(estado, ejercicio.nombre);
    // "13,12,10,7-8" -> 13, 12, 10, 8      "8-12" -> 12
    var topes = String(ejercicio.reps).split(',').map(function (t) {
      var n = t.match(/\d+(\s*-\s*\d+)?/);
      return n ? Number(n[0].split('-').pop()) : null;
    });
    if (hechas.length < series || topes.some(function (n) { return n === null; })) return false;
    return hechas.every(function (s, i) { return s.reps !== null && s.reps >= topes[Math.min(i, topes.length - 1)]; });
  }

  function limpiarAjusteComida(a, hoy) {
    if (!a) throw new Error('Ajuste de comida dañado.');
    var bloques = Number(a.bloques);
    if (!Number.isInteger(bloques) || bloques < -2 || bloques > 3) throw new Error('Ajuste de comida dañado.');
    return { bloques: bloques, fecha: exigirFecha(a.fecha, hoy) };
  }

  function ajustarComida(estado, cambio, hoy) {
    var actual = estado.ajusteComida ? estado.ajusteComida.bloques : 0;
    estado.ajusteComida = { bloques: Math.max(-2, Math.min(3, actual + cambio)), fecha: hoy || fechaLocal() };
  }

  // ---------- Objetivos y pausas ----------
  function limpiarObjetivo(o) {
    if (!o || ['asistencia', 'fuerza', 'medida', 'peso'].indexOf(o.tipo) === -1) throw new Error('Objetivo dañado.');
    if (!fechaValida(o.desde) || !fechaValida(o.limite)) throw new Error('Objetivo con fecha dañada.');
    var r = {
      id: typeof o.id === 'string' && o.id ? o.id : nuevoId(), tipo: o.tipo,
      clave: exigirTexto(o.clave, 'Objetivo', 80), nombre: exigirTexto(o.nombre, 'Nombre del objetivo', 90),
      inicio: exigirNumero(o.inicio, [0, 1000], 'Inicio'), meta: exigirNumero(o.meta, [0, 1000], 'Meta'),
      desde: o.desde, limite: o.limite
    };
    if (o.modo === 'reps') { r.modo = 'reps'; r.pesoBase = exigirNumero(o.pesoBase, [0, 1000], 'Peso base'); }
    if (o.repsBase !== undefined) r.repsBase = exigirNumero(o.repsBase, RANGOS.reps, 'Repeticiones', true);
    return r;
  }

  function guardarObjetivo(estado, objetivo) {
    var lista = (estado.objetivos || []).concat(limpiarObjetivo(objetivo));
    if (lista.length > 60) throw new Error('Borra objetivos antiguos antes de agregar más.');
    estado.objetivos = lista;
  }

  // Cambia un objetivo sin perder su lugar ni su identificador.
  function editarObjetivo(estado, id, nuevo) {
    var lista = estado.objetivos || [];
    var i = lista.findIndex(function (o) { return o.id === id; });
    if (i === -1) throw new Error('Ese objetivo ya no existe.');
    var limpio = limpiarObjetivo(Object.assign({}, nuevo, { id: id }));
    estado.objetivos = lista.map(function (o, n) { return n === i ? limpio : o; });
  }

  function borrarObjetivo(estado, id) {
    var lista = (estado.objetivos || []).filter(function (o) { return o.id !== id; });
    if (lista.length) estado.objetivos = lista; else delete estado.objetivos;
  }

  // Las pausas sí pueden terminar en el futuro.
  function limpiarPausa(p) {
    if (!p || !fechaValida(p.desde) || !fechaValida(p.hasta)) throw new Error('Elige las dos fechas de la pausa.');
    if (p.hasta < p.desde) throw new Error('La pausa debe terminar después de empezar.');
    if (numeroDeDia(p.hasta) - numeroDeDia(p.desde) > 365) throw new Error('Una pausa dura máximo un año.');
    return { desde: p.desde, hasta: p.hasta };
  }

  function agregarPausa(estado, pausa) {
    var lista = (estado.pausas || []).concat(limpiarPausa(pausa));
    if (lista.length > 60) throw new Error('Quita pausas antiguas antes de agregar más.');
    estado.pausas = lista.sort(function (a, b) { return a.desde < b.desde ? -1 : 1; });
  }

  function quitarPausa(estado, posicion) {
    var lista = (estado.pausas || []).filter(function (p, i) { return i !== posicion; });
    if (lista.length) estado.pausas = lista; else delete estado.pausas;
  }

  // Termina la pausa de hoy sin borrar los días que ya pasaron.
  function terminarPausa(estado, hoy) {
    hoy = hoy || fechaLocal();
    var p = hoy.split('-').map(Number);
    var ayer = fechaLocal(new Date(p[0], p[1] - 1, p[2] - 1));
    var lista = (estado.pausas || []).map(function (x) {
      if (hoy < x.desde || hoy > x.hasta) return x;
      return x.desde <= ayer ? { desde: x.desde, hasta: ayer } : null;
    }).filter(Boolean);
    if (lista.length) estado.pausas = lista; else delete estado.pausas;
  }

  // ---------- Leer un respaldo ----------
  // Revisa TODO antes de aceptar. Si algo está mal, no se importa nada.
  function validarEstado(d, hoy) {
    // Un día de margen: si viajó o el reloj del celular estaba adelantado, lo anotado "mañana"
    // no puede dejar la app sin abrir. Al anotar algo nuevo, el futuro se sigue rechazando.
    if (!hoy) { var m = new Date(); hoy = fechaLocal(new Date(m.getFullYear(), m.getMonth(), m.getDate() + 1)); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('El archivo no es un respaldo de la app.');
    if (d.version !== VERSION) throw new Error('El archivo no es un respaldo de esta versión de la app.');
    var limpio = estadoVacio();
    limpio.rutinaEsEjemplo = d.rutinaEsEjemplo === true;
    var ids = new Set();
    function conId(origen, datos) {
      var id = typeof origen.id === 'string' && origen.id && !ids.has(origen.id) ? origen.id : nuevoId();
      ids.add(id);
      return Object.assign({ id: id }, datos);
    }
    var reglas = {
      rutina: limpiarEjercicio,
      entrenos: function (x) { return limpiarEntreno(x, hoy); },
      peso: function (x) {
        return { fecha: exigirFecha(x.fecha, hoy), kg: exigirNumero(x.kg, RANGOS.pesoCorporal, 'Peso') };
      },
      medidas: function (x) { return limpiarMedidas(x, hoy); }
    };
    Object.keys(reglas).forEach(function (lista) {
      if (!Array.isArray(d[lista])) throw new Error('Al respaldo le falta la sección "' + lista + '".');
      limpio[lista] = d[lista].map(function (x, i) {
        try {
          if (!x || typeof x !== 'object') throw new Error('registro vacío.');
          return conId(x, reglas[lista](x));
        } catch (err) {
          throw new Error('Respaldo dañado en "' + lista + '", registro ' + (i + 1) + ': ' + err.message);
        }
      });
    });
    ['peso', 'medidas'].forEach(function (lista) {
      var fechas = new Set(limpio[lista].map(function (x) { return x.fecha; }));
      if (fechas.size !== limpio[lista].length) throw new Error('El respaldo repite fechas en "' + lista + '".');
    });
    ['entrenos', 'peso', 'medidas'].forEach(function (lista) { limpio[lista].sort(porFecha); });
    if (d.asistencias !== undefined) {
      if (!Array.isArray(d.asistencias)) throw new Error('Respaldo dañado en "asistencias".');
      var dias = Array.from(new Set(d.asistencias.map(function (f) { return exigirFecha(f, hoy); }))).sort();
      if (dias.length) limpio.asistencias = dias;
    }
    if (d.horarios !== undefined) {
      if (!d.horarios || typeof d.horarios !== 'object' || Array.isArray(d.horarios)) throw new Error('Respaldo dañado en "horarios".');
      Object.keys(d.horarios).sort().forEach(function (f) { guardarHorario(limpio, f, d.horarios[f] || {}, hoy); });
    }
    if (d.videos !== undefined) {
      if (!d.videos || typeof d.videos !== 'object' || Array.isArray(d.videos)) throw new Error('Respaldo dañado en "videos".');
      Object.keys(d.videos).forEach(function (nombre) { guardarVideo(limpio, nombre, d.videos[nombre]); });
    }
    if (d.nombreRutina !== undefined) limpio.nombreRutina = exigirTexto(d.nombreRutina, 'Nombre de la rutina', 40);
    if (d.rutinaDesde !== undefined) limpio.rutinaDesde = exigirFecha(d.rutinaDesde, hoy);
    if (d.historialRutinas !== undefined) {
      if (!Array.isArray(d.historialRutinas) || d.historialRutinas.length > MAX_GUARDADAS) {
        throw new Error('Respaldo dañado en "historial de rutinas".');
      }
      var guardadas = d.historialRutinas.map(function (g) {
        if (!g || !Array.isArray(g.rutina)) throw new Error('Respaldo dañado en "historial de rutinas".');
        var r = {
          id: typeof g.id === 'string' && g.id ? g.id : nuevoId(),
          nombre: exigirTexto(g.nombre, 'Nombre de la rutina', 40),
          desde: exigirFecha(g.desde, hoy), hasta: exigirFecha(g.hasta, hoy),
          rutina: g.rutina.map(function (x) {
            return Object.assign({ id: typeof x.id === 'string' && x.id ? x.id : nuevoId() }, limpiarEjercicio(x));
          })
        };
        if (g.plan !== undefined) r.plan = limpiarPlan(g.plan, hoy);
        return r;
      });
      if (guardadas.length) limpio.historialRutinas = guardadas;
    }
    [['objetivos', limpiarObjetivo], ['pausas', limpiarPausa]].forEach(function (par) {
      if (d[par[0]] === undefined) return;
      if (!Array.isArray(d[par[0]]) || d[par[0]].length > 60) throw new Error('Respaldo dañado en "' + par[0] + '".');
      if (d[par[0]].length) limpio[par[0]] = d[par[0]].map(par[1]);
    });
    if (d.cardios !== undefined) {
      if (!Array.isArray(d.cardios)) throw new Error('Respaldo dañado en "cardio".');
      d.cardios.forEach(function (c) { registrarCardio(limpio, c, hoy); });
    }
    if (d.chequeos !== undefined) {
      if (!Array.isArray(d.chequeos)) throw new Error('Respaldo dañado en "chequeos".');
      d.chequeos.forEach(function (c) { registrarChequeo(limpio, c || {}, hoy); });
    }
    if (d.mensualidades !== undefined) {
      if (!Array.isArray(d.mensualidades) || d.mensualidades.length > 60) throw new Error('Respaldo dañado en "mensualidad".');
      if (d.mensualidades.length) limpio.mensualidades = encadenarPagos(d.mensualidades.map(function (x) { return limpiarMensualidad(x, hoy); }));
    }
    if (d.compras !== undefined) {
      if (!Array.isArray(d.compras) || d.compras.length > 80) throw new Error('Respaldo dañado en "mercado".');
      if (d.compras.length) limpio.compras = d.compras.map(limpiarCompra);
    }
    if (d.tengo !== undefined) {
      if (!Array.isArray(d.tengo) || d.tengo.length > 80) throw new Error('Respaldo dañado en "mercado".');
      d.tengo.forEach(function (x) { if ((limpio.tengo || []).indexOf(x) === -1) marcarMercado(limpio, x); });
    }
    if (d.descansos !== undefined) {
      if (!Array.isArray(d.descansos)) throw new Error('Respaldo dañado en "descansos".');
      // Un descanso con la fecha dañada se ignora: no puede dejar la app sin abrir.
      var libres = Array.from(new Set(d.descansos.filter(function (x) { return fechaValida(x) && x <= hoy; }))).sort();
      if (libres.length) limpio.descansos = libres;
    }
    if (d.musculos !== undefined) {
      if (!d.musculos || typeof d.musculos !== 'object' || Array.isArray(d.musculos)) throw new Error('Respaldo dañado en "músculos".');
      // Un músculo anotado en un día sin asistencia se ignora: no puede dejar la app sin abrir.
      var fueron = fechasDeGym(limpio);
      Object.keys(d.musculos).sort().forEach(function (x) {
        if (fueron.has(x)) ponerMusculos(limpio, x, d.musculos[x], hoy);
      });
    }
    if (d.cambioSemana !== undefined) {
      var c = d.cambioSemana || {};
      if (!fechaValida(c.semana) || [c.libre, c.trabaja].some(function (n) { return !(Number.isInteger(n) && n >= 0 && n <= 6); })) {
        throw new Error('Respaldo dañado en "cambio de día".');
      }
      limpio.cambioSemana = { semana: c.semana, libre: c.libre, trabaja: c.trabaja };
    }
    if (d.eleccion !== undefined) {
      var e = d.eleccion || {};
      if (!fechaValida(e.fecha) || !(Number.isInteger(e.dia) && e.dia >= 0 && e.dia <= 6)) throw new Error('Respaldo dañado en "sesión elegida".');
      limpio.eleccion = { fecha: e.fecha, dia: e.dia };
    }
    if (d.ajusteComida !== undefined) limpio.ajusteComida = limpiarAjusteComida(d.ajusteComida, hoy);
    if (d.plan !== undefined) limpio.plan = limpiarPlan(d.plan, hoy);
    if (d.estatura !== undefined) limpio.estatura = exigirNumero(d.estatura, RANGOS.estatura, 'Estatura');
    return limpio;
  }

  var api = {
    DIAS: DIAS, MEDIDAS: MEDIDAS, fechaLocal: fechaLocal, diaDeSemana: diaDeSemana,
    numeroDeDia: numeroDeDia, fechaValida: fechaValida, leerNumero: leerNumero,
    claveEjercicio: claveEjercicio, estadoVacio: estadoVacio, estadoInicial: estadoInicial,
    guardarEjercicio: guardarEjercicio, quitarEjercicio: quitarEjercicio, vaciarRutina: vaciarRutina,
    aplicarSugerencia: aplicarSugerencia,
    registrarEntreno: registrarEntreno, registrarPeso: registrarPeso,
    registrarMedidas: registrarMedidas, borrarRegistro: borrarRegistro,
    resumenSerie: resumenSerie, ritmoSemanal: ritmoSemanal, seriePeso: seriePeso,
    serieMedida: serieMedida, serieEjercicio: serieEjercicio, mejorMarca: mejorMarca,
    cambioEntreMarcas: cambioEntreMarcas,
    ejerciciosConHistorial: ejerciciosConHistorial, ultimoEntreno: ultimoEntreno,
    diasEntrenadosEstaSemana: diasEntrenadosEstaSemana, validarEstado: validarEstado,
    fechasDeGym: fechasDeGym, marcarAsistencia: marcarAsistencia, mesDeGym: mesDeGym,
    guardarVideo: guardarVideo, miVideo: miVideo, agregarDatos: agregarDatos,
    registrarPesos: registrarPesos, mesAnterior: mesAnterior, evaluacionDelMes: evaluacionDelMes,
    asistenciaPorMes: asistenciaPorMes,
    nombreDeRutina: nombreDeRutina, archivarRutina: archivarRutina, nuevaRutina: nuevaRutina,
    usarRutinaGuardada: usarRutinaGuardada, borrarRutinaGuardada: borrarRutinaGuardada,
    renombrarRutina: renombrarRutina, restaurarEjercicio: restaurarEjercicio,
    guardarObjetivo: guardarObjetivo, editarObjetivo: editarObjetivo, borrarObjetivo: borrarObjetivo, agregarPausa: agregarPausa, quitarPausa: quitarPausa, terminarPausa: terminarPausa,
    registrarChequeo: registrarChequeo, quitarChequeo: quitarChequeo,
    quitarDia: quitarDia, restaurarDia: restaurarDia, sumarMes: sumarMes, registrarMensualidad: registrarMensualidad,
    quitarMensualidad: quitarMensualidad, estadoMensualidad: estadoMensualidad,
    agregarCompra: agregarCompra, marcarCompra: marcarCompra, quitarCompra: quitarCompra, marcarMercado: marcarMercado, mercadoNuevo: mercadoNuevo,
    registrarDescanso: registrarDescanso, ponerMusculos: ponerMusculos, lunesDe: lunesDe,
    elegirSesion: elegirSesion, quitarEleccion: quitarEleccion, cambioDeSemana: cambioDeSemana, diaFuente: diaFuente, cambiarDiaLibre: cambiarDiaLibre, quitarCambioDeDia: quitarCambioDeDia,
    registrarCardio: registrarCardio, ponerDescanso: ponerDescanso, ultimasSeries: ultimasSeries,
    completoLaMeta: completoLaMeta, ajustarComida: ajustarComida,
    guardarHorario: guardarHorario, minutosEnGym: minutosEnGym, horasDelMes: horasDelMes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(this);
