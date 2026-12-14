/*
 * Pruebas de la Calculadora de cuotas de la Conferencia 2027.
 * Casos de la sección 7 de analisis-funcional.md, validaciones y textos (especificacion-tecnica.md, sección 9).
 *
 * Navegador: abrir tests/index.html.
 * Node 18 o superior: node tests/pruebas.js   (sale con código 1 si alguna falla)
 */
(function (raiz, fabrica) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    const pruebas = fabrica(require('../js/calculadora.js'), require('../js/formato.js'), require('../js/config.js'));
    module.exports = pruebas;
    if (require.main === module) pruebas.imprimirEnConsola();
  } else {
    raiz.ConfePruebas = fabrica(raiz.ConfeCalculadora, raiz.ConfeFormato, raiz.ConfeConfig);
  }
})(globalThis, function (Calc, Fmt, configPublicada) {
  'use strict';

  // Datos fijos de la sección 9.1 de analisis-funcional.md (lista v1, v2 sin anunciar).
  // Las pruebas de reglas usan esta copia para que sigan valiendo cuando se cargue la lista v2
  // en js/config.js. La configuración publicada solo se valida (grupo "Configuración").
  const config = {
    evento: { nombre: 'Conferencia 2027', inicio: '2027-01-21', fin: '2027-01-24',
      zonaHoraria: 'America/Argentina/Buenos_Aires', formaDePago: 'efectivo' },
    reglas: { fechaCorteEdad: '2027-01-21', ultimoDiaConDescuento: '2027-01-20', porcentajeDescuento: 10,
      edadMinimaNino: 3, edadMaximaNino: 12, edadMinimaResponsable: 18, edadMaxima: 110, maximoResponsables: 2, topeCuotas: 60 },
    listas: [
      { version: 'v1', aplicaHasta: '2027-01-24', paquetes: [
        { codigo: 'D4', nombre: '4 días (tres noches)', noches: 3, dias: 4, adulto: 230000, nino: 115000 },
        { codigo: 'D3', nombre: '3 días (dos noches)', noches: 2, dias: 3, adulto: 180000, nino: 90000 },
        { codigo: 'D2', nombre: '2 días (una noche)', noches: 1, dias: 2, adulto: 130000, nino: 65000 },
        { codigo: 'D1', nombre: '1 día (retiro en el día)', noches: 0, dias: 1, adulto: 65000, nino: 32500 }
      ] },
      { version: 'v2', aplicaDesde: '2027-01-25', paquetes: [] }
    ]
  };

  const casos = [];
  const prueba = (grupo, nombre, fn) => casos.push({ grupo, nombre, fn });

  // ---------------------------------------------------------------------------
  // Ayudas
  // ---------------------------------------------------------------------------

  function iguales(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const claves = Object.keys(a);
    return claves.length === Object.keys(b).length && claves.every(clave => iguales(a[clave], b[clave]));
  }

  function esperar(obtenido, esperado) {
    if (!iguales(obtenido, esperado)) {
      throw new Error(`se esperaba ${JSON.stringify(esperado)} y se obtuvo ${JSON.stringify(obtenido)}`);
    }
  }

  function esperarError(fn) {
    try { fn(); } catch (e) { return; }
    throw new Error('se esperaba un error y no hubo');
  }

  function copiar(objeto) {
    return JSON.parse(JSON.stringify(objeto));
  }

  // "Resp 40/D4; Dep 2/-" -> personas, igual que la notación de la sección 7.1.
  function grupo(texto) {
    return texto.split(';').map(parte => {
      const m = /^\s*(Resp|Dep)\s+(\d+)\/(D\d|-)\s*$/.exec(parte);
      if (!m) throw new Error('Composición mal escrita: ' + parte);
      return { rol: m[1] === 'Resp' ? 'Responsable' : 'Dependiente', edad: Number(m[2]), paquete: m[3] === '-' ? null : m[3] };
    });
  }

  function calcular(fechaPago, composicion, cuotas, conf) {
    return Calc.calcular({ fechaPago, cuotas: cuotas || 1, personas: grupo(composicion) }, conf || config);
  }

  function codigos(errores) {
    return errores.map(e => e.codigo);
  }

  const HOY = '2026-12-15';
  const CP04 = 'Resp 40/D4; Resp 38/D4; Dep 8/D4; Dep 10/D4';

  // Configuración de prueba con una lista v2 cargada (v1 + 10%).
  const configConV2 = copiar(config);
  configConV2.listas[1].paquetes = configConV2.listas[0].paquetes.map(p =>
    Object.assign({}, p, { adulto: Math.round(p.adulto * 1.1), nino: Math.round(p.nino * 1.1) }));

  // ---------------------------------------------------------------------------
  // 7.1 Total y descuento
  // ---------------------------------------------------------------------------

  [
    ['CP-01', HOY, 'Resp 40/D4', 230000, 0, 230000],
    ['CP-02', HOY, 'Resp 30/D1', 65000, 0, 65000],
    ['CP-03', HOY, 'Resp 45/D4; Resp 43/D4', 460000, 46000, 414000],
    ['CP-04', HOY, CP04, 690000, 69000, 621000],
    ['CP-05', HOY, 'Resp 45/D4; Resp 43/D4; Dep 15/D4', 690000, 46000, 644000],
    ['CP-06', HOY, 'Resp 48/D4; Resp 46/D4; Dep 14/D4; Dep 17/D4', 920000, 46000, 874000],
    ['CP-07', HOY, 'Resp 40/D4; Dep 8/D4', 345000, 34500, 310500],
    ['CP-08', HOY, 'Resp 41/D2; Resp 39/D4; Dep 10/D3; Dep 15/D4; Dep 2/-', 680000, 45000, 635000],
    ['CP-09', HOY, 'Resp 68/D3; Dep 5/D3; Dep 14/D3', 450000, 27000, 423000],
    ['CP-10', HOY, 'Resp 35/D4; Dep 2/-', 230000, 23000, 207000],
    ['CP-11', HOY, 'Resp 40/D4; Dep 15/D4', 460000, 23000, 437000],
    ['CP-12', '2027-01-20', CP04, 690000, 69000, 621000],
    ['CP-13', '2027-01-21', CP04, 690000, 0, 690000],
    ['CP-14', '2027-01-25', CP04, 690000, 0, 690000],
    ['CP-15', HOY, 'Resp 36/D1; Resp 34/D1', 130000, 13000, 117000]
  ].forEach(([id, fechaPago, composicion, lista, descuento, total]) => {
    prueba('7.1 Total y descuento', `${id}: ${composicion} (${fechaPago})`, () => {
      const r = calcular(fechaPago, composicion);
      esperar([r.totalLista, r.descuento, r.total], [lista, descuento, total]);
    });
  });

  prueba('7.1 Total y descuento', 'CP-04: salida completa igual a la sección 5.1', () => {
    const r = calcular(HOY, CP04, 5);
    const linea = (rol, edad, categoria, precioLista, descuento) =>
      ({ rol, edad, categoria, paquete: 'D4', precioLista, entraEnBaseDescuento: true, descuento, precioFinal: precioLista - descuento });
    esperar(r, {
      periodo: 'ConDescuento',
      esGrupoFamiliar: true,
      lista: { version: 'v1', esReferencia: false },
      lineas: [
        linea('Responsable', 40, 'Adulto', 230000, 23000),
        linea('Responsable', 38, 'Adulto', 230000, 23000),
        linea('Dependiente', 8, 'Nino', 115000, 11500),
        linea('Dependiente', 10, 'Nino', 115000, 11500)
      ],
      totalLista: 690000,
      descuento: 69000,
      total: 621000,
      cuotas: { cantidad: 5, montoCuota: 124200, ultimaCuota: 124200 }
    });
  });

  prueba('7.1 Total y descuento', 'CP-08: el bebé no tiene paquete y el de 15 queda fuera de la base', () => {
    const r = calcular(HOY, 'Resp 41/D2; Resp 39/D4; Dep 10/D3; Dep 15/D4; Dep 2/-');
    esperar(r.lineas.map(l => [l.categoria, l.paquete, l.entraEnBaseDescuento, l.precioFinal]), [
      ['Adulto', 'D2', true, 117000],
      ['Adulto', 'D4', true, 207000],
      ['Nino', 'D3', true, 81000],
      ['Adulto', 'D4', false, 230000],
      ['SinCargo', null, false, 0]
    ]);
  });

  prueba('7.1 Total y descuento', 'Menor de 3 con paquete elegido: igual no paga y no muestra paquete', () => {
    const r = Calc.calcular({ fechaPago: HOY, cuotas: 1, personas: [
      { rol: 'Responsable', edad: 35, paquete: 'D4' }, { rol: 'Dependiente', edad: 2, paquete: 'D4' }] }, config);
    esperar([r.lineas[1].paquete, r.lineas[1].precioLista, r.total], [null, 0, 207000]);
  });

  prueba('7.1 Total y descuento', 'CP-01: persona sola no es grupo familiar', () => {
    const r = calcular(HOY, 'Resp 40/D4');
    esperar([r.esGrupoFamiliar, r.lineas[0].entraEnBaseDescuento], [false, false]);
  });

  prueba('7.1 Total y descuento', 'CP-14: después de la conferencia sin lista v2 usa v1 de referencia', () => {
    const r = calcular('2027-01-25', CP04);
    esperar([r.periodo, r.lista], ['ListaActualizada', { version: 'v1', esReferencia: true }]);
  });

  // ---------------------------------------------------------------------------
  // 7.2 Edad al 21/01/2027
  // ---------------------------------------------------------------------------

  [
    ['2014-01-21', 13, 'Adulto'],
    ['2014-01-22', 12, 'Nino'],
    ['2024-01-21', 3, 'Nino'],
    ['2024-01-22', 2, 'SinCargo']
  ].forEach(([nacimiento, edad, categoria]) => {
    prueba('7.2 Edad al corte', `Nacimiento ${nacimiento} -> ${edad} (${categoria})`, () => {
      const obtenida = Calc.edadAl(nacimiento, config.reglas.fechaCorteEdad);
      esperar([obtenida, Calc.categoriaPorEdad(obtenida, config.reglas)], [edad, categoria]);
    });
  });

  prueba('7.2 Edad al corte', 'Nacido el mismo día del corte tiene 0 y después del corte da negativo', () => {
    esperar([Calc.edadAl('2027-01-21', '2027-01-21'), Calc.edadAl('2027-01-22', '2027-01-21')], [0, -1]);
  });

  // ---------------------------------------------------------------------------
  // 7.3 Plan de cuotas
  // ---------------------------------------------------------------------------

  [
    [621000, 5, 124200, 124200, '5 cuotas de $ 124.200'],
    [644000, 3, 214666, 214668, '2 cuotas de $ 214.666 y una última de $ 214.668'],
    [414000, 1, 414000, 414000, '1 cuota de $ 414.000'],
    [310500, 4, 77625, 77625, '4 cuotas de $ 77.625'],
    [874000, 7, 124857, 124858, '6 cuotas de $ 124.857 y una última de $ 124.858']
  ].forEach(([total, cantidad, monto, ultima, texto]) => {
    prueba('7.3 Plan de cuotas', `${total} en ${cantidad} -> ${texto}`, () => {
      const plan = Calc.planDeCuotas(total, cantidad);
      esperar(plan, { cantidad, montoCuota: monto, ultimaCuota: ultima });
      esperar(Fmt.textoPlan(plan), texto);
    });
  });

  // ---------------------------------------------------------------------------
  // 7.4 Cambio de paquete
  // ---------------------------------------------------------------------------

  prueba('7.4 Cambio de paquete', 'Total inicial a 3 días: 486.000 en 5 cuotas de 97.200', () => {
    const r = calcular(HOY, 'Resp 40/D3; Resp 38/D3; Dep 8/D3; Dep 10/D3', 5);
    esperar([r.total, r.cuotas.montoCuota], [486000, 97200]);
  });

  prueba('7.4 Cambio de paquete', 'Todos a 4 días tras pagar 194.400: saldo 426.600, 4 de 97.200 y una de 37.800', () => {
    const r = Calc.calcularCambio({ fechaPago: HOY, montoCuota: 97200, totalPagado: 194400, personas: grupo(CP04) }, config);
    esperar(r, { nuevoTotal: 621000, saldo: 426600, cuotasRestantes: { cantidad: 5, montoCuota: 97200, ultimaCuota: 37800 } });
    esperar(Fmt.textoPlan(r.cuotasRestantes), '4 cuotas de $ 97.200 y una última de $ 37.800');
  });

  prueba('7.4 Cambio de paquete', 'Sin cambio quedaban 3 cuotas de 97.200', () => {
    esperar(Calc.cuotasRestantes(486000, 194400, 97200), { cantidad: 3, montoCuota: 97200, ultimaCuota: 97200 });
  });

  prueba('7.4 Cambio de paquete', 'Saldo 0 y saldo negativo: no quedan cuotas', () => {
    esperar(Calc.cuotasRestantes(500000, 500000, 100000), { cantidad: 0, montoCuota: 100000, ultimaCuota: 0 });
    esperar(Calc.cuotasRestantes(400000, 500000, 100000), { cantidad: 0, montoCuota: 100000, ultimaCuota: 0 });
    esperar(Fmt.textoPlan({ cantidad: 0, montoCuota: 100000, ultimaCuota: 0 }), 'No quedan cuotas');
  });

  prueba('7.4 Cambio de paquete', 'Saldo menor que la cuota: "1 cuota de $ 37.800"', () => {
    const plan = Calc.cuotasRestantes(232200, 194400, 97200);
    esperar(plan, { cantidad: 1, montoCuota: 97200, ultimaCuota: 37800 });
    esperar(Fmt.textoPlan(plan), '1 cuota de $ 37.800');
  });

  // ---------------------------------------------------------------------------
  // Períodos y listas
  // ---------------------------------------------------------------------------

  [
    ['2026-12-15', 'ConDescuento'],
    ['2027-01-20', 'ConDescuento'],
    ['2027-01-21', 'ListaSinDescuento'],
    ['2027-01-24', 'ListaSinDescuento'],
    ['2027-01-25', 'ListaActualizada']
  ].forEach(([fechaPago, periodo]) => {
    prueba('Períodos', `${fechaPago} -> ${periodo}`, () => esperar(Calc.periodoDePago(fechaPago, config), periodo));
  });

  prueba('Listas', 'Antes de la conferencia: v1 vigente', () => {
    const { lista, esReferencia } = Calc.elegirLista(HOY, config);
    esperar([lista.version, esReferencia], ['v1', false]);
  });

  prueba('Listas', 'Con lista v2 cargada: CP-04 el 25/01 usa v2 sin descuento', () => {
    const r = calcular('2027-01-25', CP04, 1, configConV2);
    esperar([r.lista, r.descuento, r.total], [{ version: 'v2', esReferencia: false }, 0, 759000]);
  });

  prueba('Listas', 'Con lista v2 cargada: el 24/01 sigue usando v1', () => {
    esperar(calcular('2027-01-24', CP04, 1, configConV2).total, 690000);
  });

  // ---------------------------------------------------------------------------
  // Validaciones (5.3)
  // ---------------------------------------------------------------------------

  const entradaValida = () => ({ fechaPago: HOY, cuotas: 1, personas: grupo(CP04) });
  const conPersonas = texto => Object.assign(entradaValida(), { personas: texto ? grupo(texto) : [] });

  prueba('Validaciones', 'Entrada válida: sin errores', () => esperar(Calc.validarCalculo(entradaValida(), config), []));
  prueba('Validaciones', 'V1: sin personas', () => esperar(codigos(Calc.validarCalculo(conPersonas(''), config)), ['V1']));
  prueba('Validaciones', 'V2: sin responsables', () => esperar(codigos(Calc.validarCalculo(conPersonas('Dep 40/D4'), config)), ['V2']));
  prueba('Validaciones', 'V3: tres responsables', () => {
    esperar(codigos(Calc.validarCalculo(conPersonas('Resp 40/D4; Resp 38/D4; Resp 70/D4'), config)), ['V3']);
  });
  prueba('Validaciones', 'V4: responsable de 17', () => {
    const errores = Calc.validarCalculo(conPersonas('Resp 17/D4; Dep 5/D4'), config);
    esperar(errores, [{ codigo: 'V4', mensaje: 'El responsable debe tener 18 años o más.', campo: 'edad', indice: 0 }]);
  });
  prueba('Validaciones', 'V5: edad vacía, no entera o fuera de 0 a 110', () => {
    [null, NaN, -1, 111, 2.5].forEach(edad => {
      const entrada = entradaValida();
      entrada.personas[2].edad = edad;
      esperar(Calc.validarCalculo(entrada, config),
        [{ codigo: 'V5', mensaje: 'La edad debe ser un número entre 0 y 110.', campo: 'edad', indice: 2 }]);
    });
  });
  prueba('Validaciones', 'V6: edad de 3 o más sin paquete o con un código que no existe', () => {
    [null, 'D9'].forEach(paquete => {
      const entrada = entradaValida();
      entrada.personas[3].paquete = paquete;
      esperar(codigos(Calc.validarCalculo(entrada, config)), ['V6']);
    });
  });
  prueba('Validaciones', 'V6: menor de 3 sin paquete no es error', () => {
    esperar(Calc.validarCalculo(conPersonas('Resp 35/D4; Dep 2/-'), config), []);
  });
  prueba('Validaciones', 'V7: cuotas 0, 61, 1,5 o vacía; 60 es válido', () => {
    [0, 61, 1.5, null, NaN].forEach(cuotas => {
      esperar(codigos(Calc.validarCalculo(Object.assign(entradaValida(), { cuotas }), config)), ['V7']);
    });
    esperar(Calc.validarCalculo(Object.assign(entradaValida(), { cuotas: 60 }), config), []);
  });
  prueba('Validaciones', 'V8: fecha de pago inválida', () => {
    ['2026-02-30', '', '15/12/2026', undefined].forEach(fechaPago => {
      esperar(codigos(Calc.validarCalculo(Object.assign(entradaValida(), { fechaPago }), config)), ['V8']);
    });
  });
  prueba('Validaciones', 'V9 y V10: cuota menor o igual a 0 y total pagado negativo o vacío', () => {
    const base = { fechaPago: HOY, personas: grupo(CP04) };
    esperar(codigos(Calc.validarCambio(Object.assign({}, base, { montoCuota: 0, totalPagado: -1 }), config)), ['V9', 'V10']);
    esperar(codigos(Calc.validarCambio(Object.assign({}, base, { montoCuota: null, totalPagado: null }), config)), ['V9', 'V10']);
    esperar(Calc.validarCambio(Object.assign({}, base, { montoCuota: 97200, totalPagado: 0 }), config), []);
  });
  prueba('Validaciones', 'calcular y calcularCambio rechazan una entrada inválida', () => {
    esperarError(() => Calc.calcular(conPersonas(''), config));
    esperarError(() => Calc.calcularCambio({ fechaPago: HOY, personas: grupo(CP04), montoCuota: 0, totalPagado: 0 }, config));
  });

  prueba('Configuración', 'La configuración publicada (js/config.js) es válida', () => Calc.validarConfig(configPublicada));
  prueba('Configuración', 'Los datos fijos de las pruebas son válidos', () => Calc.validarConfig(config));
  prueba('Configuración', 'Precio escrito como texto: error', () => {
    const rota = copiar(config);
    rota.listas[0].paquetes[0].adulto = '230.000';
    esperarError(() => Calc.validarConfig(rota));
  });
  prueba('Configuración', 'Lista v2 con otros códigos: error', () => {
    const rota = copiar(configConV2);
    rota.listas[1].paquetes[0].codigo = 'X4';
    esperarError(() => Calc.validarConfig(rota));
  });
  prueba('Configuración', 'Sin ninguna lista con paquetes: error', () => {
    const rota = copiar(config);
    rota.listas[0].paquetes = [];
    esperarError(() => Calc.validarConfig(rota));
  });

  // ---------------------------------------------------------------------------
  // Formato y textos
  // ---------------------------------------------------------------------------

  prueba('Formato', 'pesos y miles', () => {
    esperar([Fmt.pesos(124200), Fmt.pesos(0), Fmt.pesos(-5000), Fmt.miles(1234567)],
      ['$ 124.200', '$ 0', '-$ 5.000', '1.234.567']);
  });
  prueba('Formato', 'pesos da el mismo texto que Intl es-AR (con espacio común)', () => {
    const intl = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
    [124200, 0, 1234567].forEach(n => esperar(Fmt.pesos(n), intl.format(n).replace(/\s/g, ' ')));
  });
  prueba('Formato', 'fechas', () => {
    esperar([Fmt.fecha('2027-01-20'), Fmt.fechaCorta('2027-01-20'), Fmt.sumarDias('2027-01-24', 1), Fmt.fechasEvento(config.evento)],
      ['20/01/2027', '20/01', '2027-01-25', '21 al 24 de enero de 2027']);
  });
  prueba('Formato', 'Hoy en Buenos Aires: 20/01 23:59 sigue siendo 20/01', () => {
    const zona = config.evento.zonaHoraria;
    esperar([Fmt.fechaEnZona(new Date('2027-01-21T02:59:59Z'), zona), Fmt.fechaEnZona(new Date('2027-01-21T03:00:00Z'), zona)],
      ['2027-01-20', '2027-01-21']);
  });
  prueba('Formato', 'leerEntero', () => {
    const entradas = ['97200', '97.200', '$ 97.200', '1.234.567', ' 12 ', '', '  ', '1,5', '1.5', 'abc', '-3'];
    const salidas = entradas.map(Fmt.leerEntero).map(v => (Number.isNaN(v) ? 'NaN' : v));
    esperar(salidas, [97200, 97200, 97200, 1234567, 12, null, null, 'NaN', 'NaN', 'NaN', -3]);
  });
  [
    ['CP-01', 'Resp 40/D4', '1 adulto, 4 días'],
    ['CP-04', CP04, '2 adultos y 2 niños, 4 días cada uno'],
    ['CP-08', 'Resp 41/D2; Resp 39/D4; Dep 10/D3; Dep 15/D4; Dep 2/-',
      '2 adultos 4 días, 1 adulto 2 días y 1 niño 3 días; 1 menor de 3 años sin cargo'],
    ['CP-10', 'Resp 35/D4; Dep 2/-', '1 adulto, 4 días; 1 menor de 3 años sin cargo'],
    ['CP-15', 'Resp 36/D1; Resp 34/D1', '2 adultos, 1 día cada uno']
  ].forEach(([id, composicion, texto]) => {
    prueba('Formato', `textoGrupo ${id}: "${texto}"`, () => esperar(Fmt.textoGrupo(calcular(HOY, composicion).lineas, config), texto));
  });
  prueba('Formato', 'Avisos de período iguales a la sección 8.1', () => {
    esperar(['ConDescuento', 'ListaSinDescuento', 'ListaActualizada'].map(p => Fmt.avisoPeriodo(p, config)), [
      'Pagando hasta el 20/01/2027 (inclusive), los grupos familiares tienen 10% de descuento.',
      'Del 21 al 24/01/2027 se paga el valor de lista, sin descuento.',
      'Desde el 25/01/2027 se paga el valor de lista actualizado por inflación, sin descuento.'
    ]);
  });
  prueba('Formato', 'Comparación de CP-04', () => {
    esperar(Fmt.textoComparacion(calcular(HOY, CP04)),
      'Pagando después de la conferencia se pierde el descuento de $ 69.000 y se paga la lista actualizada.');
  });
  prueba('Formato', 'Resumen de CP-04 igual al ejemplo de la sección 8.2', () => {
    esperar(Fmt.resumen(calcular(HOY, CP04, 5), config), [
      'Conferencia 2027 (21 al 24 de enero)',
      'Grupo: 2 adultos y 2 niños, 4 días cada uno',
      'Total pagando hasta el 20/01: $ 621.000',
      'Plan: 5 cuotas de $ 124.200',
      'Los pagos son en efectivo.'
    ].join('\n'));
  });
  prueba('Formato', 'Resumen durante la conferencia (CP-13)', () => {
    esperar(Fmt.resumen(calcular('2027-01-21', CP04), config).split('\n')[2], 'Total pagando del 21/01 al 24/01: $ 690.000');
  });
  prueba('Formato', 'Resumen después de la conferencia sin lista v2 (CP-14)', () => {
    esperar(Fmt.resumen(calcular('2027-01-25', CP04), config).split('\n').slice(2, 4), [
      'Total de referencia (lista v1): $ 690.000',
      'Los importes actualizados todavía no fueron anunciados.'
    ]);
  });
  prueba('Formato', 'Resumen después de la conferencia con lista v2', () => {
    esperar(Fmt.resumen(calcular('2027-01-25', CP04, 1, configConV2), configConV2).split('\n')[2],
      'Total pagando desde el 25/01: $ 759.000');
  });
  prueba('Formato', 'Enlace de WhatsApp', () => {
    esperar(Fmt.enlaceWhatsApp('Total: $ 621.000\nPlan'), 'https://wa.me/?text=Total%3A%20%24%20621.000%0APlan');
  });

  // ---------------------------------------------------------------------------
  // Ejecución
  // ---------------------------------------------------------------------------

  function ejecutar() {
    return casos.map(caso => {
      try {
        caso.fn();
        return { grupo: caso.grupo, nombre: caso.nombre, ok: true, detalle: '' };
      } catch (e) {
        return { grupo: caso.grupo, nombre: caso.nombre, ok: false, detalle: e.message };
      }
    });
  }

  function imprimirEnConsola() {
    const resultados = ejecutar();
    resultados.forEach(r => console.log(`${r.ok ? 'ok   ' : 'FALLA'} ${r.grupo} | ${r.nombre}${r.ok ? '' : '\n      ' + r.detalle}`));
    const fallas = resultados.filter(r => !r.ok).length;
    console.log(`\n${resultados.length - fallas} de ${resultados.length} pruebas pasaron.`);
    if (fallas > 0) process.exitCode = 1;
  }

  return { ejecutar, imprimirEnConsola };
});
