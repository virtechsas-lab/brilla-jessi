// vista-historial.js — "Mis rutinas": la que usas ahora y las que usaste antes.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, U = raiz.UI, E = raiz.Entreno, S = raiz.Sesion, el = U.el;

  function resumen(rutina) {
    var dias = new Set(rutina.map(function (x) { return x.dia; })).size;
    return dias + (dias === 1 ? ' día' : ' días') + ' · ' + rutina.length + (rutina.length === 1 ? ' ejercicio' : ' ejercicios');
  }

  // Un entrenamiento a medias de la rutina anterior solo se descarta si no tiene nada marcado.
  function alCambiar() {
    var pendiente = E.pendiente();
    if (pendiente && !S.avance(pendiente).hechas) E.olvidar();
    App.ui.dia = L.diaDeSemana();
    App.ui.quitado = null;
  }

  function empezarNueva(copiar) {
    var campo = U.campo('Nombre de la rutina nueva', 'nombre', { maxlength: 40, placeholder: 'Ej. Volumen enero' });
    return U.formulario([campo], copiar ? 'Copiar la actual y modificarla' : 'Empezar en blanco', function (d) {
      var nombre = String(d.nombre || '').trim();
      if (!nombre) throw new Error('Ponle un nombre a la rutina nueva.');
      App.cambiar(function (s) { L.nuevaRutina(s, nombre, copiar); });
      alCambiar();
      App.ir('rutina');
      U.avisar('Lista. Tu rutina anterior quedó guardada en Mis rutinas.');
    });
  }

  function formularioNombre(actual, id) {
    return el('details', {}, el('summary', {}, 'Cambiar el nombre'),
      U.formulario([U.campo('Nombre', 'nombre', { value: actual, maxlength: 40 })], 'Guardar nombre', function (d) {
        App.cambiar(function (s) { L.renombrarRutina(s, id, d.nombre); }, 'Nombre guardado.');
      }));
  }

  function detalle(rutina) {
    return el('details', {}, el('summary', {}, 'Ver ejercicios'),
      L.DIAS.map(function (nombre, dia) {
        var lista = rutina.filter(function (x) { return x.dia === dia; });
        if (!lista.length) return null;
        return [el('h4', { class: 'musculo' }, nombre),
          el('ul', { class: 'resumen-sesion' }, lista.map(function (x) {
            return el('li', {}, el('span', {}, x.nombre), el('b', {}, x.series + ' × ' + x.reps + App.sufijo(x.unidad)));
          }))];
      }));
  }

  function actual() {
    var estado = App.estado;
    if (!estado.rutina.length) return U.tarjeta('La que usas ahora', el('p', {}, 'Todavía no tiene ejercicios.'));
    var nombre = L.nombreDeRutina(estado);
    var desde = estado.rutinaDesde || (estado.plan && estado.plan.fecha);
    return el('section', { class: 'tarjeta destacada' },
      el('small', { class: 'sobre' }, 'La que usas ahora'),
      el('h2', {}, nombre),
      el('p', { class: 'suave' }, resumen(estado.rutina) + (desde ? ' · desde el ' + U.fecha(desde, true) : '')),
      detalle(estado.rutina),
      estado.rutinaEsEjemplo ? null : formularioNombre(nombre, null),
      estado.rutinaEsEjemplo ? null : U.boton('Guardar una copia en el historial', function () {
        App.intentar(function () {
          App.cambiar(function (s) { return L.archivarRutina(s); }, 'Copia guardada.');
        });
      }, 'ancho'));
  }

  function guardadas() {
    var lista = (App.estado.historialRutinas || []).slice().reverse();
    if (!lista.length) {
      return U.tarjeta(null, el('p', {}, 'Cuando cambies de rutina, la anterior quedará guardada aquí.'));
    }
    return lista.map(function (r) {
      return el('section', { class: 'tarjeta guardada' },
        el('h2', {}, r.nombre),
        el('p', { class: 'suave' }, resumen(r.rutina) + ' · ' + U.fecha(r.desde, true) + ' a ' + U.fecha(r.hasta, true)),
        detalle(r.rutina),
        formularioNombre(r.nombre, r.id),
        U.botonSeguro('Usar de nuevo', function () {
          App.intentar(function () {
            App.cambiar(function (s) { L.usarRutinaGuardada(s, r.id); });
            alCambiar();
            App.ir('rutina');
            U.avisar('Volviste a "' + r.nombre + '".');
          });
        }, 'ancho neutro'),
        U.botonSeguro('Borrar del historial', function () {
          App.intentar(function () { App.cambiar(function (s) { L.borrarRutinaGuardada(s, r.id); }, 'Rutina borrada del historial.'); });
        }, 'ancho'));
    });
  }

  App.vistas.rutinas = function () {
    return [
      U.boton([U.icono('atras'), 'Volver a la rutina'], function () { App.ir('rutina'); }, 'discreto'),
      actual(),
      el('h4', { class: 'musculo' }, 'Cambiar de rutina'),
      el('details', { class: 'tarjeta' }, el('summary', {}, 'Copiar la actual y modificarla'), empezarNueva(true)),
      el('details', { class: 'tarjeta' }, el('summary', {}, 'Empezar una en blanco'), empezarNueva(false)),
      U.boton(App.perfil ? 'Pedir una rutina sugerida' : 'Crear mi perfil y pedir una sugerida',
        function () { App.abrirAsistente(App.perfil ? 2 : 0, 'sugerida'); }, 'ancho'),
      App.tarjetaMiRutina(),
      el('h4', { class: 'musculo' }, 'Historial de rutinas'),
      guardadas()
    ];
  };
})(this);
