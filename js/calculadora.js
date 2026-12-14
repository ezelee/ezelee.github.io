/*
 * Motor de cálculo de la Calculadora de costos de la Conferencia 2027.
 *
 * Funciones puras: no leen el reloj, el DOM ni variables globales; todo entra por parámetro.
 * Implementa las reglas R1 a R12 de analisis-funcional.md, con los cambios de
 * analisis-funcional-cambios-v1.1.md y -v1.2.md (especificacion-tecnica.md, sección 5, y
 * especificacion-tecnica-cambios-v1.1.md y -v1.2.md). Desde la v1.1 no calcula cuotas.
 *
 * Navegador: window.ConfeCalculadora. Node: module.exports.
 */
(function (raiz, fabrica) {
  'use strict';
  const modulo = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = modulo;
  } else {
    raiz.ConfeCalculadora = modulo;
  }
})(globalThis, function () {
  'use strict';

  // Valores internos. En pantalla, "Dependiente" se muestra como "Familiar a cargo" (formato.js, textoRol).
  const ROL = Object.freeze({ RESPONSABLE: 'Responsable', DEPENDIENTE: 'Dependiente' });
  const CATEGORIA = Object.freeze({ SIN_CARGO: 'SinCargo', NINO: 'Nino', ADULTO: 'Adulto' });
  const PERIODO = Object.freeze({
    CON_DESCUENTO: 'ConDescuento',
    LISTA_SIN_DESCUENTO: 'ListaSinDescuento',
    LISTA_ACTUALIZADA: 'ListaActualizada'
  });

  // Atajos de la pantalla (v1.2, C7): roles de las filas que carga cada botón, con las edades vacías.
  const ATAJOS = Object.freeze({
    sola: Object.freeze([ROL.RESPONSABLE]),
    matrimonio: Object.freeze([ROL.RESPONSABLE, ROL.RESPONSABLE]),
    matrimonioConHijos: Object.freeze([ROL.RESPONSABLE, ROL.RESPONSABLE, ROL.DEPENDIENTE]),
    adultoConNino: Object.freeze([ROL.RESPONSABLE, ROL.DEPENDIENTE])
  });

  // ---------------------------------------------------------------------------
  // Fechas: siempre texto "aaaa-mm-dd", comparadas como texto (sin zona horaria).
  // ---------------------------------------------------------------------------

  function esFechaISO(texto) {
    const partes = typeof texto === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto) : null;
    if (!partes) return false;
    const anio = Number(partes[1]);
    const mes = Number(partes[2]);
    const dia = Number(partes[3]);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));
    return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
  }

  // R1 y 7.2: años cumplidos a la fecha de corte. Da negativo si nace después del corte.
  function edadAl(nacimiento, fechaCorte) {
    const [anioNac, mesNac, diaNac] = nacimiento.split('-').map(Number);
    const [anioCorte, mesCorte, diaCorte] = fechaCorte.split('-').map(Number);
    let edad = anioCorte - anioNac;
    if (mesCorte < mesNac || (mesCorte === mesNac && diaCorte < diaNac)) edad -= 1;
    return edad;
  }

  // R2
  function categoriaPorEdad(edad, reglas) {
    if (edad < reglas.edadMinimaNino) return CATEGORIA.SIN_CARGO;
    if (edad <= reglas.edadMaximaNino) return CATEGORIA.NINO;
    return CATEGORIA.ADULTO;
  }

  // Sección 4.3
  function periodoDePago(fechaPago, config) {
    if (fechaPago <= config.reglas.ultimoDiaConDescuento) return PERIODO.CON_DESCUENTO;
    if (fechaPago <= config.evento.fin) return PERIODO.LISTA_SIN_DESCUENTO;
    return PERIODO.LISTA_ACTUALIZADA;
  }

  // ---------------------------------------------------------------------------
  // Listas de precios (sección 9 y R12)
  // ---------------------------------------------------------------------------

  function tienePaquetes(lista) {
    return Array.isArray(lista.paquetes) && lista.paquetes.length > 0;
  }

  function listaContiene(lista, fecha) {
    return (!lista.aplicaDesde || lista.aplicaDesde <= fecha) && (!lista.aplicaHasta || fecha <= lista.aplicaHasta);
  }

  // Devuelve la lista vigente en la fecha. Si no hay o todavía no tiene paquetes, devuelve como
  // referencia la última lista con paquetes que empieza antes de esa fecha (R12).
  function elegirLista(fechaPago, config) {
    const vigente = config.listas.find(lista => listaContiene(lista, fechaPago));
    if (vigente && tienePaquetes(vigente)) return { lista: vigente, esReferencia: false };
    const anteriores = config.listas.filter(lista =>
      tienePaquetes(lista) && (!lista.aplicaDesde || lista.aplicaDesde <= fechaPago));
    const referencia = anteriores[anteriores.length - 1] || config.listas.find(tienePaquetes);
    return { lista: referencia, esReferencia: true };
  }

  // Todas las listas con paquetes usan los mismos códigos, nombres y días (lo exige validarConfig).
  function paquetesDisponibles(config) {
    return config.listas.find(tienePaquetes).paquetes;
  }

  function buscarPaquete(paquetes, codigo) {
    return paquetes.find(paquete => paquete.codigo === codigo) || null;
  }

  // ---------------------------------------------------------------------------
  // Validaciones (sección 5.3 funcional). V7, V9 y V10 se retiraron en la v1.1 junto con las cuotas.
  // ---------------------------------------------------------------------------

  function error(codigo, mensaje, campo, indice) {
    return { codigo, mensaje, campo, indice: indice === undefined ? null : indice };
  }

  function esEnteroEntre(valor, minimo, maximo) {
    return Number.isInteger(valor) && valor >= minimo && valor <= maximo;
  }

  function validarPersonas(personas, config) {
    const reglas = config.reglas;
    if (!Array.isArray(personas) || personas.length === 0) {
      return [error('V1', 'Falta agregar al menos una persona.', 'personas')];
    }
    const errores = [];
    const responsables = personas.filter(persona => persona.rol === ROL.RESPONSABLE).length;
    if (responsables === 0) {
      errores.push(error('V2', 'El grupo necesita al menos un responsable.', 'personas'));
    }
    if (responsables > reglas.maximoResponsables) {
      errores.push(error('V3', `Un grupo puede tener hasta ${reglas.maximoResponsables} responsables. ` +
        'Las demás personas se agregan como familiares a cargo.', 'personas'));
    }
    const paquetes = paquetesDisponibles(config);
    personas.forEach((persona, indice) => {
      if (!esEnteroEntre(persona.edad, 0, reglas.edadMaxima)) {
        errores.push(error('V5', `La edad debe ser un número entre 0 y ${reglas.edadMaxima}.`, 'edad', indice));
        return;
      }
      if (persona.rol === ROL.RESPONSABLE && persona.edad < reglas.edadMinimaResponsable) {
        errores.push(error('V4', `El responsable debe tener ${reglas.edadMinimaResponsable} años o más.`, 'edad', indice));
      }
      if (persona.edad >= reglas.edadMinimaNino && !buscarPaquete(paquetes, persona.paquete)) {
        errores.push(error('V6', 'Falta elegir los días de esta persona.', 'paquete', indice));
      }
    });
    return errores;
  }

  function validarFechaPago(fechaPago) {
    return esFechaISO(fechaPago) ? [] : [error('V8', 'La fecha de pago no es válida.', 'fechaPago')];
  }

  // V1 a V6 y V8.
  function validarCalculo(entrada, config) {
    return validarPersonas(entrada.personas, config).concat(validarFechaPago(entrada.fechaPago));
  }

  // R20 (v1.2): familiares a cargo de 18 años o más cuando el grupo tiene menos de 2 responsables.
  // Casi siempre es el cónyuge cargado con el rol equivocado, que pierde el descuento (R7).
  // Es un aviso, no un error: también puede ser un hijo mayor, así que no frena el cálculo.
  // Devuelve las posiciones (desde 0) de esas personas.
  function posiblesConyuges(personas, config) {
    const reglas = config.reglas;
    const responsables = personas.filter(persona => persona.rol === ROL.RESPONSABLE).length;
    if (responsables >= reglas.maximoResponsables) return [];
    return personas.reduce((indices, persona, indice) => {
      if (persona.rol === ROL.DEPENDIENTE &&
        esEnteroEntre(persona.edad, reglas.edadMinimaResponsable, reglas.edadMaxima)) indices.push(indice);
      return indices;
    }, []);
  }

  function exigirSinErrores(errores) {
    if (errores.length > 0) {
      throw new Error('Entrada inválida: ' + errores.map(e => e.codigo).join(', '));
    }
  }

  // ---------------------------------------------------------------------------
  // Cálculo (sección 6 funcional)
  // ---------------------------------------------------------------------------

  function sumar(lineas, campo) {
    return lineas.reduce((total, linea) => total + linea[campo], 0);
  }

  // R1 a R12. Lanza Error si la entrada no pasa validarCalculo.
  function calcular(entrada, config) {
    exigirSinErrores(validarCalculo(entrada, config));
    const { personas, fechaPago } = entrada;
    const reglas = config.reglas;
    const responsables = personas.filter(persona => persona.rol === ROL.RESPONSABLE).length;
    const dependientes = personas.length - responsables;
    const esGrupoFamiliar = responsables >= 2 || (responsables === 1 && dependientes >= 1); // R6

    const periodo = periodoDePago(fechaPago, config);
    const { lista, esReferencia } = elegirLista(fechaPago, config);
    const aplicaDescuento = esGrupoFamiliar && periodo === PERIODO.CON_DESCUENTO; // R8

    const lineas = personas.map(persona => {
      const categoria = categoriaPorEdad(persona.edad, reglas);
      let paquete = null;
      let precioLista = 0; // R3
      if (categoria !== CATEGORIA.SIN_CARGO) {
        const elegido = buscarPaquete(lista.paquetes, persona.paquete);
        paquete = elegido.codigo;
        precioLista = categoria === CATEGORIA.NINO ? elegido.nino : elegido.adulto;
      }
      const entraEnBaseDescuento = esGrupoFamiliar && categoria !== CATEGORIA.SIN_CARGO &&
        (persona.rol === ROL.RESPONSABLE || categoria === CATEGORIA.NINO); // R7
      const descuento = aplicaDescuento && entraEnBaseDescuento
        ? Math.round(precioLista * reglas.porcentajeDescuento / 100)
        : 0;
      return {
        rol: persona.rol,
        edad: persona.edad,
        categoria,
        paquete,
        precioLista,
        entraEnBaseDescuento,
        descuento,
        precioFinal: precioLista - descuento
      };
    });

    const totalLista = sumar(lineas, 'precioLista');
    const descuento = sumar(lineas, 'descuento');
    return {
      periodo,
      esGrupoFamiliar,
      lista: { version: lista.version, esReferencia },
      lineas,
      totalLista,
      descuento,
      total: totalLista - descuento // R9
    };
  }

  // ---------------------------------------------------------------------------
  // Configuración (sección 9). Lanza Error con todos los problemas encontrados.
  // ---------------------------------------------------------------------------

  function validarConfig(config) {
    const problemas = [];
    const exigir = (condicion, mensaje) => { if (!condicion) problemas.push(mensaje); };
    const esEnteroNoNegativo = valor => Number.isInteger(valor) && valor >= 0;

    if (!config || !config.evento || !config.reglas || !Array.isArray(config.listas)) {
      throw new Error('faltan "evento", "reglas" o "listas".');
    }
    const { evento, reglas, listas } = config;

    exigir(typeof evento.nombre === 'string' && evento.nombre !== '', 'falta evento.nombre.');
    ['inicio', 'fin'].forEach(clave =>
      exigir(esFechaISO(evento[clave]), `evento.${clave} no es una fecha aaaa-mm-dd.`));
    exigir(typeof evento.zonaHoraria === 'string' && evento.zonaHoraria !== '', 'falta evento.zonaHoraria.');
    exigir(typeof evento.formaDePago === 'string' && evento.formaDePago !== '', 'falta evento.formaDePago.');

    ['fechaCorteEdad', 'ultimoDiaConDescuento'].forEach(clave =>
      exigir(esFechaISO(reglas[clave]), `reglas.${clave} no es una fecha aaaa-mm-dd.`));
    exigir(typeof reglas.porcentajeDescuento === 'number' && reglas.porcentajeDescuento >= 0 &&
      reglas.porcentajeDescuento <= 100, 'reglas.porcentajeDescuento tiene que estar entre 0 y 100.');
    ['edadMinimaNino', 'edadMaximaNino', 'edadMinimaResponsable', 'edadMaxima', 'maximoResponsables']
      .forEach(clave => exigir(esEnteroNoNegativo(reglas[clave]), `reglas.${clave} tiene que ser un entero de 0 en adelante.`));

    const conPaquetes = listas.filter(lista => lista && tienePaquetes(lista));
    exigir(conPaquetes.length > 0, 'ninguna lista tiene paquetes.');
    const firma = lista => lista.paquetes.map(p => `${p.codigo}|${p.nombre}|${p.dias}`).join(',');
    const firmaBase = conPaquetes.length > 0 ? firma(conPaquetes[0]) : '';
    const codigosBase = conPaquetes.length > 0 ? conPaquetes[0].paquetes.map(p => p.codigo).join(', ') : '';

    listas.forEach((lista, indice) => {
      const nombre = lista && lista.version ? `lista ${lista.version}` : `listas[${indice}]`;
      if (!lista) { problemas.push(`${nombre} está vacía.`); return; }
      exigir(typeof lista.version === 'string' && lista.version !== '', `${nombre}: falta "version".`);
      exigir(Array.isArray(lista.paquetes), `${nombre}: falta "paquetes" (puede ser [] si todavía no se anunció).`);
      ['aplicaDesde', 'aplicaHasta'].forEach(clave =>
        exigir(lista[clave] == null || esFechaISO(lista[clave]), `${nombre}: ${clave} no es una fecha aaaa-mm-dd.`));
      if (!tienePaquetes(lista)) return;
      exigir(firma(lista) === firmaBase,
        `${nombre}: los paquetes tienen que ser ${codigosBase}, en ese orden y con los mismos nombres y días.`);
      lista.paquetes.forEach(paquete => {
        ['noches', 'dias', 'adulto', 'nino'].forEach(clave => exigir(esEnteroNoNegativo(paquete[clave]),
          `${nombre}, ${paquete.codigo}: "${clave}" tiene que ser un entero de 0 en adelante (sin puntos).`));
      });
    });

    if (problemas.length > 0) throw new Error(problemas.join(' '));
  }

  return {
    ROL,
    CATEGORIA,
    PERIODO,
    ATAJOS,
    esFechaISO,
    edadAl,
    categoriaPorEdad,
    periodoDePago,
    elegirLista,
    paquetesDisponibles,
    validarConfig,
    validarCalculo,
    posiblesConyuges,
    calcular
  };
});
