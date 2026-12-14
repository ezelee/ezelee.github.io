/*
 * Formato y textos de la Calculadora de costos de la Conferencia 2027.
 *
 * Funciones puras: moneda, fechas, lectura de números y textos para la pantalla y el resumen.
 * Ver especificacion-tecnica.md, sección 6, y especificacion-tecnica-cambios-v1.1.md y -v1.2.md.
 *
 * Navegador: window.ConfeFormato. Node: module.exports.
 */
(function (raiz, fabrica) {
  'use strict';
  const modulo = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = modulo;
  } else {
    raiz.ConfeFormato = modulo;
  }
})(globalThis, function () {
  'use strict';

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const CATEGORIAS = { SinCargo: 'Sin cargo', Nino: 'Niño', Adulto: 'Adulto' };
  const ROLES = { Responsable: 'Responsable', Dependiente: 'Familiar a cargo' };
  const AVISO_AJUSTE_IPC = 'Las cuotas que se paguen después de la conferencia se ajustan por IPC.';

  // ---------------------------------------------------------------------------
  // Números y moneda
  // ---------------------------------------------------------------------------

  // 1234567 -> "1.234.567"
  function miles(numero) {
    const signo = numero < 0 ? '-' : '';
    return signo + String(Math.abs(Math.round(numero))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // 124200 -> "$ 124.200". Mismo texto que Intl.NumberFormat('es-AR', ARS, sin decimales),
  // pero con espacio común y sin depender del navegador.
  function pesos(numero) {
    return (numero < 0 ? '-$ ' : '$ ') + miles(Math.abs(numero));
  }

  // Lee lo que escribe la persona. Acepta "97200", "97.200" y "$ 97.200".
  // Devuelve null si está vacío y NaN si no es un entero.
  function leerEntero(texto) {
    const limpio = String(texto == null ? '' : texto).replace(/[\s$]/g, '');
    if (limpio === '') return null;
    const partes = /^(-?)(\d+|\d{1,3}(?:\.\d{3})+)$/.exec(limpio);
    return partes ? Number(partes[1] + partes[2].replace(/\./g, '')) : NaN;
  }

  function plural(cantidad, singular, varios) {
    return `${cantidad} ${cantidad === 1 ? singular : varios}`;
  }

  // ---------------------------------------------------------------------------
  // Fechas (texto "aaaa-mm-dd")
  // ---------------------------------------------------------------------------

  function partesFecha(iso) {
    const [anio, mes, dia] = iso.split('-');
    return { anio, mes, dia };
  }

  // "2027-01-20" -> "20/01/2027"
  function fecha(iso) {
    const f = partesFecha(iso);
    return `${f.dia}/${f.mes}/${f.anio}`;
  }

  // "2027-01-20" -> "20/01"
  function fechaCorta(iso) {
    const f = partesFecha(iso);
    return `${f.dia}/${f.mes}`;
  }

  function sumarDias(iso, dias) {
    const f = partesFecha(iso);
    return new Date(Date.UTC(Number(f.anio), Number(f.mes) - 1, Number(f.dia) + dias)).toISOString().slice(0, 10);
  }

  // Fecha de un instante en una zona horaria: (2027-01-21T02:59Z, Buenos Aires) -> "2027-01-20".
  function fechaEnZona(instante, zona) {
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(instante);
    const valor = tipo => partes.find(parte => parte.type === tipo).value;
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
  }

  // ("2027-01-21", "2027-01-24") -> "21 al 24 de enero" (o "... de enero de 2027" con año).
  function rangoEnPalabras(inicio, fin, conAnio) {
    const i = partesFecha(inicio);
    const f = partesFecha(fin);
    const mismoMes = i.mes === f.mes && i.anio === f.anio;
    const desde = mismoMes
      ? String(Number(i.dia))
      : `${Number(i.dia)} de ${MESES[Number(i.mes) - 1]}${conAnio && i.anio !== f.anio ? ` de ${i.anio}` : ''}`;
    return `${desde} al ${Number(f.dia)} de ${MESES[Number(f.mes) - 1]}${conAnio ? ` de ${f.anio}` : ''}`;
  }

  // ("2027-01-21", "2027-01-24") -> "21 al 24/01/2027"
  function rangoEnNumeros(inicio, fin) {
    const i = partesFecha(inicio);
    const f = partesFecha(fin);
    const desde = i.mes === f.mes && i.anio === f.anio ? i.dia : fecha(inicio);
    return `${desde} al ${fecha(fin)}`;
  }

  function fechasEvento(evento) {
    return rangoEnPalabras(evento.inicio, evento.fin, true);
  }

  // ---------------------------------------------------------------------------
  // Textos de la pantalla
  // ---------------------------------------------------------------------------

  function textoCategoria(categoria) {
    return CATEGORIAS[categoria] || categoria;
  }

  // "Dependiente" -> "Familiar a cargo" (cambio 5 de la v1.1). El valor interno no cambia.
  function textoRol(rol) {
    return ROLES[rol] || rol;
  }

  // C7 (v1.2): lo que carga cada atajo, debajo del nombre del botón.
  // ["Responsable", "Responsable", "Dependiente"] -> "2 responsables y 1 familiar a cargo".
  function textoComposicion(roles) {
    const responsables = roles.filter(rol => rol === 'Responsable').length;
    const familiares = roles.length - responsables;
    const partes = [];
    if (responsables > 0) partes.push(plural(responsables, 'responsable', 'responsables'));
    if (familiares > 0) partes.push(plural(familiares, 'familiar a cargo', 'familiares a cargo'));
    return unirConY(partes);
  }

  // R20 (v1.2): aviso en la fila de un familiar a cargo de 18 años o más.
  function avisoRolAdulto(config) {
    return `¿Es tu esposo o esposa? Tiene que ser Responsable para tener el ${config.reglas.porcentajeDescuento}% de descuento.`;
  }

  // R20 (v1.2): se suma al anuncio del total para lectores de pantalla. Los números empiezan en 1.
  function anuncioRevisarRol(numeros) {
    if (numeros.length === 0) return '';
    return numeros.length === 1
      ? `Revisá el rol de la persona ${numeros[0]}.`
      : `Revisá el rol de las personas ${unirConY(numeros.map(String))}.`;
  }

  function textoDias(dias) {
    return plural(dias, 'día', 'días');
  }

  function unirConY(partes) {
    if (partes.length <= 1) return partes.join('');
    return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
  }

  // Sección 6.2: "2 adultos y 2 niños, 4 días cada uno".
  function textoGrupo(lineas, config) {
    const paquetes = config.listas.find(lista => Array.isArray(lista.paquetes) && lista.paquetes.length > 0).paquetes;
    const diasDe = codigo => paquetes.find(paquete => paquete.codigo === codigo).dias;
    const pagan = lineas.filter(linea => linea.categoria !== 'SinCargo');
    const sinCargo = lineas.length - pagan.length;
    const adultos = pagan.filter(linea => linea.categoria === 'Adulto').length;
    const ninos = pagan.filter(linea => linea.categoria === 'Nino').length;

    let texto = '';
    if (new Set(pagan.map(linea => linea.paquete)).size === 1) {
      const conteo = [];
      if (adultos > 0) conteo.push(plural(adultos, 'adulto', 'adultos'));
      if (ninos > 0) conteo.push(plural(ninos, 'niño', 'niños'));
      texto = `${unirConY(conteo)}, ${textoDias(diasDe(pagan[0].paquete))}${pagan.length > 1 ? ' cada uno' : ''}`;
    } else if (pagan.length > 0) {
      const partes = [];
      [['Adulto', 'adulto', 'adultos'], ['Nino', 'niño', 'niños']].forEach(([categoria, singular, varios]) => {
        paquetes.forEach(paquete => {
          const cantidad = pagan.filter(linea => linea.categoria === categoria && linea.paquete === paquete.codigo).length;
          if (cantidad > 0) partes.push(`${plural(cantidad, singular, varios)} ${textoDias(paquete.dias)}`);
        });
      });
      texto = unirConY(partes);
    }

    if (sinCargo > 0) {
      const menores = `${plural(sinCargo, 'menor', 'menores')} de ${config.reglas.edadMinimaNino} años sin cargo`;
      texto = texto ? `${texto}; ${menores}` : menores;
    }
    return texto;
  }

  // Sección 8.1, punto 1, de analisis-funcional.md.
  function avisoPeriodo(periodo, config) {
    const { evento, reglas } = config;
    if (periodo === 'ConDescuento') {
      return `Pagando hasta el ${fecha(reglas.ultimoDiaConDescuento)} (inclusive), ` +
        `los grupos familiares tienen ${reglas.porcentajeDescuento}% de descuento.`;
    }
    if (periodo === 'ListaSinDescuento') {
      return `Del ${rangoEnNumeros(evento.inicio, evento.fin)} se paga el valor de lista, sin descuento.`;
    }
    return `Desde el ${fecha(sumarDias(evento.fin, 1))} se paga el valor de lista actualizado por inflación, sin descuento.`;
  }

  // Cambio 4 de la v1.1: aclaración del ajuste por IPC. Va debajo del aviso de período,
  // salvo después de la conferencia, donde ese aviso ya dice que la lista está actualizada.
  function avisoAjuste(periodo) {
    return periodo === 'ListaActualizada' ? '' : AVISO_AJUSTE_IPC;
  }

  // R12
  function avisoReferencia(version) {
    return `Los importes actualizados todavía no fueron anunciados. Se muestra el total con la lista ${version} como referencia.`;
  }

  // Sección 8.1, punto 6, de analisis-funcional.md.
  function textoComparacion(resultado) {
    return `Pagando después de la conferencia se pierde el descuento de ${pesos(resultado.descuento)} ` +
      'y se paga la lista actualizada.';
  }

  // ---------------------------------------------------------------------------
  // Resumen para WhatsApp (sección 6.3)
  // ---------------------------------------------------------------------------

  function lineaTotal(resultado, config) {
    const { evento, reglas } = config;
    const total = pesos(resultado.total);
    if (resultado.lista.esReferencia) return `Total de referencia (lista ${resultado.lista.version}): ${total}`;
    if (resultado.periodo === 'ConDescuento') {
      return `Total pagando hasta el ${fechaCorta(reglas.ultimoDiaConDescuento)}: ${total}`;
    }
    if (resultado.periodo === 'ListaSinDescuento') {
      return `Total pagando del ${fechaCorta(evento.inicio)} al ${fechaCorta(evento.fin)}: ${total}`;
    }
    return `Total pagando desde el ${fechaCorta(sumarDias(evento.fin, 1))}: ${total}`;
  }

  function resumen(resultado, config) {
    const evento = config.evento;
    const lineas = [
      `${evento.nombre} (${rangoEnPalabras(evento.inicio, evento.fin, false)})`,
      `Grupo: ${textoGrupo(resultado.lineas, config)}`,
      lineaTotal(resultado, config)
    ];
    if (resultado.lista.esReferencia) lineas.push('Los importes actualizados todavía no fueron anunciados.');
    lineas.push(`Los pagos son en ${evento.formaDePago}.`);
    return lineas.join('\n');
  }

  function enlaceWhatsApp(texto) {
    return 'https://wa.me/?text=' + encodeURIComponent(texto);
  }

  return {
    miles,
    pesos,
    leerEntero,
    fecha,
    fechaCorta,
    sumarDias,
    fechaEnZona,
    fechasEvento,
    textoCategoria,
    textoRol,
    textoComposicion,
    avisoRolAdulto,
    anuncioRevisarRol,
    textoDias,
    textoGrupo,
    avisoPeriodo,
    avisoAjuste,
    avisoReferencia,
    textoComparacion,
    resumen,
    enlaceWhatsApp
  };
});
