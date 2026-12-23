// vista-metas.js — Logros de constancia, objetivos, resumen en palabras y
// flechas de las medidas.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, Metas = raiz.Metas, U = raiz.UI, el = U.el;

  // ---------- Logros ----------
  function medallas(lista) {
    return el('ul', { class: 'medallas' }, lista.map(function (n) {
      return el('li', { class: n.logrado ? 'ganada' : '', title: n.mensaje },
        el('span', { class: 'sello' }, U.icono(n.logrado ? 'trofeo' : 'candado')),
        el('b', {}, n.nombre), el('small', {}, n.detalle));
    }));
  }

  App.tarjetaLogros = function () {
    var estado = App.estado, mes = App.ui.mes, hoy = L.fechaLocal();
    var c = Metas.constancia(estado, mes);
    var niveles = Metas.nivelesDelMes(c);
    var gran = niveles.length ? niveles[niveles.length - 1] : null;
    var ganados = niveles.filter(function (n) { return n.logrado; });
    var ultimo = ganados[ganados.length - 1];
    var racha = Metas.rachaSemanas(estado);
    return el('section', { class: 'tarjeta destacada logros' },
      el('small', { class: 'sobre' }, 'Mi reto de ' + App.nombreMes(mes)),
      el('h2', {}, ultimo ? ultimo.nombre : 'Por empezar'),
      gran ? [
        el('div', { class: 'reto' },
          U.anillo(c.V / gran.meta, String(c.V), 'de ' + gran.meta + ' días'),
          el('p', { class: 'veredicto' }, Metas.mensajeDelMes(estado, mes))),
        medallas(niveles.map(function (n) { return Object.assign({ detalle: n.meta + (n.meta === 1 ? ' día' : ' días') }, n); }))
      ] : el('p', {}, 'Tu rutina no tiene días planeados este mes.'),
      el('p', { class: 'nota' }, 'Si estás enferma o con dolor, descansar es lo correcto.'),
      el('h4', { class: 'musculo' }, 'Racha: ' + racha + (racha === 1 ? ' semana cumplida' : ' semanas cumplidas')),
      medallas(Metas.LOGROS_RACHA.map(function (n) { return Object.assign({ logrado: racha >= n.meta, detalle: n.meta + ' semanas' }, n); })),
      Metas.volvio(estado, hoy) ? el('p', { class: 'racha' }, U.icono('fuego'), 'Volviste. Volver también es avanzar.') : null);
  };

  App.tarjetaCuantosDias = function () {
    var porSemana = new Set(App.estado.rutina.map(function (x) { return x.dia; })).size;
    return el('details', { class: 'tarjeta' }, el('summary', {}, '¿Cuántos días necesito para ver resultados?'),
      el('ul', {},
        el('li', {}, el('b', {}, 'Mínimo: '), '2 días de pesas por semana permiten progresar, sobre todo al empezar.'),
        el('li', {}, el('b', {}, 'Para tu rutina' + (porSemana ? ' de ' + porSemana + ' días' : '') + ': '), 'apunta a 4 o 5 por semana. Buen mes: 70 % de lo planeado; gran mes: 85 %.'),
        el('li', {}, el('b', {}, 'Fuerza: '), 'puede notarse en 2 a 8 semanas; con experiencia suele ir más lento.'),
        el('li', {}, el('b', {}, 'Medidas: '), 'pueden necesitar 8 a 12 semanas o más.')),
      el('p', { class: 'nota' }, 'Son plazos orientativos. El avance varía y depende también de la comida, el sueño y la constancia.'));
  };

  App.tarjetaPausas = function () {
    var pausas = App.estado.pausas || [];
    var hoy = L.fechaLocal();
    var caja = el('details', { class: 'tarjeta', id: 'pausas', open: !!App.ui.abiertos.pausa }, el('summary', {}, 'Pausa por salud o descanso'),
      el('p', { class: 'nota' }, 'Esos días no cuentan en tu contra.'),
      pausas.map(function (p, i) {
        return el('div', { class: 'fila' }, el('span', {}, U.fecha(p.desde, true) + ' a ' + U.fecha(p.hasta, true)),
          U.botonSeguro('Quitar', function () {
            App.intentar(function () { App.cambiar(function (s) { L.quitarPausa(s, i); }, 'Pausa quitada.'); });
          }, 'pequeno'));
      }),
      U.formulario([
        U.campo('Desde', 'desde', { type: 'date', value: hoy }),
        U.campo('Hasta', 'hasta', { type: 'date', value: hoy })
      ], 'Guardar pausa', function (d) {
        App.cambiar(function (s) { L.agregarPausa(s, d); }, 'Pausa guardada.');
      }));
    caja.addEventListener('toggle', function () { App.ui.abiertos.pausa = caja.open; });
    return caja;
  };

  // ---------- Puntos y alerta por ausencia ----------
  // sinMarcar: cuando ya hay una propuesta para hoy, no se ofrece "Hoy sí fui".
  App.tarjetaAusencia = function (sinMarcar) {
    var a = Metas.ausencia(App.estado);
    if (!a) return null;
    return el('section', { class: 'tarjeta ausencia ' + a.nivel, role: 'alert' },
      el('div', { class: 'ausencia-cabeza' }, el('span', { class: 'sello' }, U.icono('fuego')),
        el('div', {}, el('h2', {}, a.titulo), el('p', {}, a.texto))),
      el('p', { class: 'nota' }, 'Si estás enferma o con dolor, descansar es lo correcto: usa la pausa.'),
      el('div', { class: 'fila' },
        sinMarcar ? null : U.boton('Hoy sí fui', function () {
          App.intentar(function () {
            App.marcarConPuntos(L.fechaLocal());
          });
        }, 'principal'),
        U.boton('Estoy en pausa', function () { App.ui.abiertos.pausa = true; App.ir('asistencia'); document.getElementById('pausas').scrollIntoView(); })));
  };

  // Marca o quita un día y cuenta cuántos puntos se ganaron.
  App.marcarConPuntos = function (fecha) {
    var antes = Metas.puntos(App.estado).total;
    var resultado = App.cambiar(function (s) { return L.marcarAsistencia(s, fecha); });
    var ganados = Metas.puntos(App.estado).total - antes;
    U.avisar(resultado !== 'marcado' ? 'Quité la marca.' : ganados > 0 ? '¡Asistencia marcada! +' + ganados + ' puntos' : '¡Asistencia marcada!');
  };

  App.tarjetaPuntos = function () {
    var p = Metas.puntos(App.estado);
    var semana = raiz.Sesion.semana(App.estado);
    return el('section', { class: 'tarjeta puntos' },
      el('small', { class: 'sobre' }, 'Mi brillo · nivel ' + p.nivel),
      el('div', { class: 'puntos-total' }, el('strong', {}, U.num(p.total)), el('span', {}, 'puntos'),
        p.semana ? el('b', {}, '+' + p.semana + ' esta semana') : null),
      el('progress', { class: 'verde', max: 100, value: Math.round(p.fraccion * 100), 'aria-label': 'Avance al siguiente nivel' }),
      el('p', { class: 'suave' }, p.siguiente ? 'Te faltan ' + U.num(p.siguiente.faltan) + ' puntos para ' + p.siguiente.nombre + '.' : 'Llegaste al nivel más alto.'),
      el('div', { class: 'semana-puntos', role: 'img', 'aria-label': 'Tu semana: ' + semana.filter(function (d) { return d.hecho; }).length + ' días hechos' },
        semana.map(function (d) {
          return el('span', { class: d.hecho ? 'ganado' : d.planeado ? 'por-ganar' : 'libre' },
            el('i', {}, d.hecho ? '+' + Metas.VALOR.dia : d.planeado ? '·' : '–'), el('small', {}, L.DIAS[d.dia].slice(0, 2)));
        })),
      el('p', { class: 'nota', 'data-titulo': 'Cómo se ganan los puntos' }, 'Cada día de tu rutina suma ' + Metas.VALOR.dia + ', cumplir la semana ' + Metas.VALOR.semana +
        ' y lograr un objetivo ' + Metas.VALOR.objetivo + '. Nunca se restan, y los días extra no suman: descansar también cuenta.'));
  };

  // ---------- Resumen ----------
  App.tarjetaResumen = function (mes) {
    var frases = Metas.resumen(App.estado, App.perfil, mes);
    return el('section', { class: 'tarjeta destacada resumen' },
      el('small', { class: 'sobre' }, 'En pocas palabras'),
      el('p', { class: 'titular' }, frases[0]),
      frases.slice(1).map(function (f) { return el('p', {}, f); }));
  };

  // ---------- Medidas con flechas ----------
  var FLECHAS = { sube: ['▲', 'Subió'], baja: ['▼', 'Bajó'], igual: ['=', 'Igual'] };

  App.flecha = function (clave, antes, ahora) {
    var c = Metas.cambioDeMedida(clave, antes, ahora);
    return el('span', { class: 'flecha-medida ' + c.estado },
      el('i', { 'aria-hidden': 'true' }, FLECHAS[c.estado][0]),
      FLECHAS[c.estado][1] + (c.delta ? ' ' + U.conSigno(c.delta) + ' cm' : ''));
  };

  App.tarjetasDeMedidas = function () {
    var porConfirmar = false;
    var cajas = L.MEDIDAS.map(function (m) {
      var serie = L.serieMedida(App.estado, m.clave);
      if (!serie.length) return null;
      var ultima = serie[serie.length - 1], anterior = serie[serie.length - 2], primera = serie[0];
      var cambio = anterior ? Metas.cambioDeMedida(m.clave, anterior.valor, ultima.valor) : null;
      if (cambio && cambio.confirmar) porConfirmar = true;
      return el('div', { class: 'medida ' + (cambio ? cambio.estado : 'igual') },
        el('span', {}, m.nombre),
        el('strong', {}, U.num(ultima.valor), el('small', {}, ' cm')),
        anterior ? App.flecha(m.clave, anterior.valor, ultima.valor) : el('span', { class: 'flecha-medida igual' }, 'Primer registro'),
        serie.length > 2 ? el('div', { class: 'desde-inicio' }, el('small', {}, 'Desde el inicio'), App.flecha(m.clave, primera.valor, ultima.valor)) : null,
        cambio && cambio.confirmar ? el('small', { class: 'confirmar' }, 'Cambio grande: confírmalo') : null);
    });
    return el('section', { class: 'tarjeta' }, el('h2', {}, 'Cómo voy'),
      el('div', { class: 'medidas' }, cajas),
      el('p', { class: 'nota', 'data-titulo': 'Cómo leer los cambios' }, 'Compara con tu toma anterior. "Igual" incluye cambios pequeños que pueden ser error de la cinta (1 a 2 cm según la zona).' +
        (porConfirmar ? ' Si un cambio es grande, repite la medida en el mismo punto.' : '')));
  };

  // ---------- Objetivos ----------
  function textoMeta(o) {
    var u = Metas.unidadDe(o);
    return o.tipo === 'asistencia' ? o.meta + ' días en ' + App.nombreMes(o.clave)
      : 'de ' + U.num(o.inicio) + ' a ' + U.num(o.meta) + ' ' + u;
  }

  // Barra verde: tono suave = lo que ya tenías al empezar; verde fuerte = lo ganado.
  App.barraObjetivo = function (o, a) {
    var base = o.tipo === 'asistencia' ? 0 : Math.max(0, Math.min(100, o.inicio / o.meta * 100));
    var hasta = Math.max(0, Math.min(100, a.actual / o.meta * 100));
    var ganado = Math.max(0, hasta - base);
    var unidad = Metas.unidadDe(o);
    function tramo(clase, porcentaje) {
      var t = el('span', { class: clase });
      t.style.width = porcentaje + '%';
      return t;
    }
    var faltan = Math.max(0, Math.round((o.meta - a.actual) * 100) / 100);
    return el('div', { class: 'meta-visual' },
      el('div', { class: 'pista-meta', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': o.meta, 'aria-valuenow': a.actual,
        'aria-label': o.nombre + ': ' + a.actual + ' de ' + o.meta + ' ' + unidad },
        tramo('base', Math.min(base, hasta)), tramo('ganado', ganado)),
      el('div', { class: 'meta-cifras' },
        el('b', {}, U.num(a.actual) + ' de ' + U.num(o.meta) + ' ' + unidad),
        el('span', {}, a.logrado ? '¡Meta lograda!' : 'Faltan ' + U.num(faltan) + ' ' + unidad)),
      o.tipo === 'asistencia' ? null : el('p', { class: 'leyenda' },
        el('i', { class: 'base' }), 'Al empezar: ' + U.num(o.inicio) + ' ' + unidad,
        el('i', { class: 'ganado' }), 'Ganado: ' + U.conSigno(Math.round((a.actual - o.inicio) * 100) / 100) + ' ' + unidad + ' (' + a.porcentaje + ' %)'));
  };

  function formularioEdicion(o) {
    var salida = el('div', { 'aria-live': 'polite' });
    var etiqueta = o.tipo === 'asistencia' ? 'Días este mes' : o.tipo === 'medida' ? 'Meta en cm'
      : o.modo === 'reps' ? 'Meta en repeticiones' : 'Meta en kg';
    var campos = [U.campoNumero(etiqueta, 'meta', o.meta)];
    if (o.tipo !== 'asistencia') {
      campos.push(U.campo('Fecha límite', 'limite', { type: 'date', value: o.limite, min: L.fechaLocal() }));
    }
    var f = el('form', { class: 'campos edicion', novalidate: true }, campos,
      el('button', { type: 'submit', class: 'principal ancho' }, 'Guardar cambios'));
    // Si se cambia un dato, el aviso anterior deja de valer.
    f.addEventListener('input', function () { salida.replaceChildren(); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      salida.replaceChildren();
      var r = Metas.revisarEdicion(App.estado, App.perfil, o, Object.fromEntries(new FormData(f)));
      if (r.error) { salida.append(el('p', { class: 'error-formulario', role: 'alert' }, r.error)); return; }
      function confirmar() {
        App.intentar(function () {
          App.ui.editando = null;
          App.cambiar(function (s) { L.editarObjetivo(s, o.id, r.objetivo); }, 'Objetivo actualizado.');
        });
      }
      if (!r.aviso) { confirmar(); return; }
      salida.append(el('p', { class: 'revisar' }, r.aviso + ' ¿Guardarla así?'), U.boton('Guardar así', confirmar, 'ancho'));
    });
    return el('div', {}, f, salida,
      U.boton('Cancelar', function () { App.ui.editando = null; App.pintar(true); }, 'ancho discreto'));
  }

  function tarjetaObjetivo(o) {
    var a = Metas.avance(App.estado, o);
    var estado = a.logrado ? 'Logrado' : a.vencido ? 'Plazo terminado' : 'Hasta el ' + U.fecha(o.limite, true);
    return el('section', { class: 'tarjeta objetivo' + (a.logrado ? ' logrado' : '') },
      el('small', { class: 'sobre' }, a.logrado ? [U.icono('trofeo'), ' ¡Logrado!'] : estado),
      el('h2', {}, o.nombre),
      el('p', { class: 'suave' }, textoMeta(o)),
      App.barraObjetivo(o, a),
      a.logrado || o.tipo === 'asistencia' ? null : el('p', { class: 'nota' },
        'La parte más intensa de la barra crece cada vez que registres ' + (o.tipo === 'medida' ? 'una medida mayor.' : o.tipo === 'peso' ? 'tu peso.' : 'un peso mayor.')),
      App.ui.editando === o.id ? formularioEdicion(o) : el('div', { class: 'fila' },
        U.boton([U.icono('editar'), 'Editar'], function () { App.ui.editando = o.id; App.pintar(true); }, 'pequeno',
          { 'aria-label': 'Editar el objetivo ' + o.nombre }),
        U.botonSeguro('Borrar objetivo', function () {
          App.intentar(function () { App.cambiar(function (s) { L.borrarObjetivo(s, o.id); }, 'Objetivo borrado.'); });
        }, 'pequeno')));
  }

  function guardar(objetivo) {
    App.cambiar(function (s) { L.guardarObjetivo(s, objetivo); }, '¡Objetivo guardado!');
  }

  function formularioPropio(permiso) {
    var tipos = Metas.TIPOS.filter(function (t) { return permiso.cuerpo || (t[0] !== 'medida' && t[0] !== 'peso'); });
    var d = App.ui.nuevaMeta;
    if (!tipos.some(function (t) { return t[0] === d.tipo; })) d.tipo = tipos[0][0];
    function lista(etiqueta, clave, opciones) {
      if (!opciones.some(function (o) { return o[0] === d[clave]; })) d[clave] = opciones.length ? opciones[0][0] : '';
      var s = el('select', { name: clave }, opciones.map(function (o) { return el('option', { value: o[0], selected: o[0] === d[clave] }, o[1]); }));
      s.addEventListener('change', function () { d[clave] = s.value; App.pintar(true); });
      return el('label', { class: 'campo' }, el('span', {}, etiqueta), s);
    }
    function entrada(etiqueta, clave, atributos) {
      var c = U.campo(etiqueta, clave, Object.assign({ value: d[clave] || '' }, atributos));
      c.querySelector('input').addEventListener('input', function (ev) { d[clave] = ev.target.value; salida.replaceChildren(); });
      return c;
    }
    var ejercicios = new Map();
    App.estado.rutina.forEach(function (x) { if (x.unidad !== 's') ejercicios.set(L.claveEjercicio(x.nombre), x.nombre); });
    var salida = el('div', { 'aria-live': 'polite' });
    var campos = [lista('¿Qué quieres lograr?', 'tipo', tipos)];
    if (d.tipo === 'fuerza') {
      campos.push(lista('Ejercicio', 'clave', Array.from(ejercicios)));
      campos.push(lista('Medir en', 'modo', [['kg', 'Kilos'], ['reps', 'Repeticiones']]));
    }
    if (d.tipo === 'medida') {
      campos.push(lista('Medida', 'clave', L.MEDIDAS.filter(function (m) { return Metas.INCREMENTOS[m.clave]; })
        .map(function (m) { return [m.clave, m.nombre]; })));
    }
    var etiquetaMeta = d.tipo === 'asistencia' ? 'Días este mes' : d.tipo === 'medida' ? 'Meta en cm'
      : d.tipo === 'fuerza' && d.modo === 'reps' ? 'Meta en repeticiones' : 'Meta en kg';
    campos.push(entrada(etiquetaMeta, 'meta', { inputmode: 'decimal' }));
    if (d.tipo !== 'asistencia') campos.push(entrada('Fecha límite', 'limite', { type: 'date', min: L.fechaLocal() }));
    var f = el('form', { class: 'campos', novalidate: true }, campos,
      el('button', { type: 'submit', class: 'principal ancho' }, 'Revisar y guardar'));
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      salida.replaceChildren();
      var r = Metas.revisar(App.estado, App.perfil, d);
      if (r.error) { salida.append(el('p', { class: 'error-formulario', role: 'alert' }, r.error)); return; }
      function confirmar() {
        App.intentar(function () { App.ui.nuevaMeta = { tipo: d.tipo }; guardar(r.objetivo); });
      }
      if (!r.aviso) { confirmar(); return; }
      salida.append(el('p', { class: 'revisar' }, r.aviso + ' ¿Guardarla así?'), U.boton('Guardar así', confirmar, 'ancho'));
    });
    return U.tarjeta('Mi propio objetivo', f, salida);
  }

  App.vistaObjetivos = function () {
    var permiso = Metas.permisos(App.perfil);
    if (permiso.todo) {
      return [U.tarjeta('Mis objetivos', el('p', {}, permiso.todo),
        U.boton(permiso.falta ? 'Completar mi perfil' : 'Revisar mi perfil',
          function () { App.abrirAsistente(0, 'objetivos'); }, 'principal ancho'))];
    }
    var mios = (App.estado.objetivos || []).slice().reverse();
    var propuestas = Metas.activos(App.estado).length >= 3 ? [] : Metas.sugerencias(App.estado, App.perfil);
    return [
      mios.length ? mios.map(tarjetaObjetivo) : U.tarjeta('Mis objetivos', el('p', {}, 'Elige uno sugerido o escribe el tuyo. Máximo 3 activos.')),
      el('h4', { class: 'musculo' }, 'Sugeridos para ti'),
      propuestas.length ? propuestas.map(function (p) {
        return el('section', { class: 'tarjeta sugerido' },
          el('h2', {}, p.objetivo.nombre),
          el('p', {}, textoMeta(p.objetivo) + (p.objetivo.tipo === 'asistencia' ? '' : ', hasta el ' + U.fecha(p.objetivo.limite, true))),
          el('p', { class: 'nota' }, p.por),
          U.boton('Usar este objetivo', function () { App.intentar(function () { guardar(p.objetivo); }); }, 'ancho',
            { 'aria-label': 'Usar el objetivo sugerido de ' + p.objetivo.nombre }));
      }) : U.tarjeta(null, el('p', {}, Metas.activos(App.estado).length >= 3 ? 'Ya tienes 3 objetivos activos.'
        : 'Por ahora no hay sugerencias. Anota tus pesos y toma tus medidas para recibirlas.')),
      el('h4', { class: 'musculo' }, 'El que tú quieras'),
      formularioPropio(permiso)
    ];
  };
})(this);
