/*
 * Pantalla de la Calculadora de cuotas de la Conferencia 2027.
 *
 * Es el único archivo que usa el DOM y el reloj. Los cálculos están en calculadora.js y los
 * textos en formato.js. Ver especificacion-tecnica.md, sección 7.
 * Nunca usa innerHTML: todo el texto se escribe con textContent.
 */
(function () {
  'use strict';

  const config = window.ConfeConfig;
  const Calc = window.ConfeCalculadora;
  const Fmt = window.ConfeFormato;

  const DEMORA_ANUNCIO_MS = 700;
  const DURACION_COPIADO_MS = 2000;
  const TEXTO_COPIAR = 'Copiar resumen';
  const ATAJOS = {
    sola: ['Responsable'],
    matrimonio: ['Responsable', 'Responsable'],
    familia: ['Responsable', 'Dependiente', 'Dependiente']
  };

  // Estado de la pantalla. Los campos numéricos se guardan como texto, tal como se escribieron.
  const estado = {
    personas: [], // { id, rol, edadTexto, paquete, nacimiento, tocada }
    fechaPago: '',
    cuotasTexto: '1',
    cambio: { montoCuotaTexto: '', totalPagadoTexto: '' }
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
    $('cuotas').value = estado.cuotasTexto;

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
      boton.addEventListener('click', () => {
        cargarAtajo(boton.dataset.atajo);
        enfocarEdad(estado.personas[0].id);
      });
    });
    $('agregar-persona').addEventListener('click', agregarPersona);
    alCambiar($('fecha-pago'), valor => { estado.fechaPago = valor; }, ['input', 'change']);
    alCambiar($('cuotas'), valor => { estado.cuotasTexto = valor; });
    alCambiar($('monto-cuota'), valor => { estado.cambio.montoCuotaTexto = valor; });
    alCambiar($('total-pagado'), valor => { estado.cambio.totalPagadoTexto = valor; });
    $('copiar-resumen').addEventListener('click', copiarResumen);
  }

  function alCambiar(campo, guardar, tipos = ['input']) {
    tipos.forEach(tipo => campo.addEventListener(tipo, () => {
      guardar(campo.value);
      actualizar();
    }));
  }

  // ---------------------------------------------------------------------------
  // Personas: altas, bajas y atajos
  // ---------------------------------------------------------------------------

  function nuevaPersona(rol, paquete) {
    return { id: siguienteId++, rol, edadTexto: '', paquete, nacimiento: '', tocada: false };
  }

  function cargarAtajo(nombre) {
    estado.personas = ATAJOS[nombre].map(rol => nuevaPersona(rol, paquetes[0].codigo));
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
      cuotas: Fmt.leerEntero(estado.cuotasTexto),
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

    estado.personas.forEach((persona, indice) =>
      dibujarFila(persona, indice, errores.filter(e => e.indice === indice)));
    marcarCampo($('fecha-pago'), $('fecha-pago-error'), errores.find(e => e.campo === 'fechaPago'));
    marcarCampo($('cuotas'), $('cuotas-error'), errores.find(e => e.campo === 'cuotas'));
    dibujarAvisoPeriodo(periodo, entrada.fechaPago);

    const resultado = errores.length === 0 ? Calc.calcular(entrada, config) : null;
    dibujarResultado(resultado, errores);
    dibujarCompartir(resultado);
    dibujarCambio(entrada, periodo);
    programarAnuncio(resultado);
  }

  // Marca un campo como inválido (o lo limpia) y vincula el mensaje con aria-describedby.
  function marcarCampo(campo, caja, error) {
    const hayError = Boolean(error);
    campo.classList.toggle('is-invalid', hayError);
    if (hayError) campo.setAttribute('aria-invalid', 'true');
    else campo.removeAttribute('aria-invalid');
    caja.textContent = hayError ? error.mensaje : '';
    const descripciones = (campo.getAttribute('aria-describedby') || '').split(' ')
      .filter(id => id !== '' && id !== caja.id);
    if (hayError) descripciones.push(caja.id);
    if (descripciones.length > 0) campo.setAttribute('aria-describedby', descripciones.join(' '));
    else campo.removeAttribute('aria-describedby');
  }

  function dibujarFila(persona, indice, errores) {
    const fila = filaDe(persona.id);
    const numero = indice + 1;
    fila.querySelector('.persona-titulo').textContent = `Persona ${numero}`;
    fila.querySelectorAll('.num-persona').forEach(span => { span.textContent = ` (persona ${numero})`; });
    fila.querySelector('.persona-quitar').setAttribute('aria-label', `Quitar persona ${numero}`);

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

  function dibujarAvisoPeriodo(periodo, fechaPago) {
    const aviso = $('aviso-periodo');
    aviso.hidden = periodo === null;
    if (periodo === null) return;
    aviso.textContent = Fmt.avisoPeriodo(periodo, config);
    aviso.className = 'alert mb-3 ' + (periodo === Calc.PERIODO.CON_DESCUENTO ? 'alert-info' : 'alert-warning');
    $('version-lista').textContent = 'lista ' + Calc.elegirLista(fechaPago, config).lista.version;
  }

  function dibujarResultado(resultado, errores) {
    $('resultado-ok').hidden = !resultado;
    $('resultado-pendiente').hidden = Boolean(resultado);
    if (!resultado) {
      dibujarPendiente(errores);
      return;
    }

    $('total').textContent = Fmt.pesos(resultado.total);
    $('plan').textContent = Fmt.textoPlan(resultado.cuotas);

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
    datos.textContent = `${linea.rol} · ${linea.edad} ${linea.edad === 1 ? 'año' : 'años'} · ${Fmt.textoCategoria(linea.categoria)}`;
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
  // Cambié de paquete (R17)
  // ---------------------------------------------------------------------------

  function dibujarCambio(entrada, periodo) {
    const disponible = periodo === Calc.PERIODO.CON_DESCUENTO;
    const noDisponible = $('cambio-no-disponible');
    noDisponible.hidden = disponible;
    $('cambio-formulario').hidden = !disponible;
    if (!disponible) {
      noDisponible.textContent = periodo === null
        ? 'Elegí una fecha de pago válida.'
        : `Para fechas de pago posteriores al ${Fmt.fecha(config.reglas.ultimoDiaConDescuento)} ` +
          'esta cuenta todavía no está disponible.';
      return;
    }

    const montoCuota = Fmt.leerEntero(estado.cambio.montoCuotaTexto);
    const totalPagado = Fmt.leerEntero(estado.cambio.totalPagadoTexto);
    const entradaCambio = { fechaPago: entrada.fechaPago, montoCuota, totalPagado, personas: entrada.personas };
    const errores = Calc.validarCambio(entradaCambio, config);

    // Un campo vacío no se marca en rojo: solo lo escrito que no sirve.
    const errorMonto = montoCuota === null ? null : errores.find(e => e.campo === 'montoCuota');
    const errorPagado = totalPagado === null ? null : errores.find(e => e.campo === 'totalPagado');
    marcarCampo($('monto-cuota'), $('monto-cuota-error'), errorMonto);
    marcarCampo($('total-pagado'), $('total-pagado-error'), errorPagado);

    const caja = $('resultado-cambio');
    const grupoConErrores = errores.some(e => e.campo !== 'montoCuota' && e.campo !== 'totalPagado');
    if (grupoConErrores) {
      caja.replaceChildren(parrafo('Primero completá el grupo de arriba.', 'small text-body-secondary mb-0'));
    } else if (montoCuota === null || totalPagado === null) {
      caja.replaceChildren(parrafo('Completá los dos campos para ver cuántas cuotas quedan.', 'small text-body-secondary mb-0'));
    } else if (errorMonto || errorPagado) {
      caja.replaceChildren();
    } else {
      dibujarResultadoCambio(caja, Calc.calcularCambio(entradaCambio, config));
    }
  }

  function dibujarResultadoCambio(caja, resultado) {
    const datos = document.createElement('dl');
    datos.className = 'row mb-0';
    agregarDato(datos, 'Nuevo total', Fmt.pesos(resultado.nuevoTotal));
    agregarDato(datos, 'Saldo', Fmt.pesos(Math.max(resultado.saldo, 0)));
    agregarDato(datos, 'Te quedan', resultado.cuotasRestantes.cantidad === 0
      ? 'No quedan cuotas por pagar.'
      : Fmt.textoPlan(resultado.cuotasRestantes));
    caja.replaceChildren(datos);
    if (resultado.saldo < 0) { // R18: la app no calcula devoluciones
      caja.appendChild(parrafo(`Pagaste ${Fmt.pesos(-resultado.saldo)} más que el nuevo total. ` +
        'Consultalo con los encargados de la conferencia.', 'alert alert-warning small mt-2 mb-0'));
    }
  }

  function agregarDato(lista, termino, valor) {
    const dt = document.createElement('dt');
    dt.className = 'col-5 fw-normal text-body-secondary';
    dt.textContent = termino;
    const dd = document.createElement('dd');
    dd.className = 'col-7 mb-1 fw-semibold';
    dd.textContent = valor;
    lista.append(dt, dd);
  }

  // ---------------------------------------------------------------------------
  // Anuncios para lectores de pantalla (aria-live="polite")
  // ---------------------------------------------------------------------------

  // Espera a que se deje de escribir para no anunciar cada tecla.
  function programarAnuncio(resultado) {
    clearTimeout(temporizadorAnuncio);
    if (!resultado) {
      ultimoAnuncio = '';
      return;
    }
    const texto = `Total a pagar: ${Fmt.pesos(resultado.total)}. ${Fmt.textoPlan(resultado.cuotas)}.`;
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
