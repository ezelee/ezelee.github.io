# Calculadora de costos · Conferencia 2027

Sitio estático (HTML + Bootstrap 5.3 + JavaScript, sin compilación) para GitHub Pages.
Calcula el total por persona, matrimonio o familia y el descuento de grupo familiar.
No calcula cuotas (se quitaron en la v1.1). No guarda datos.

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | Pantalla (sin JavaScript ni estilos en línea) |
| `css/estilos.css` | Ajustes mínimos sobre Bootstrap |
| `js/config.js` | **Importes, fechas y reglas.** Es lo único que se edita cuando cambian los precios |
| `js/calculadora.js` | Motor de cálculo y validaciones (funciones puras) |
| `js/formato.js` | Moneda, fechas y textos (funciones puras) |
| `js/app.js` | Estado de la pantalla, eventos y dibujo |
| `tests/` | Pruebas: abrir `tests/index.html` o correr `node tests/pruebas.js` |

## Publicar

1. Subir el contenido de esta carpeta a la raíz de un repositorio **público** (incluido `.nojekyll`).
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save.
3. Abrir `https://USUARIO.github.io/REPOSITORIO/tests/` y comprobar que pasan todas las pruebas.
4. Completar `og:url` en `index.html` con la URL final (vista previa en WhatsApp).

## Cargar la lista actualizada (v2)

1. En `js/config.js`, completar `"paquetes"` de la lista `v2` con los mismos códigos, nombres y días que la `v1`
   y los importes nuevos (enteros, sin puntos: `253000`).
2. Hacer commit. GitHub Pages publica en uno o dos minutos; los navegadores pueden tardar hasta 10 minutos más por la caché.
3. Abrir `tests/` para confirmar que la configuración es válida. Si algo quedó mal escrito, la calculadora muestra
   "Error en la configuración" con el detalle.

Especificación funcional y técnica: `analisis-funcional.md` y `especificacion-tecnica.md` (v1.0), más los cambios
de la v1.1 en `analisis-funcional-cambios-v1.1.md` y `especificacion-tecnica-cambios-v1.1.md`, los de la v1.2
(atajos y aviso de rol) en `analisis-funcional-cambios-v1.2.md` y `especificacion-tecnica-cambios-v1.2.md`, los
de la v1.3 (atajos solo con el nombre, ayuda de roles plegable y Rol sin etiqueta) en
`analisis-funcional-cambios-v1.3.md` y `especificacion-tecnica-cambios-v1.3.md`, y los de la v1.4 (sin pie de
página) en `analisis-funcional-cambios-v1.4.md` y `especificacion-tecnica-cambios-v1.4.md` (fuera de este sitio).
