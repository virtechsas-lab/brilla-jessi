// vista-perfil.js — Tus datos, tus cifras y las copias de seguridad.
(function (raiz) {
  'use strict';

  var App = raiz.App, L = raiz.Logica, R = raiz.Rutinas, Salud = raiz.Salud, U = raiz.UI, el = U.el;

  function etiqueta(opciones, valor) {
    var o = opciones.find(function (x) { return x[0] === valor; });
    return o ? o[1] : '';
  }

  // Tu foto y tu nombre: solo se guardan en este dispositivo.
  function cuenta() {
    var u = App.usuaria();
    var archivo = el('input', { type: 'file', accept: 'image/*', id: 'archivo-foto', hidden: true });
    archivo.addEventListener('change', function () {
      var f = archivo.files[0];
      archivo.value = '';
      if (!f) return;
      App.ponerFoto(f).then(function () { App.pintar(true); U.avisar('Listo, esa es tu foto.'); })
        .catch(function (e) { U.avisar(e.message, true); });
    });
    return U.tarjeta('Mi cuenta',
      el('div', { class: 'cuenta' }, App.avatar('g'),
        el('div', { class: 'cuenta-botones' },
          U.boton((u.foto ? 'Cambiar foto' : 'Subir foto'), function () { archivo.click(); }, 'principal'),
          u.foto ? U.boton('Quitar foto', function () { App.quitarFoto(); App.pintar(true); }, 'pequeno discreto') : null)),
      archivo,
      U.formulario([U.campo('Tu nombre', 'nombre', { value: u.nombre, maxlength: 20, placeholder: 'Ej. Jessi' })], 'Guardar mi nombre', function (d) {
        var nombre = App.ponerNombreUsuaria(d.nombre);
        App.pintar(true);
        U.avisar(nombre ? 'Listo, ' + nombre + '.' : 'Quité tu nombre.');
      }),
      el('p', { class: 'nota', 'data-titulo': 'Dónde quedan mis datos' }, 'Tu foto y tu nombre se quedan solo en este dispositivo: no se envían a ningún lado ni van en el respaldo.'));
  }

  // ---------- Mensualidad del gimnasio ----------
  function textoMensualidad(m) {
    var vence = raiz.Musculos.fechaBonita(m.vence);
    if (m.estado === 'vencida') return 'Venció el ' + vence + ' (hace ' + -m.dias + (m.dias === -1 ? ' día' : ' días') + '). Toca pagar.';
    if (m.dias === 0) return 'Vence hoy. Toca pagar.';
    return 'Vence el ' + vence + ' (faltan ' + m.dias + (m.dias === 1 ? ' día' : ' días') + ').';
  }
  // Aviso en Rutina cuando falta poco o ya venció. Si nunca la ha registrado, no molesta.
  App.tarjetaMensualidad = function () {
    var m = L.estadoMensualidad(App.estado);
    if (!m.tiene || m.estado === 'vigente') return null;
    return el('section', { class: 'tarjeta mensualidad ' + m.estado, role: 'status' },
      el('small', { class: 'sobre' }, U.icono(m.estado === 'vencida' ? 'alto' : 'reloj'), m.estado === 'vencida' ? 'Mensualidad vencida' : 'Tu mensualidad está por vencer'),
      el('p', {}, textoMensualidad(m)),
      U.boton('Registrar mi pago', function () { App.ir('perfil'); }, 'pequeno principal'));
  };
  function quitarPago(x) {
    var b = U.botonSeguro('Quitar', function () {
      App.intentar(function () { App.cambiar(function (s) { L.quitarMensualidad(s, x.id); }, 'Pago quitado.'); });
    }, 'pequeno discreto');
    b.setAttribute('title', 'Quitar el pago del ' + x.fecha);
    return b;
  }
  function mensualidad() {
    var m = L.estadoMensualidad(App.estado);
    var lista = (App.estado.mensualidades || []).slice().reverse().slice(0, 6);
    var estado = !m.tiene ? el('p', { class: 'suave' }, 'Aún no registras tu mensualidad. Anota el día que pagas y la app cuenta el mes por ti.')
      : el('div', { class: 'estado-pago ' + m.estado },
        el('b', {}, m.estado === 'vigente' ? 'Al día' : m.estado === 'pronto' ? 'Por vencer' : 'Vencida'),
        el('span', {}, 'Pagaste el ' + raiz.Musculos.fechaBonita(m.pago) + (m.monto !== undefined ? ' · ' + '$' + U.num(m.monto) : '')),
        el('span', {}, textoMensualidad(m)));
    return U.tarjeta('Mi mensualidad del gym', estado,
      U.formulario([
        U.campo('Día que pagaste', 'fecha', { type: 'date', value: L.fechaLocal(), max: L.fechaLocal() }),
        U.campo('Valor en pesos (opcional)', 'monto', { inputmode: 'numeric', placeholder: 'Ej. 90000' })
      ], 'Registrar pago', function (d) {
        App.cambiar(function (s) { return L.registrarMensualidad(s, d); }, function (r) {
          return 'Pago anotado. Vence el ' + raiz.Musculos.fechaBonita(r.vence) + '.';
        });
      }),
      lista.length ? el('details', { class: 'info' }, el('summary', {}, el('i', {}, 'i'), 'Mis pagos anteriores'),
        el('ul', { class: 'resumen-sesion' }, lista.map(function (x) {
          return el('li', {}, el('span', {}, raiz.Musculos.fechaBonita(x.fecha) + (x.monto !== undefined ? ' · $' + U.num(x.monto) : '')),
            quitarPago(x));
        }))) : null,
      el('p', { class: 'nota' }, 'La mensualidad dura un mes desde el día que pagas. Si pagas antes de que venza, el mes nuevo se suma al final. Va en tu respaldo.'));
  }

  function misDatos() {
    var p = App.perfil;
    if (!p) {
      return el('section', { class: 'tarjeta destacada' }, el('h2', {}, 'Aún no tienes perfil'),
        el('p', {}, 'Se llena una sola vez y queda guardado en este dispositivo.'),
        U.boton('Crear mi perfil', function () { App.abrirAsistente(0); }, 'principal ancho'));
    }
    var peso = Salud.ultimoPeso(App.estado);
    return U.tarjeta('Mi perfil',
      el('div', { class: 'datos' },
        U.dato('Edad', Salud.edad(p.nacimiento) + ' años'),
        U.dato('Estatura', U.num(p.estatura) + ' cm'),
        U.dato('Peso', peso ? U.num(peso) + ' kg' : '—')),
      el('p', {}, el('b', {}, etiqueta(R.OBJETIVOS, p.objetivo)), ' · ' + p.minutos + ' min por sesión'),
      el('p', { class: 'suave' }, 'Entrenas: ' + p.dias.map(function (d) { return L.DIAS[d]; }).join(', ') + '. Los demás días descansas.'),
      el('div', { class: 'fila' },
        U.boton([U.icono('editar'), 'Mis datos'], function () { App.abrirAsistente(0); }),
        U.boton('Mi salud', function () { App.abrirAsistente(1); }),
        U.boton('Mis entrenos', function () { App.abrirAsistente(2); })));
  }

  function misCifras() {
    if (!App.perfil) return null;
    var c = Salud.cifras(App.perfil, App.estado);
    var ocultar = U.boton(App.perfil.ocultar ? 'Mostrar cifras' : 'Ocultar cifras', function () {
      App.intentar(function () {
        App.guardarPerfil(Object.assign({}, App.perfil, { ocultar: !App.perfil.ocultar }));
        App.pintar(true);
      });
    }, 'discreto');
    if (c.oculto) return U.tarjeta('Mis cifras', el('p', {}, c.oculto), App.perfil.ocultar ? ocultar : null);
    var datos = [U.dato('IMC', U.num(c.imc), 'Índice de masa corporal')];
    if (c.proteina) {
      datos.push(U.dato('Proteína al día', c.proteina[0] + ' a ' + c.proteina[1] + ' g'),
        U.dato('Líquidos al día', U.num(c.agua[0]) + ' a ' + U.num(c.agua[1]) + ' L'),
        U.dato('Calorías al día', U.num(c.calorias[0]) + ' a ' + U.num(c.calorias[1]), 'Para mantener tu peso'));
    }
    return U.tarjeta('Mis cifras',
      el('div', { class: 'datos' }, datos),
      el('p', {}, c.lineaImc),
      el('details', {}, el('summary', {}, 'Qué significan estas cifras'),
        el('p', {}, c.textoImc),
        c.proteina ? [
          el('p', {}, 'Proteína: repártela en tus comidas (huevo, lácteos, pollo, pescado, camarones, carne, fríjoles o lentejas). Es un punto de partida, no una orden médica.'),
          el('p', {}, 'Líquidos: es una regla práctica con evidencia débil. Guíate por la sed y bebe más si hace calor o sudas mucho.'),
          el('p', {}, 'Calorías: estimación que puede fallar varios cientos de kcal; ajústala según tu peso durante 3 o 4 semanas.' +
            (c.sinSexo ? ' El rango es más amplio porque no indicaste el sexo, que la fórmula usa.' : '')),
          c.extraMusculo ? el('p', {}, 'Para ganar músculo suele bastar un poco más: 150 a 300 kcal sobre el mantenimiento.') : null
        ] : null),
      ocultar);
  }

  function descargar(texto, nombre) {
    var url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    var a = el('a', { href: url, download: nombre });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Reemplaza TODOS los datos: lo que no venga en el respaldo no se queda.
  function reemplazar(nuevo, perfil) {
    App.escribir(App.CLAVES.antes, JSON.stringify({ datos: App.estado, perfil: App.perfil }));
    App.cambiar(function (destino) {
      // Se vacía por completo: así nada de lo anterior se mezcla con el respaldo.
      Object.keys(destino).forEach(function (clave) { delete destino[clave]; });
      Object.assign(destino, nuevo);
    });
    if (perfil) App.guardarPerfil(perfil);
  }

  function respaldo() {
    var incluir = el('input', { type: 'checkbox', id: 'incluir-salud' });
    var archivo = el('input', { type: 'file', accept: '.json,application/json', id: 'archivo' });
    var confirmar = el('div', {});
    archivo.addEventListener('change', function () {
      confirmar.replaceChildren();
      var f = archivo.files[0];
      if (!f) return;
      if (f.size > 5 * 1024 * 1024) { U.avisar('Ese archivo es demasiado grande para ser un respaldo.', true); return; }
      f.text().then(function (texto) {
        var datos;
        try { datos = JSON.parse(texto); }
        catch (e) { throw new Error('El archivo no es un respaldo válido (no se pudo leer).'); }
        var nuevo = L.validarEstado(datos);
        var perfil = datos.perfil ? Salud.limpiarPerfil(datos.perfil) : null;
        U.quitarAviso();
        confirmar.replaceChildren(
          el('p', {}, 'El respaldo tiene ' + nuevo.rutina.length + ' ejercicios, ' + nuevo.entrenos.length + ' registros de fuerza, ' +
            nuevo.peso.length + ' de peso y ' + nuevo.medidas.length + ' de medidas. ' +
            (perfil ? 'Incluye perfil de salud. ' : '') + 'Reemplazará lo que tienes ahora.'),
          U.botonSeguro('Reemplazar mis datos', function () {
            App.intentar(function () { reemplazar(nuevo, perfil); U.avisar('Respaldo cargado.'); });
          }, 'ancho'));
      }).catch(function (e) { U.avisar(e.message, true); });
    });

    var antes = App.leer(App.CLAVES.antes);
    var danado = App.leer(App.CLAVES.danado);
    var ultima = App.leer(App.CLAVES.respaldo);
    var caja = U.tarjeta('Copias de seguridad',
      el('p', {}, 'Tus datos viven solo en este navegador. Descarga una copia cada semana. Con ella también los pasas al celular.'),
      el('p', { class: 'suave' }, ultima && L.fechaValida(ultima) ? 'Última copia: ' + U.fecha(ultima, true) + '.' : 'Aún no has descargado ninguna copia.'),
      el('label', { class: 'linea' }, incluir, el('span', {}, 'Incluir mi perfil de salud en la copia')),
      U.boton('Descargar respaldo', function () {
        var copia = Object.assign({}, App.estado, incluir.checked && App.perfil ? { perfil: App.perfil } : {});
        descargar(JSON.stringify(copia, null, 2), 'brilla-respaldo-' + L.fechaLocal() + '.json');
        App.intentar(function () { App.escribir(App.CLAVES.respaldo, L.fechaLocal()); });
        App.pintar(true);
        U.avisar('Respaldo enviado a tu carpeta de Descargas.');
      }, 'principal ancho'),
      el('label', { class: 'campo' }, el('span', {}, 'Recuperar desde un archivo'), archivo), confirmar,
      antes ? U.botonSeguro('Deshacer la última carga', function () {
        App.intentar(function () {
          var previo = JSON.parse(antes);
          var datos = L.validarEstado(previo.datos);
          reemplazar(datos, previo.perfil);
          if (!previo.perfil) App.borrarPerfil();
          localStorage.removeItem(App.CLAVES.antes);
          App.pintar(); U.avisar('Volviste a los datos de antes.');
        });
      }, 'ancho') : null,
      danado ? U.boton('Descargar copia de datos que no se pudieron leer', function () { descargar(danado, 'brilla-copia-danada.json'); }, 'ancho') : null);
    caja.id = 'copias';
    return caja;
  }

  // Agregar pesos y medidas de otra app sin borrar lo que ya hay.
  function traerDatos() {
    var archivo = el('input', { type: 'file', accept: '.json,application/json', id: 'archivo-agregar' });
    archivo.addEventListener('change', function () {
      var f = archivo.files[0];
      if (!f) return;
      if (f.size > 1024 * 1024) { U.avisar('Ese archivo es demasiado grande.', true); return; }
      f.text().then(function (texto) {
        var datos;
        try { datos = JSON.parse(texto); } catch (e) { throw new Error('No se pudo leer ese archivo.'); }
        App.cambiar(function (s) { return L.agregarDatos(s, datos); }, function (c) {
          return 'Agregué ' + c.medidas + ' fechas de medidas y ' + c.pesos + ' de peso.';
        });
      }).catch(function (e) { U.avisar(e.message, true); });
    });
    return U.tarjeta('Traer mis datos de otra app',
      el('p', {}, 'Suma medidas y pesos anteriores. No reemplaza nada de lo que ya tienes.'),
      el('label', { class: 'campo' }, el('span', {}, 'Archivo de datos'), archivo));
  }

  function nombreDeLaApp() {
    return U.tarjeta('Nombre de la app',
      U.formulario([U.campo('Nombre', 'nombre', { value: App.nombre(), maxlength: 20 })], 'Cambiar nombre', function (d) {
        App.ponerNombre(d.nombre);
        App.pintar(true);
        U.avisar('Nombre cambiado.');
      }));
  }

  App.vistas.perfil = function () {
    return [
      App.tarjetaAlerta(), cuenta(), mensualidad(), misDatos(), misCifras(), nombreDeLaApp(), traerDatos(), respaldo(),
      U.tarjeta('Privacidad',
        el('p', {}, 'Tus datos se quedan en este dispositivo. Los videos usan internet.'),
        el('p', { class: 'nota', 'data-titulo': 'Alcance de las sugerencias' }, 'Las rutinas y cifras son sugerencias generales diseñadas con ayuda de IA. No reemplazan a un profesional de la salud.'),
        App.perfil ? U.botonSeguro('Borrar mis datos de salud', function () {
          App.intentar(function () {
            App.borrarPerfil();
            localStorage.removeItem(App.CLAVES.antes);
            App.olvidarChat(); // la conversación guardada puede mencionar tu salud
            App.pintar(); U.avisar('Borré tu perfil de salud de este dispositivo.');
          });
        }, 'ancho') : null)
    ];
  };
})(this);
