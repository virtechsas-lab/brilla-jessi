// app.js — El centro de la app: guarda y carga los datos, cambia de pantalla
// y ofrece lo que comparten las secciones (cada una está en su archivo vista-*.js).
(function (raiz) {
  'use strict';

  var L = raiz.Logica, R = raiz.Rutinas, V = raiz.Videos, Salud = raiz.Salud, S = raiz.Sesion;
  var U = raiz.UI, E = raiz.Entreno, el = U.el;
  var MiRutina = raiz.MiRutina, C = raiz.Calentamiento, Extras = raiz.Extras, Metas = raiz.Metas;

  var CLAVES = {
    datos: 'migym.datos', perfil: 'migym.perfil', rutinaAnterior: 'migym.rutina-anterior',
    antes: 'migym.antes', danado: 'migym.copia-danada', tema: 'migym.tema', semilla: 'migym.semilla',
    diaQuitado: 'migym.dia-quitado', usuaria: 'migym.usuaria', foto: 'migym.foto', hazlaTuya: 'migym.hazla-tuya', nombre: 'migym.nombre', semana: 'migym.orden-semana', respaldo: 'migym.ultimo-respaldo', recordarPeso: 'migym.recordar-peso'
  };
  var PESTANAS = [['rutina', 'Rutina'], ['comida', 'Comida'], ['asistencia', 'Asistencia'], ['progreso', 'Progreso'], ['perfil', 'Perfil']];
  var TEMAS = { oscuro: '#17171A', claro: '#F4F4F6' };
  var NOMBRE_INICIAL = 'Brilla';

  var App = { CLAVES: CLAVES, vistas: {}, estado: null, perfil: null };
  App.ui = {
    pestana: 'rutina', dia: L.diaDeSemana(), pill: L.diaDeSemana(), abierto: null, modo: null, mes: L.fechaLocal().slice(0, 7),
    progreso: 'mes', mesProgreso: L.fechaLocal().slice(0, 7), ejercicio: null, diaPesos: null,
    anotar: false, asistente: null, quitado: null, comida: 'menu', diaComida: L.diaDeSemana(),
    nuevaMeta: { tipo: 'asistencia' }, editando: null,
    abiertos: {}, medidaGrafica: 'cintura', verTodo: {}, verDia: false, preguntaZona: false, zonas: [],
    pesos: { fecha: null, kg: {} }
  };

  // ---------- Guardar y cargar ----------
  App.leer = function (clave) {
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  };

  function escribir(clave, valor) {
    try { localStorage.setItem(clave, valor); }
    catch (e) { throw new Error('No se pudo guardar. Descarga un respaldo y revisa el espacio del navegador.'); }
  }
  App.escribir = escribir;

  var datosDanados = false;
  // El navegador explica un archivo roto en inglés: a ella se le dice en español.
  function motivo(e) { return e instanceof SyntaxError ? 'el texto está incompleto' : e.message; }
  function cargarDatos() {
    var texto = App.leer(CLAVES.datos);
    if (texto === null) return L.estadoInicial();
    try { return L.validarEstado(JSON.parse(texto)); }
    catch (e) {
      // Antes de empezar de cero, se guarda una copia de lo que había.
      datosDanados = true;
      try { localStorage.setItem(CLAVES.danado, texto); } catch (e2) { /* sin espacio */ }
      U.avisar('No pude leer tus datos guardados (' + motivo(e) + '). Guardé una copia: ve a Perfil para descargarla.', true);
      return L.estadoInicial();
    }
  }

  function cargarPerfil() {
    var texto = App.leer(CLAVES.perfil);
    if (texto === null) return null;
    try { return Salud.limpiarPerfil(JSON.parse(texto)); }
    catch (e) {
      U.avisar('No pude leer tu perfil (' + motivo(e) + '). Vuelve a completarlo.', true);
      return null;
    }
  }

  // Aplica un cambio sobre una copia. Solo se acepta si se pudo guardar.
  App.cambiar = function (accion, mensaje) {
    var copia = JSON.parse(JSON.stringify(App.estado));
    var resultado = accion(copia);
    try { L.validarEstado(copia); }
    catch (e) { throw new Error('No guardé ese cambio para proteger tus datos (' + e.message + ')'); }
    escribir(CLAVES.datos, JSON.stringify(copia));
    App.estado = copia;
    App.pintar(true);
    if (mensaje) U.avisar(typeof mensaje === 'function' ? mensaje(resultado) : mensaje);
    return resultado;
  };

  App.guardarPerfil = function (perfil) {
    var limpio = Salud.limpiarPerfil(perfil);
    escribir(CLAVES.perfil, JSON.stringify(limpio));
    App.perfil = limpio;
    return limpio;
  };

  App.borrarPerfil = function () {
    localStorage.removeItem(CLAVES.perfil);
    App.perfil = null;
  };

  App.intentar = function (fn) {
    try { fn(); } catch (e) { U.avisar(e.message, true); }
  };

  // ---------- Textos compartidos ----------
  App.sufijo = function (unidad) { return unidad === 's' ? ' s' : ''; };
  // Una "marca" es la mejor serie de un día.
  App.textoMarca = function (m) {
    return U.num(m.valor) + ' kg' + (m.soloPeso ? '' : ' · ' + m.series + ' × ' + m.reps + App.sufijo(m.unidad));
  };
  App.textoRegistro = function (r) {
    return U.num(r.peso) + ' kg' + (r.soloPeso ? '' : ' · ' + r.series + ' × ' + r.reps + App.sufijo(r.unidad));
  };
  App.textoCambio = function (antes, ahora) {
    var c = L.cambioEntreMarcas(antes, ahora);
    var partes = [];
    if (c.peso) partes.push(U.conSigno(c.peso) + ' kg');
    if (c.reps) partes.push(U.conSigno(c.reps) + (ahora.unidad === 's' ? ' s' : ' reps'));
    if (c.series) partes.push(U.conSigno(c.series) + (Math.abs(c.series) === 1 ? ' serie' : ' series'));
    return partes.length ? partes.join(', ') : 'Igual';
  };
  App.textoEjercicio = function (x) {
    return S.seriesDe(App.estado, x) + ' × ' + x.reps + App.sufijo(x.unidad) + (x.porLado ? ' por lado' : '');
  };
  App.nombreMes = function (mes, conAno) {
    var p = mes.split('-').map(Number);
    var opciones = { month: 'long' };
    if (conAno) opciones.year = 'numeric';
    return new Intl.DateTimeFormat('es-CO', opciones).format(new Date(p[0], p[1] - 1, 1));
  };
  App.diaDelPlan = function (dia) {
    var plan = App.estado.plan;
    return plan ? plan.dias.find(function (d) { return d.dia === dia; }) || null : null;
  };

  // El video que ella pegó manda sobre el sugerido.
  App.video = function (catalogoId, nombre) {
    var propio = L.miVideo(App.estado, nombre);
    return propio ? { url: propio, titulo: 'Mi video' } : V.video(catalogoId, nombre);
  };

  // El video se ve dentro de la app. Si ella pegó el suyo, va primero.
  App.reproductor = function (catalogoId, nombre) {
    var v = App.video(catalogoId, nombre);
    // Si se encontró por el nombre, se dice cuál variante muestra.
    var muestra = !catalogoId && v.id ? R.porId(v.id) : null;
    var caja = raiz.Reproductor.crear(v, nombre);
    return muestra && L.claveEjercicio(muestra.nombre) !== L.claveEjercicio(nombre)
      ? el('div', {}, caja, el('p', { class: 'nota' }, 'El video muestra: ' + muestra.nombre + '.')) : caja;
  };
  App.miniatura = function (catalogoId, nombre) {
    var codigo = raiz.Reproductor.codigoDe(App.video(catalogoId, nombre).url);
    return el('span', { class: 'miniatura' }, codigo ? raiz.Reproductor.portada(codigo, '', true) : U.icono('pesa'));
  };

  // Las explicaciones largas quedan detrás de un botón "Info".
  function menosLetra(vista) {
    vista.querySelectorAll('p.nota').forEach(function (p) {
      if (p.textContent.length < 100 || p.textContent.indexOf('$') !== -1 || p.closest('details.info')) return;
      var caja = el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), p.getAttribute('data-titulo') || 'Más información'));
      p.replaceWith(caja);
      caja.append(p);
    });
  }

  // La primera vez en la versión con videos, trae lo que estaba guardado como archivo.
  function traerDatos() {
    if (location.hash.indexOf('#traer=') !== 0) return;
    var texto = location.hash.slice(7);
    history.replaceState(null, '', location.pathname);
    try {
      if (location.hostname !== '127.0.0.1' || localStorage.getItem('migym.traido')) return;
      var datos = JSON.parse(decodeURIComponent(texto));
      L.validarEstado(JSON.parse(datos[CLAVES.datos])); // si está dañado no se copia nada
      // Si aquí ya se anotó algo, no se pisa: los datos anteriores siguen donde estaban.
      var aqui = JSON.parse(localStorage.getItem(CLAVES.datos) || '{}');
      var yaUsada = ['entrenos', 'asistencias', 'cardios', 'chequeos', 'objetivos'].some(function (c) { return aqui[c] && aqui[c].length; }) ||
        !!aqui.horarios;
      if (yaUsada) {
        localStorage.setItem('migym.traido', '1');
        U.avisar('Aquí ya tienes registros, así que no los reemplacé. Los anteriores siguen guardados aparte.');
        return;
      }
      Object.keys(datos).forEach(function (c) {
        if (c.indexOf('migym.') === 0 && typeof datos[c] === 'string') localStorage.setItem(c, datos[c]);
      });
      localStorage.setItem('migym.traido', '1');
    } catch (e) { U.avisar('No pude traer tus datos anteriores: ' + e.message, true); }
  }

  App.botonVideo = function (catalogoId, nombre) {
    function enlace(v, clase) {
      return el('a', { class: 'boton-video ' + clase, href: v.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': v.titulo + ': ' + nombre },
        U.icono('play'), v.titulo);
    }
    var propio = L.miVideo(App.estado, nombre);
    var sugerido = enlace(V.video(catalogoId, nombre), 'sugerido');
    return propio ? el('div', { class: 'fila' }, enlace({ url: propio, titulo: 'Mi video' }, 'propio'), sugerido) : sugerido;
  };

  // ---------- Cambiar de rutina ----------
  // La rutina anterior queda guardada en "Mis rutinas".
  App.reemplazarRutina = function (sugerencia) {
    App.cambiar(function (s) { L.aplicarSugerencia(s, sugerencia); });
    // Un entrenamiento a medias solo se descarta si no tiene nada marcado.
    var pendiente = E.pendiente();
    if (pendiente && !S.avance(pendiente).hechas) E.olvidar();
    App.ui.dia = L.diaDeSemana();
    App.ui.quitado = null;
  };

  App.tarjetaMiRutina = function () {
    if (!MiRutina) return null; // la versión publicada no incluye la rutina personal
    function esMia(r) { return r.plan && r.plan.propia; }
    if (esMia(App.estado) || (App.estado.historialRutinas || []).some(esMia)) return null;
    return el('section', { class: 'tarjeta destacada' },
      el('h2', {}, 'Mi rutina de siempre'),
      el('p', {}, 'Lunes espalda, martes glúteo, jueves hombro, viernes pierna y sábado pecho. Con tus notas.'),
      U.botonSeguro('Cargar mi rutina', function () {
        App.intentar(function () {
          App.reemplazarRutina(MiRutina.crear(L.fechaLocal()));
          App.ir('rutina');
          U.avisar('Tu rutina quedó cargada.');
        });
      }, 'ancho neutro'));
  };

  // La primera vez, si existe mis-datos.js (copia personal), deja registradas su
  // rutina y sus medidas. Nunca borra nada y solo ocurre una vez.
  function sembrar() {
    if (!raiz.MisDatos || !MiRutina || datosDanados || App.leer(CLAVES.semilla)) return;
    try {
      var copia = JSON.parse(JSON.stringify(App.estado));
      L.agregarDatos(copia, raiz.MisDatos);
      if (!(copia.plan && copia.plan.propia)) L.aplicarSugerencia(copia, MiRutina.crear(L.fechaLocal()));
      escribir(CLAVES.datos, JSON.stringify(copia));
      escribir(CLAVES.semilla, '1');
      App.estado = copia;
    } catch (e) { U.avisar('No pude registrar tus datos anteriores: ' + e.message, true); }
  }

  // Versiones anteriores guardaban una sola "rutina anterior": pasa al historial.
  function pasarRutinaAnterior() {
    var texto = App.leer(CLAVES.rutinaAnterior);
    if (!texto || datosDanados) return;
    try {
      var previa = JSON.parse(texto);
      if (previa.rutina && previa.rutina.length && !previa.rutinaEsEjemplo) {
        var copia = JSON.parse(JSON.stringify(App.estado));
        var vieja = { rutina: previa.rutina, rutinaEsEjemplo: false, historialRutinas: copia.historialRutinas };
        if (previa.plan) vieja.plan = previa.plan;
        L.archivarRutina(vieja);
        copia.historialRutinas = vieja.historialRutinas;
        escribir(CLAVES.datos, JSON.stringify(L.validarEstado(copia)));
        App.estado = L.validarEstado(copia);
      }
      localStorage.removeItem(CLAVES.rutinaAnterior);
    } catch (e) { /* se conserva la copia tal como está */ }
  }

  // Aplica las mejoras de texto de su rutina a lo que ya estaba guardado.
  function actualizarMiRutina() {
    if (datosDanados || !MiRutina) return;
    try {
      var copia = JSON.parse(JSON.stringify(App.estado));
      var cambio = MiRutina.actualizar(copia);
      // Una sola vez: la semana que pidió. Si luego recupera la anterior, se respeta.
      var ordenar = !App.leer(CLAVES.semana);
      var ordenada = ordenar && MiRutina.reordenar(copia, L.fechaLocal());
      if (cambio || ordenada) {
        L.validarEstado(copia);
        escribir(CLAVES.datos, JSON.stringify(copia));
        App.estado = copia;
      }
      if (ordenar) escribir(CLAVES.semana, '1');
      if (ordenada) U.avisar('Puse tu semana nueva: lunes espalda, viernes pierna. La anterior quedó en Mis rutinas.');
    } catch (e) { U.avisar(e.message, true); }
  }

  // ---------- Tu nombre y tu foto (solo viven en este dispositivo) ----------
  App.usuaria = function () {
    var nombre = '';
    try { nombre = String((JSON.parse(App.leer(CLAVES.usuaria)) || {}).nombre || ''); } catch (e) { nombre = ''; }
    var foto = App.leer(CLAVES.foto);
    return { nombre: nombre, foto: foto && foto.indexOf('data:image/jpeg;base64,') === 0 ? foto : null };
  };
  App.ponerNombreUsuaria = function (texto) {
    var limpio = String(texto || '').trim().replace(/\s+/g, ' ');
    if (!limpio) { try { localStorage.removeItem(CLAVES.usuaria); } catch (e) { /* nada */ } pintarAvatar(); return ''; }
    if (limpio.length > 20) throw new Error('El nombre puede tener hasta 20 letras.');
    if (!/^[\p{L}][\p{L} '’-]*$/u.test(limpio)) throw new Error('Escribe tu nombre solo con letras.');
    escribir(CLAVES.usuaria, JSON.stringify({ nombre: limpio }));
    pintarAvatar();
    return limpio;
  };
  // La foto se recorta cuadrada y se achica: pesa poco y no sale del dispositivo.
  App.ponerFoto = function (archivo) {
    if (!archivo || String(archivo.type).indexOf('image/') !== 0) return Promise.reject(new Error('Escoge una imagen (foto).'));
    if (archivo.size > 20 * 1024 * 1024) return Promise.reject(new Error('Esa foto es muy pesada. Prueba con otra.'));
    return createImageBitmap(archivo).then(function (imagen) {
      var lado = Math.min(imagen.width, imagen.height);
      var lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = 256;
      lienzo.getContext('2d').drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, 256, 256);
      escribir(CLAVES.foto, lienzo.toDataURL('image/jpeg', 0.85));
      pintarAvatar();
    }, function () { throw new Error('No pude abrir esa foto. Prueba con otra.'); });
  };
  App.quitarFoto = function () {
    try { localStorage.removeItem(CLAVES.foto); } catch (e) { /* nada */ }
    pintarAvatar();
  };
  // El círculo con tu foto, o con la inicial de tu nombre.
  App.avatar = function (tam) {
    var u = App.usuaria();
    var c = el('span', { class: 'avatar ' + (tam || 'm'), 'aria-hidden': 'true' });
    if (u.foto) c.append(el('img', { src: u.foto, alt: '' }));
    else if (u.nombre) c.append(u.nombre.charAt(0).toUpperCase());
    else c.append(U.icono('perfil'));
    return c;
  };
  function pintarAvatar() {
    var b = document.getElementById('perfil-rapido');
    if (!b) return;
    b.replaceChildren(App.avatar('p'));
    b.setAttribute('aria-label', 'Mi perfil' + (App.usuaria().nombre ? ': ' + App.usuaria().nombre : ''));
  }
  App.pintarAvatar = pintarAvatar;

  // ---------- Nombre y modo claro u oscuro ----------
  App.nombre = function () {
    var guardado = App.leer(CLAVES.nombre);
    return guardado && ['Mi Gym', 'Jessi Glow'].indexOf(guardado) === -1 ? guardado : NOMBRE_INICIAL; // nombres anteriores
  };
  function pintarNombre() {
    var nombre = App.nombre();
    document.getElementById('nombre-app').textContent = nombre;
    document.title = nombre;
  }
  App.ponerNombre = function (nombre) {
    var limpio = String(nombre || '').trim().replace(/\s+/g, ' ');
    if (!limpio || limpio.length > 20) throw new Error('El nombre debe tener entre 1 y 20 letras.');
    escribir(CLAVES.nombre, limpio);
    pintarNombre();
  };

  // Si no se ha elegido, sigue el modo del equipo.
  App.tema = function () {
    var guardado = App.leer(CLAVES.tema);
    if (guardado === 'claro' || guardado === 'marfil') return 'claro';
    if (guardado) return 'oscuro';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro';
  };
  function aplicarTema(tema) {
    document.documentElement.setAttribute('data-tema', tema);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', TEMAS[tema]);
    var boton = document.getElementById('modo');
    var texto = tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    boton.replaceChildren(U.icono(tema === 'oscuro' ? 'sol' : 'luna'));
    boton.setAttribute('aria-label', texto);
    boton.setAttribute('title', texto);
  }
  App.cambiarModo = function () {
    var nuevo = App.tema() === 'oscuro' ? 'claro' : 'oscuro';
    App.intentar(function () { escribir(CLAVES.tema, nuevo); aplicarTema(nuevo); });
  };

  // ---------- Salud ----------
  App.alerta = function () { return Salud.alerta(App.perfil); };
  // ¿Está frenado el entrenamiento por lo que se marcó en salud?
  App.frenado = function () {
    var a = App.alerta();
    return a && (a.total || App.estado.rutina.some(function (x) { return x.origen === 'sugerida'; })) ? a : null;
  };

  App.tarjetaAlerta = function () {
    var a = App.alerta();
    if (!a) return null;
    return el('section', { class: 'tarjeta alerta', role: 'alert' },
      el('h2', {}, App.frenado() ? 'No uses la rutina hasta consultar' : 'Consulta antes de entrenar'),
      el('p', {}, a.mensaje),
      U.boton('Actualizar mi salud', function () { App.abrirAsistente(1, 'salud'); }));
  };

  App.tarjetaRevision = function () {
    var tipo = Salud.revision(App.perfil, App.estado);
    if (!tipo) return null;
    if (tipo === 'completo') {
      return U.tarjeta('Revisión anual de salud', el('p', {}, 'Pasó un año. Revisa que tus respuestas sigan siendo correctas.'),
        U.boton('Revisar', function () { App.abrirAsistente(1); }, 'principal'));
    }
    return U.tarjeta('¿Cambió algo?',
      el('p', {}, 'Desde el ' + U.fecha(App.perfil.confirmado, true) + ': síntomas, dolor, lesión, cirugía, diagnóstico, medicamentos, embarazo, lactancia o tu relación con la comida.'),
      el('div', { class: 'fila' },
        U.boton('Sigue igual', function () {
          App.intentar(function () {
            App.guardarPerfil(Object.assign({}, App.perfil, { confirmado: L.fechaLocal() }));
            App.pintar(); U.avisar('Gracias. Confirmado.');
          });
        }, 'principal'),
        U.boton('Revisar', function () { App.abrirAsistente(1); })));
  };

  // "Tengo dolor": primero se pide parar; después se puede actualizar la salud.
  App.reportarDolor = function (antes) {
    var hoja;
    hoja = U.hoja('Primero, detente', [
      el('p', {}, 'Deja de hacer el ejercicio.'),
      el('p', { class: 'revisar' }, 'Si sientes dolor o presión en el pecho, te falta el aire, te desmayas, o pierdes fuerza o sensibilidad, llama al 123 o ve a urgencias.'),
      el('p', {}, 'Si el dolor es fuerte, nuevo o no se quita, consulta antes de volver a entrenar.'),
      U.boton('Anotar que hoy tengo dolor', function () {
        hoja.cerrar();
        if (antes) antes();
        App.ui.verDia = false;
        App.intentar(function () {
          App.cambiar(function (s) { L.registrarChequeo(s, { fecha: L.fechaLocal(), respuesta: 'dolor' }); });
        });
      }, 'principal ancho'),
      U.boton('Es algo que me dura: actualizar mi salud', function () {
        hoja.cerrar();
        if (antes) antes();
        App.abrirAsistente(1, 'salud');
      }, 'ancho'),
      U.boton('Cerrar', function () { hoja.cerrar(); }, 'ancho')
    ]);
  };

  // ---------- Copia de seguridad ----------
  App.tarjetaRespaldo = function () {
    var e = App.estado;
    if (!e.entrenos.length && !e.medidas.length && !(e.asistencias || []).length) return null;
    var ultima = App.leer(CLAVES.respaldo);
    var hace = ultima && L.fechaValida(ultima) ? L.numeroDeDia(L.fechaLocal()) - L.numeroDeDia(ultima) : null;
    if (hace !== null && hace <= 14) return null;
    return el('div', { class: 'tarjeta recordatorio' },
      el('span', {}, hace === null ? 'Aún no has hecho una copia de tus datos.' : 'Tu última copia fue hace ' + hace + ' días.'),
      U.boton('Hacer copia', function () { App.ir('perfil'); document.getElementById('copias').scrollIntoView(); }, 'pequeno'));
  };

  // Sin perfil puede ser que los datos se hayan quedado en la versión anterior.
  App.avisoRecuperar = function () {
    if (App.perfil) return null;
    return el('div', { class: 'recuperar' },
      el('p', {}, '¿Ya usabas la app? Trae tus datos desde una copia.'),
      U.boton('Traer mis datos', function () { App.ir('perfil'); document.getElementById('copias').scrollIntoView(); }, 'ancho'));
  };

  // ---------- Entrenamiento ----------
  // "Última vez (3 nov): 40 kg × 13 · 50 kg × 12"
  App.textoUltimaVez = function (nombre) {
    var series = L.ultimasSeries(App.estado, nombre);
    if (!series.length) return null;
    var s = series[0];
    var cabeza = 'Última vez (' + U.fecha(s.fecha) + '): ';
    if (s.reps === null) return cabeza + U.num(s.peso) + ' kg';
    return cabeza + series.map(function (x) {
      return U.num(x.peso) + ' kg × ' + (x.reps === null ? '—' : x.reps + App.sufijo(x.unidad));
    }).join(' · ');
  };

  App.consejoDeSubida = function (x, series) {
    return L.completoLaMeta(App.estado, x, series)
      ? 'La última vez completaste la meta. Si tu técnica fue buena y sin dolor, prueba subir el menor salto de peso.' : null;
  };

  // Por cuáles se puede cambiar. En su rutina propia hay una lista fija, sin peso muerto.
  App.alternativas = function (e) {
    var fijos = Extras.sustitutos(e.catalogoId);
    var propia = App.estado.plan && App.estado.plan.propia;
    if (propia && fijos) {
      return fijos.map(R.porId).filter(function (x) { return x && !R.chocaCon(x.id, App.perfil); });
    }
    return R.alternativas(e.catalogoId, App.perfil, App.perfil ? Salud.edad(App.perfil.nacimiento) : null)
      .filter(function (x) { return !(propia && x.id === 'CD3'); });
  };

  // Se usa el nombre que ella le puso, para no partir el historial.
  App.nombreEjercicio = function (id) {
    var mio = App.estado.rutina.find(function (x) { return x.catalogoId === id; });
    return mio ? mio.nombre : R.porId(id).nombre;
  };

  function abrirSesion(sesion) {
    var abierta;
    function enRutina(e) { return App.estado.rutina.find(function (x) { return x.id === e.ejercicioId; }); }
    // "Atrás" cierra el entrenamiento (queda guardado para seguir) en vez de salir de la app.
    // Si quedó libre la entrada de un entrenamiento anterior, se reutiliza.
    var entradaAtras = { p: App.ui.pestana, entreno: true };
    if (history.state && history.state.libre) history.replaceState(entradaAtras, '');
    else history.pushState(entradaAtras, '');
    abierta = E.abrir(sesion, {
      video: function (e) { return App.video(e.catalogoId, e.nombre); },
      tecnica: function (e) { var c = e.catalogoId && R.porId(e.catalogoId); return c ? c.tecnica + '.' : ''; },
      ultima: function (e) { return App.textoUltimaVez(e.nombre) || 'Primera vez con este ejercicio.'; },
      consejo: function (e) {
        if (sesion.suave) return null; // en un día suave no se propone subir
        return App.consejoDeSubida({ nombre: e.nombre, reps: e.objetivo, unidad: e.unidad }, e.series.length);
      },
      aviso: function (e) {
        return R.chocaCon(e.catalogoId, App.perfil)
          ? 'Marcaste una limitación que puede afectar este ejercicio. Cámbialo o revísalo con tu profesional.' : null;
      },
      antes: function (e) {
        var primero = sesion.ejercicios.find(function (x) { return x.unidad !== 's'; });
        var a = C.aproximacion(App.estado, sesion.dia, sesion.suave && primero ? Number(primero.series[0].peso) || null : null);
        return a && a.ejercicio === e.nombre ? 'Antes, series livianas: ' + App.textoAproximacion(a).join('; ') + '.' : null;
      },
      alternativas: App.alternativas,
      nombre: App.nombreEjercicio,
      reemplazo: function (e, id) {
        var c = R.porId(id);
        var provisional = { rutina: [{
          id: '', dia: sesion.dia, nombre: App.nombreEjercicio(id), series: e.series.length,
          reps: c.unidad === e.unidad ? e.objetivo : c.unidad === 's' ? '15-30' : '10-15',
          pesoObjetivo: null, unidad: c.unidad, porLado: c.porLado, catalogoId: c.id, descanso: e.descanso + ' s'
        }], entrenos: App.estado.entrenos };
        return S.crear(provisional, sesion.dia).ejercicios[0];
      },
      guardarDescanso: function (e, segundos) {
        if (enRutina(e)) App.intentar(function () { App.cambiar(function (s) { L.ponerDescanso(s, e.ejercicioId, segundos); }); });
      },
      guardar: function (s) {
        var antes = Metas.puntos(App.estado).total;
        var resumen;
        App.cambiar(function (copia) { resumen = S.terminar(copia, s); });
        resumen.puntos = Math.max(0, Metas.puntos(App.estado).total - antes);
        return resumen;
      },
      alDolor: App.reportarDolor,
      alEstirar: function () {
        App.ui.pestana = 'rutina';
        App.irAEstirar();
      },
      alCerrar: function () {
        if (App.sesionAbierta === abierta) {
          App.sesionAbierta = null;
          history.replaceState({ p: App.ui.pestana, libre: true }, '');
        }
        App.pintar();
      }
    });
    App.sesionAbierta = abierta;
  }
  App.abrirSesion = abrirSesion;

  // Entrenar un día escogido a mano. Respeta los mismos frenos que "Hoy te toca".
  App.entrenar = function (dia) {
    App.resolverPendiente();
    var d = App.decision();
    if (d.tipo === 'no') { U.avisar(d.texto, true); return; }
    var pendiente = E.pendiente();
    if (!pendiente) { App.intentar(function () { abrirSesion(S.crear(App.estado, dia)); }); return; }
    abrirSesion(pendiente);
    if (pendiente.dia !== dia) U.avisar('Primero termina o descarta el entrenamiento que dejaste a medias.');
  };

  // ---------- Navegación ----------
  var diaPintado = L.fechaLocal();
  function ponerFecha() {
    document.getElementById('fecha-hoy').textContent = 'Cree en ti';
  }
  // Si cambió la fecha con la app abierta, se guarda lo de ayer y se empieza el día nuevo.
  function revisarDia() {
    if (L.fechaLocal() === diaPintado || App.sesionAbierta) return false;
    var ayer = diaPintado, p = ayer.split('-').map(Number);
    diaPintado = L.fechaLocal();
    // Si estaba viendo el mes o el menú de "hoy", pasa al nuevo; si escogió otro, se respeta.
    ['mes', 'mesProgreso'].forEach(function (k) { if (App.ui[k] === ayer.slice(0, 7)) App.ui[k] = diaPintado.slice(0, 7); });
    if (App.ui.diaComida === L.diaDeSemana(new Date(p[0], p[1] - 1, p[2]))) App.ui.diaComida = L.diaDeSemana();
    App.ui.verDia = false;
    App.ui.preguntaZona = false;
    ponerFecha();
    App.resolverPendiente();
    return true;
  }

  // En computador las tarjetas van en dos columnas, en su orden: primero se llena la
  // izquierda y se corta donde ambas quedan más parejas. Solo se mueven, no se rehacen.
  var ancha = window.matchMedia ? window.matchMedia('(min-width: 960px)') : null;
  App.esAncha = function () { return !!(ancha && ancha.matches); };
  var CON_COLUMNAS = ['comida', 'asistencia', 'progreso', 'perfil', 'rutinas'];
  function repartir(vista) {
    var vieja = Array.from(vista.children).find(function (n) { return n.classList.contains('columnas'); });
    if (vieja) {
      Array.from(vieja.children).forEach(function (c) { while (c.firstChild) vista.insertBefore(c.firstChild, vieja); });
      vieja.remove();
    }
    if (!ancha || !ancha.matches || CON_COLUMNAS.indexOf(vista.dataset.vista) === -1) return;
    var bloques = Array.from(vista.children).filter(function (n) { return !n.matches('.segmentos, .dias, button.discreto, p.nota'); });
    if (bloques.length < 2) return;
    var altos = bloques.map(function (n) { return n.offsetHeight + 14; });
    var total = altos.reduce(function (s, x) { return s + x; }, 0);
    var corte = 1, mejor = Infinity, suma = 0;
    for (var k = 1; k < bloques.length; k++) {
      suma += altos[k - 1];
      if (bloques[k - 1].matches('h2, h3, h4')) continue; // un título no se separa de lo suyo
      if (bloques[k - 1].matches('.plato') && bloques[k].matches('.plato')) continue; // las comidas del día van juntas
      var mayor = Math.max(suma, total - suma);
      if (mayor < mejor) { mejor = mayor; corte = k; }
    }
    var columnas = [el('div', { class: 'columna' }), el('div', { class: 'columna' })];
    vista.append(el('div', { class: 'columnas' }, columnas));
    bloques.forEach(function (n, i) { columnas[i < corte ? 0 : 1].append(n); });
  }

  App.pintar = function (conservar) {
    revisarDia();
    var posicion = window.scrollY;
    var nav = document.getElementById('pestanas');
    var vista = document.getElementById('vista');
    var enAsistente = !!App.ui.asistente;
    nav.hidden = enAsistente;
    var activa = App.ui.pestana === 'rutinas' ? 'rutina' : App.ui.pestana;
    nav.replaceChildren.apply(nav, PESTANAS.map(function (p) {
      return U.boton([U.icono(p[0]), el('span', {}, p[1])], function () { App.ir(p[0]); }, '',
        { 'aria-current': activa === p[0] ? 'page' : null });
    }));
    var cual = enAsistente ? 'asistente' : App.ui.pestana;
    vista.dataset.vista = cual;
    var hijos = App.vistas[cual]();
    vista.replaceChildren.apply(vista, hijos.flat(Infinity).filter(Boolean));
    menosLetra(vista);
    repartir(vista);
    U.dibujarGraficas();
    if (conservar) window.scrollTo(0, posicion);
  };

  App.ir = function (pestana, sinHistorial) {
    if (!sinHistorial && pestana !== App.ui.pestana) history.pushState({ p: pestana }, '');
    if (pestana === 'rutina') { App.ui.verDia = false; App.ui.preguntaZona = false; App.resolverPendiente(); }
    // La animación de entrada solo al cambiar de sección, no en cada toque.
    var vista = document.getElementById('vista');
    vista.classList.add('entra');
    setTimeout(function () { vista.classList.remove('entra'); }, 500);
    App.ui.pestana = pestana;
    App.ui.asistente = null;
    App.ui.abierto = null;
    App.ui.quitado = null;
    App.ui.editando = null;
    App.ui.preguntaZona = false;
    App.ui.zonas = [];
    U.quitarAviso();
    App.pintar();
    window.scrollTo(0, 0);
  };

  function escribiendo() { return /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName); }
  App.iniciar = function () {
    traerDatos();
    aplicarTema(App.tema());
    pintarNombre();
    pintarAvatar();
    document.querySelector('#abrir-chat > span').replaceChildren(U.icono('chat'));
    document.getElementById('perfil-rapido').addEventListener('click', function () { App.ir('perfil'); });
    document.getElementById('modo').addEventListener('click', App.cambiarModo);
    var botonChat = document.getElementById('abrir-chat');
    botonChat.hidden = !App.chatDisponible();
    botonChat.addEventListener('click', function () { App.abrirChat(); });
    ponerFecha();
    App.estado = cargarDatos();
    App.perfil = cargarPerfil();
    pasarRutinaAnterior();
    sembrar();
    actualizarMiRutina();
    App.resolverPendiente();
    window.addEventListener('resize', U.dibujarGraficas);
    // El botón "atrás" vuelve a la pantalla anterior de la app.
    var abrirAsistente = App.abrirAsistente;
    App.abrirAsistente = function (paso, destino) {
      history.pushState({ p: App.ui.pestana }, '');
      abrirAsistente(paso, destino);
    };
    history.replaceState({ p: 'rutina' }, '');
    function alVolver() { if (document.visibilityState === 'visible' && revisarDia()) App.pintar(); }
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    if (ancha && ancha.addEventListener) {
      ancha.addEventListener('change', function () {
        // Rutina cambia de orden entre celular y computador; no se redibuja si ella está escribiendo.
        if (App.ui.pestana === 'rutina' && !App.ui.asistente && !escribiendo()) { App.pintar(true); return; }
        repartir(document.getElementById('vista')); U.dibujarGraficas();
      });
    }
    window.addEventListener('popstate', function (ev) {
      // Primero se cierra la ventana abierta; la pantalla se queda donde estaba.
      var ventanas = document.querySelectorAll('dialog.hoja');
      if (ventanas.length) {
        ventanas.forEach(function (d) { d.close(); });
        history.pushState({ p: App.ui.pestana, entreno: !!App.sesionAbierta }, '');
        return;
      }
      var a = App.ui.asistente;
      if (a && !a.resultado && a.paso > a.inicio) {
        a.paso -= 1;
        history.pushState({ p: App.ui.pestana }, '');
        App.pintar();
        window.scrollTo(0, 0);
        return;
      }
      if (App.sesionAbierta) {
        var abierta = App.sesionAbierta;
        App.sesionAbierta = null;
        abierta.porAtras();
        return;
      }
      App.ir((ev.state && ev.state.p) || 'rutina', true);
    });
    // Si la app está abierta en dos pestañas, ambas se mantienen al día.
    window.addEventListener('storage', function (ev) {
      if (ev.key !== CLAVES.datos && ev.key !== CLAVES.perfil && ev.key !== null) return;
      App.estado = cargarDatos();
      App.perfil = cargarPerfil();
      // No se redibuja mientras se llena el perfil o algún campo, para no borrar lo escrito.
      if (!App.ui.asistente && !escribiendo()) App.pintar(true);
    });
    App.pintar();
  };

  raiz.App = App;
})(this);
