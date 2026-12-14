/*
 * Pantalla de la Calculadora de costos de la Conferencia 2027.
 *
 * Es el único archivo que usa el DOM y el reloj. Los cálculos están en calculadora.js y los
 * textos en formato.js. Ver especificacion-tecnica.md, sección 7, y especificacion-tecnica-cambios-v1.1.md
 * y -v1.2.md. Nunca usa innerHTML: todo el texto se escribe con textContent.
 */
(function () {
  'use strict';

  const config = window.ConfeConfig;
  const Calc = window.ConfeCalculadora;
  const Fmt = window.ConfeFormato;

  const DEMORA_ANUNCIO_MS = 700;
  const DURACION_COPIADO_MS = 2000;
  const TEXTO_COPIAR = 'Copiar resumen';

  // Estado de la pantalla. La edad se guarda como texto, tal como se escribió.
  const estado = {
    personas: [], // { id, rol, edadTexto, paquete, nacimiento, tocada }
    fechaPago: ''
  };

  let paquetes = [];
  let siguienteId = 1;
  let temporizadorAnuncio = null;
  let ultimoAnuncio = '';

  const $ = id => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // Inicio
  // ---------------------------------------------------------------------------

  function iniciar() {
    if (!config || !Calc || !Fmt) {
      mostrarErrorFatal('No se pudieron cargar los archivos de la calculadora. Recargá la página.');
      return;
    }
    try {
      Calc.validarConfig(config);
    } catch (e) {
      mostrarErrorFatal('Error en la configuración: ' + e.message);
      return;
    }

    paquetes = Calc.paquetesDisponibles(config);
    completarDatosDeConfig(document);
    $('fechas-evento').textContent = Fmt.fechasEvento(config.evento);

    estado.fechaPago = Fmt.fechaEnZona(new Date(), config.evento.zonaHoraria);
    $('fecha-pago').value = estado.fechaPago;

    conectarEventos();
    cargarAtajo('sola');
  }

  function mostrarErrorFatal(mensaje) {
    $('app').hidden = true;
    const caja = $('error-config');
    caja.textContent = mensaje;
    caja.hidden = false;
  }

  // Completa los textos marcados con data-config="ruta.en.config" (y data-formato="fecha").
  function completarDatosDeConfig(raiz) {
    raiz.querySelectorAll('[data-config]').forEach(elemento => {
      const valor = elemento.dataset.config.split('.')
        .reduce((objeto, clave) => (objeto == null ? undefined : objeto[clave]), config);
      if (valor === undefined) return;
      elemento.textContent = elemento.dataset.formato === 'fecha' ? Fmt.fecha(valor) : String(valor);
    });
  }

  function conectarEventos() {
    document.querySelectorAll('[data-atajo]').forEach(boton => {
      // Lo que carga cada atajo sale de Calc.ATAJOS, así el texto del botón no se desfasa (v1.2).
      boton.querySelector('.atajo-detalle').textContent = Fmt.textoComposicion(Calc.ATAJOS[boton.dataset.atajo]);
      boton.addEventListener('click', () => {
        cargarAtajo(boton.dataset.atajo);
        enfocarEdad(estado.personas[0].id);
      });
    });
    $('agregar-persona').addEventListener('click', agregarPersona);
    ['input', 'change'].forEach(tipo => $('fecha-pago').addEventListener(tipo, () => {
      estado.fechaPago = $('fecha-pago').value;
      actualizar();
    }));
    $('copiar-resumen').addEventListener('click', copiarResumen);
  }

  // ---------------------------------------------------------------------------
  // Personas: altas, bajas y atajos
  // ---------------------------------------------------------------------------

  function nuevaPersona(rol, paquete) {
    return { id: siguienteId++, rol, edadTexto: '', paquete, nacimiento: '', tocada: false };
  }

  function cargarAtajo(nombre) {
    estado.personas = Calc.ATAJOS[nombre].map(rol => nuevaPersona(rol, paquetes[0].codigo));
    $('lista-personas').replaceChildren(...estado.personas.map(crearFila));
    actualizar();
  }

  function agregarPersona() {
    const ultima = estado.personas[estado.personas.length - 1];
    const persona = nuevaPersona('Dependiente', ultima ? ultima.paquete : paquetes[0].codigo);
    estado.personas.push(persona);
    $('lista-personas').appendChild(crearFila(persona));
    actualizar();
    enfocarEdad(persona.id);
  }

  function quitarPersona(id) {
    const indice = estado.personas.findIndex(persona => persona.id === id);
    if (indice < 0) return;
    estado.personas.splice(indice, 1);
    filaDe(id).remove();
    actualizar();
    $('agregar-persona').focus();
  }

  function filaDe(id) {
    return $('lista-personas').querySelector(`[data-id="${id}"]`);
  }

  function enfocarEdad(id) {
    filaDe(id).querySelector('.campo-edad').focus();
  }

  // Crea la fila desde <template id="tpl-persona"> con ids únicos y sus eventos.
  // Las filas no se vuelven a crear al escribir, así no se pierde el foco ni el teclado.
  function crearFila(persona) {
    const fila = $('tpl-persona').content.firstElementChild.cloneNode(true);
    const prefijo = 'p' + persona.id;
    fila.dataset.id = String(persona.id);
    ['rol', 'edad', 'paquete', 'nacimiento'].forEach(nombre => {
      const campo = fila.querySelector('.campo-' + nombre);
      campo.id = `${prefijo}-${nombre}`;
      fila.querySelector(`label[data-campo="${nombre}"]`).htmlFor = campo.id;
      const error = fila.querySelector('.error-' + nombre);
      if (error) error.id = `${campo.id}-error`;
    });
    completarDatosDeConfig(fila);
    const avisoRol = fila.querySelector('.aviso-rol');
    avisoRol.id = `${prefijo}-aviso-rol`;
    avisoRol.textContent = Fmt.avisoRolAdulto(config);

    const rol = fila.querySelector('.campo-rol');
    const edad = fila.querySelector('.campo-edad');
    const paquete = fila.querySelector('.campo-paquete');
    const nacimiento = fila.querySelector('.campo-nacimiento');

    paquetes.forEach(p => paquete.add(new Option(p.nombre, p.codigo)));
    rol.value = persona.rol;
    edad.value = persona.edadTexto;
    paquete.value = persona.paquete;
    nacimiento.max = config.reglas.fechaCorteEdad;
    nacimiento.value = persona.nacimiento;

    rol.addEventListener('change', () => {
      persona.rol = rol.value;
      actualizar();
    });
    fila.querySelector('.persona-hacer-responsable').addEventListener('click', () => {
      persona.rol = Calc.ROL.RESPONSABLE;
      rol.value = persona.rol;
      actualizar();
      rol.focus(); // el botón se oculta: el foco pasa al campo que cambió
    });
    paquete.addEventListener('change', () => {
      persona.paquete = paquete.value;
      actualizar();
    });
    edad.addEventListener('input', () => {
      persona.edadTexto = edad.value;
      persona.tocada = true;
      if (persona.nacimiento) { // la edad escrita a mano manda: se borra la fecha para no contradecirse
        persona.nacimiento = '';
        nacimiento.value = '';
      }
      actualizar();
    });
    nacimiento.addEventListener('change', () => {
      persona.nacimiento = nacimiento.value;
      persona.tocada = true;
      const calculada = edadDesdeNacimiento(persona.nacimiento);
      if (calculada !== null) {
        persona.edadTexto = String(calculada);
        edad.value = persona.edadTexto;
      }
      actualizar();
    });
    fila.querySelector('.persona-quitar').addEventListener('click', () => quitarPersona(persona.id));
    return fila;
  }

  function edadDesdeNacimiento(nacimiento) {
    const corte = config.reglas.fechaCorteEdad;
    if (!Calc.esFechaISO(nacimiento) || nacimiento > corte) return null;
    return Calc.edadAl(nacimiento, corte);
  }

  // ---------------------------------------------------------------------------
  // Recalcular y dibujar
  // ---------------------------------------------------------------------------

  function armarEntrada() {
    const minimaNino = config.reglas.edadMinimaNino;
    return {
      fechaPago: estado.fechaPago,
      personas: estado.personas.map(persona => {
        const edad = Fmt.leerEntero(persona.edadTexto);
        const sinCargo = Number.isInteger(edad) && edad < minimaNino;
        return { rol: persona.rol, edad, paquete: sinCargo ? null : persona.paquete };
      })
    };
  }

  function actualizar() {
    const entrada = armarEntrada();
    const errores = Calc.validarCalculo(entrada, config);
    const periodo = Calc.esFechaISO(entrada.fechaPago) ? Calc.periodoDePago(entrada.fechaPago, config) : null;
    const revisarRol = Calc.posiblesConyuges(entrada.personas, config); // R20 (v1.2)

    estado.personas.forEach((persona, indice) =>
      dibujarFila(persona, indice, errores.filter(e => e.indice === indice), revisarRol.includes(indice)));
    marcarCampo($('fecha-pago'), $('fecha-pago-error'), errores.find(e => e.campo === 'fechaPago'));
    dibujarAvisoPeriodo(periodo, entrada.fechaPago);

    const resultado = errores.length === 0 ? Calc.calcular(entrada, config) : null;
    dibujarResultado(resultado, errores);
    dibujarCompartir(resultado);
    programarAnuncio(resultado, revisarRol.map(indice => indice + 1));
  }

  // Marca un campo como inválido (o lo limpia) y vincula el mensaje con aria-describedby.
  function marcarCampo(campo, caja, error) {
    const hayError = Boolean(error);
    campo.classList.toggle('is-invalid', hayError);
    if (hayError) campo.setAttribute('aria-invalid', 'true');
    else campo.removeAttribute('aria-invalid');
    caja.textContent = hayError ? error.mensaje : '';
    describir(campo, caja.id, hayError);
  }

  // Agrega o quita un id de aria-describedby sin tocar los demás.
  function describir(campo, id, activo) {
    const descripciones = (campo.getAttribute('aria-describedby') || '').split(' ')
      .filter(otro => otro !== '' && otro !== id);
    if (activo) descripciones.push(id);
    if (descripciones.length > 0) campo.setAttribute('aria-describedby', descripciones.join(' '));
    else campo.removeAttribute('aria-describedby');
  }

  function dibujarFila(persona, indice, errores, revisarRol) {
    const fila = filaDe(persona.id);
    const numero = indice + 1;
    fila.querySelector('.persona-titulo').textContent = `Persona ${numero}`;
    fila.querySelectorAll('.num-persona').forEach(span => { span.textContent = ` (persona ${numero})`; });
    fila.querySelector('.persona-quitar').setAttribute('aria-label', `Quitar persona ${numero}`);

    // R20 (v1.2): un familiar a cargo adulto con menos de 2 responsables suele ser el cónyuge.
    fila.querySelector('.bloque-aviso-rol').hidden = !revisarRol;
    fila.querySelector('.persona-hacer-responsable').setAttribute('aria-label', `Cambiar persona ${numero} a Responsable`);
    describir(fila.querySelector('.campo-rol'), fila.querySelector('.aviso-rol').id, revisarRol);

    const edad = Fmt.leerEntero(persona.edadTexto);
    const sinCargo = Number.isInteger(edad) && edad >= 0 && edad < config.reglas.edadMinimaNino;
    fila.querySelector('.bloque-paquete').hidden = sinCargo;
    fila.querySelector('.bloque-no-paga').hidden = !sinCargo;

    // Los errores de edad se muestran recién cuando la persona escribió algo en la fila.
    marcarCampo(fila.querySelector('.campo-edad'), fila.querySelector('.error-edad'),
      persona.tocada ? errores.find(e => e.campo === 'edad') : null);
    marcarCampo(fila.querySelector('.campo-paquete'), fila.querySelector('.error-paquete'),
      errores.find(e => e.campo === 'paquete'));
    dibujarNacimiento(fila, persona);
  }

  function dibujarNacimiento(fila, persona) {
    const campo = fila.querySelector('.campo-nacimiento');
    const error = fila.querySelector('.error-nacimiento');
    const texto = fila.querySelector('.nac-resultado');
    if (!persona.nacimiento) {
      marcarCampo(campo, error, null);
      texto.textContent = '';
      return;
    }
    const edad = edadDesdeNacimiento(persona.nacimiento);
    if (edad === null) { // V11
      marcarCampo(campo, error, { mensaje: 'La fecha de nacimiento no es válida.' });
      texto.textContent = '';
      return;
    }
    marcarCampo(campo, error, null);
    const categoria = Fmt.textoCategoria(Calc.categoriaPorEdad(edad, config.reglas)).toLowerCase();
    texto.textContent = `Edad al ${Fmt.fecha(config.reglas.fechaCorteEdad)}: ${edad} ${edad === 1 ? 'año' : 'años'} (${categoria}).`;
  }

  // Va dentro de Resultado, después del detalle y antes de la comparación. Se muestra siempre que
  // la fecha de pago sea válida, aunque todavía falten edades (v1.1, cambios 1 y 4).
  function dibujarAvisoPeriodo(periodo, fechaPago) {
    const aviso = $('aviso-periodo');
    aviso.hidden = periodo === null;
    if (periodo === null) return;
    $('aviso-periodo-texto').textContent = Fmt.avisoPeriodo(periodo, config);
    const ajuste = Fmt.avisoAjuste(periodo);
    $('aviso-ajuste').textContent = ajuste;
    $('aviso-ajuste').hidden = ajuste === '';
    aviso.className = 'alert mt-3 mb-0 ' + (periodo === Calc.PERIODO.CON_DESCUENTO ? 'alert-info' : 'alert-warning');
    $('version-lista').textContent = 'lista ' + Calc.elegirLista(fechaPago, config).lista.version;
  }

  function dibujarResultado(resultado, errores) {
    $('resultado-ok').hidden = !resultado;
    $('resultado-pendiente').hidden = Boolean(resultado);
    if (!resultado) {
      $('comparacion').hidden = true; // está fuera de #resultado-ok
      dibujarPendiente(errores);
      return;
    }

    $('total').textContent = Fmt.pesos(resultado.total);

    const avisoReferencia = $('aviso-referencia');
    avisoReferencia.hidden = !resultado.lista.esReferencia;
    avisoReferencia.textContent = resultado.lista.esReferencia ? Fmt.avisoReferencia(resultado.lista.version) : '';

    const conDescuento = resultado.periodo === Calc.PERIODO.CON_DESCUENTO;
    $('nota-sin-descuento').hidden = !(conDescuento && !resultado.esGrupoFamiliar);

    $('detalle').replaceChildren(...resultado.lineas.map(filaDetalle));
    $('total-lista').textContent = Fmt.pesos(resultado.totalLista);
    $('total-descuento').textContent = resultado.descuento > 0 ? '-' + Fmt.pesos(resultado.descuento) : Fmt.pesos(0);
    $('total-pie').textContent = Fmt.pesos(resultado.total);

    const comparacion = $('comparacion');
    const mostrarComparacion = conDescuento && resultado.descuento > 0;
    comparacion.hidden = !mostrarComparacion;
    comparacion.textContent = mostrarComparacion ? Fmt.textoComparacion(resultado) : '';
  }

  function dibujarPendiente(errores) {
    const caja = $('resultado-pendiente');
    const soloEdadesVacias = errores.length > 0 && errores.every(e =>
      e.codigo === 'V5' && Fmt.leerEntero(estado.personas[e.indice].edadTexto) === null);
    if (soloEdadesVacias) {
      caja.className = 'alert alert-secondary mb-0';
      caja.replaceChildren('Ingresá la edad de cada persona para ver el total.');
      return;
    }
    caja.className = 'alert alert-warning mb-0';
    const lista = document.createElement('ul');
    lista.className = 'mb-0';
    const vistos = new Set();
    errores.forEach(e => {
      const texto = e.indice === null ? e.mensaje : `Persona ${e.indice + 1}: ${e.mensaje}`;
      if (vistos.has(texto)) return;
      vistos.add(texto);
      const item = document.createElement('li');
      item.textContent = texto;
      lista.appendChild(item);
    });
    caja.replaceChildren(parrafo('Para ver el total, revisá:', 'mb-1'), lista);
  }

  function filaDetalle(linea, indice) {
    const fila = document.createElement('tr');
    const persona = document.createElement('th');
    persona.scope = 'row';
    persona.className = 'fw-normal';
    const nombre = document.createElement('span');
    nombre.className = 'd-block fw-semibold';
    nombre.textContent = `Persona ${indice + 1}`;
    const datos = document.createElement('span');
    datos.className = 'd-block small text-body-secondary';
    datos.textContent = `${Fmt.textoRol(linea.rol)} · ${linea.edad} ${linea.edad === 1 ? 'año' : 'años'} · ${Fmt.textoCategoria(linea.categoria)}`;
    persona.append(nombre, datos);

    const dias = linea.paquete ? String(paquetes.find(p => p.codigo === linea.paquete).dias) : '—';
    fila.append(
      persona,
      celda(dias),
      celda(Fmt.pesos(linea.precioLista), 'text-end importe'),
      celda(linea.descuento > 0 ? '-' + Fmt.pesos(linea.descuento) : '—', 'text-end importe'),
      celda(Fmt.pesos(linea.precioFinal), 'text-end importe')
    );
    return fila;
  }

  function celda(texto, clase) {
    const td = document.createElement('td');
    if (clase) td.className = clase;
    td.textContent = texto;
    return td;
  }

  function parrafo(texto, clase) {
    const p = document.createElement('p');
    if (clase) p.className = clase;
    p.textContent = texto;
    return p;
  }

  // ---------------------------------------------------------------------------
  // Compartir (copiar y WhatsApp)
  // ---------------------------------------------------------------------------

  function dibujarCompartir(resultado) {
    $('compartir').hidden = !resultado;
    if (!resultado) return;
    const texto = Fmt.resumen(resultado, config);
    $('resumen').textContent = texto;
    $('whatsapp').href = Fmt.enlaceWhatsApp(texto);
    $('copiar-ayuda').hidden = true;
  }

  async function copiarResumen() {
    const texto = $('resumen').textContent;
    let copiado = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(texto);
        copiado = true;
      } catch (e) {
        copiado = false;
      }
    }
    if (!copiado) copiado = copiarConTextarea(texto);

    const boton = $('copiar-resumen');
    const ayuda = $('copiar-ayuda');
    if (copiado) {
      ayuda.hidden = true;
      boton.textContent = 'Copiado';
      anunciar('Resumen copiado.');
      setTimeout(() => { boton.textContent = TEXTO_COPIAR; }, DURACION_COPIADO_MS);
    } else {
      seleccionarTexto($('resumen'));
      ayuda.textContent = 'No se pudo copiar automáticamente. El texto quedó seleccionado: copialo a mano.';
      ayuda.hidden = false;
    }
  }

  // Alternativa para navegadores sin portapapeles moderno o abiertos desde file://.
  function copiarConTextarea(texto) {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.className = 'copia-oculta';
    document.body.appendChild(area);
    area.select();
    let copiado = false;
    try {
      copiado = document.execCommand('copy');
    } catch (e) {
      copiado = false;
    }
    area.remove();
    return copiado;
  }

  function seleccionarTexto(elemento) {
    const rango = document.createRange();
    rango.selectNodeContents(elemento);
    const seleccion = window.getSelection();
    seleccion.removeAllRanges();
    seleccion.addRange(rango);
  }

  // ---------------------------------------------------------------------------
  // Anuncios para lectores de pantalla (aria-live="polite")
  // ---------------------------------------------------------------------------

  // Espera a que se deje de escribir para no anunciar cada tecla.
  // numerosRevisarRol: personas (desde 1) con el aviso de rol de la v1.2.
  function programarAnuncio(resultado, numerosRevisarRol) {
    clearTimeout(temporizadorAnuncio);
    if (!resultado) {
      ultimoAnuncio = '';
      return;
    }
    const revisar = Fmt.anuncioRevisarRol(numerosRevisarRol);
    const texto = `Total a pagar: ${Fmt.pesos(resultado.total)}.` + (revisar ? ' ' + revisar : '');
    temporizadorAnuncio = setTimeout(() => {
      if (texto === ultimoAnuncio) return;
      ultimoAnuncio = texto;
      anunciar(texto);
    }, DEMORA_ANUNCIO_MS);
  }

  function anunciar(texto) {
    $('anuncio').textContent = texto;
  }

  iniciar();
})();
