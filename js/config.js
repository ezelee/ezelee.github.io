/*
 * Configuración de la Calculadora de cuotas de la Conferencia 2027.
 *
 * Es el ÚNICO archivo que hay que editar cuando cambian los importes o las reglas.
 * - Importes en pesos enteros, sin puntos ni decimales (230000, no 230.000).
 * - Fechas como "aaaa-mm-dd".
 * - Cuando se anuncie la lista actualizada, completar "paquetes" de la lista v2 con los
 *   mismos códigos (D4, D3, D2, D1) y en el mismo orden que la v1.
 *
 * Si algo queda mal escrito, la página muestra "Error en la configuración" con el detalle.
 * Formato: sección 9.1 de analisis-funcional.md; agregados en especificacion-tecnica.md, sección 4.
 */
(function (raiz) {
  'use strict';

  const config = {
    "evento": {
      "nombre": "Conferencia 2027",
      "inicio": "2027-01-21",
      "fin": "2027-01-24",
      "zonaHoraria": "America/Argentina/Buenos_Aires",
      "formaDePago": "efectivo"
    },
    "reglas": {
      "fechaCorteEdad": "2027-01-21",
      "ultimoDiaConDescuento": "2027-01-20",
      "porcentajeDescuento": 10,
      "edadMinimaNino": 3,
      "edadMaximaNino": 12,
      "edadMinimaResponsable": 18,
      "edadMaxima": 110,
      "maximoResponsables": 2,
      "topeCuotas": 60
    },
    "listas": [
      {
        "version": "v1",
        "aplicaHasta": "2027-01-24",
        "paquetes": [
          { "codigo": "D4", "nombre": "4 días (tres noches)", "noches": 3, "dias": 4, "adulto": 230000, "nino": 115000 },
          { "codigo": "D3", "nombre": "3 días (dos noches)", "noches": 2, "dias": 3, "adulto": 180000, "nino": 90000 },
          { "codigo": "D2", "nombre": "2 días (una noche)", "noches": 1, "dias": 2, "adulto": 130000, "nino": 65000 },
          { "codigo": "D1", "nombre": "1 día (retiro en el día)", "noches": 0, "dias": 1, "adulto": 65000, "nino": 32500 }
        ]
      },
      {
        "version": "v2",
        "aplicaDesde": "2027-01-25",
        "paquetes": []
      }
    ]
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = config;
  } else {
    raiz.ConfeConfig = config;
  }
})(globalThis);
