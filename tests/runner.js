/*
 * Muestra en tests/index.html el resultado de las pruebas definidas en pruebas.js.
 */
(function () {
  'use strict';

  const resumen = document.getElementById('resumen-pruebas');
  if (!window.ConfePruebas) {
    resumen.textContent = 'No se pudieron cargar los archivos de la calculadora o de las pruebas.';
    resumen.className = 'alert alert-danger';
    return;
  }

  const resultados = window.ConfePruebas.ejecutar();
  const cuerpo = document.getElementById('resultados');
  resultados.forEach(r => {
    const fila = document.createElement('tr');
    if (!r.ok) fila.className = 'table-danger';
    [r.grupo, r.nombre, r.ok ? 'OK' : 'Falla: ' + r.detalle].forEach(texto => {
      const celda = document.createElement('td');
      celda.textContent = texto;
      fila.appendChild(celda);
    });
    cuerpo.appendChild(fila);
  });

  const fallas = resultados.filter(r => !r.ok).length;
  resumen.textContent = `${resultados.length - fallas} de ${resultados.length} pruebas pasaron.`;
  resumen.className = 'alert ' + (fallas > 0 ? 'alert-danger' : 'alert-success');
  document.title = `${fallas > 0 ? fallas + ' fallas' : 'OK'} · Pruebas`;
})();
