---
name: visual-qa
description: Verificar visualmente una pantalla de RUNDASH en escritorio y móvil con Playwright CLI local, incluyendo overflow, visibilidad y solapamientos.
---

Usa esta skill cuando se solicite QA visual o un cambio de UI necesite comprobar su renderizado. Revisa solo la ruta y los componentes afectados, no hagas una auditoría global por defecto.

1. Usa `node_modules/.bin/playwright-cli.cmd` desde PowerShell. Si la app no está activa, inicia el servidor existente con `npm.cmd run dev -- --host 127.0.0.1`; no instales paquetes ni navegadores. Si falta un navegador, informa del bloqueo y detente.
2. Abre la ruta objetivo y comprueba estos tamaños: `1440x900`, `1280x800` y `390x844`. Usa `resize`, `snapshot --boxes` y capturas con nombres por viewport dentro de `.playwright-cli/` (carpeta ignorada por Git).
3. Examina las capturas y cajas para detectar contenido cortado, elementos principales invisibles, solapamientos no intencionados, navegación fija que tape contenido y jerarquía rota. Distingue overlays intencionados y elementos ocultos por estado responsive.
4. Comprueba el overflow horizontal con `document.documentElement.scrollWidth` frente a `clientWidth`, especialmente en móvil. Para visibilidad dudosa, revisa `getBoundingClientRect()` y `display`, `visibility` y `opacity` del elemento relevante; no señales nodos ocultos intencionadamente.
5. Revisa la consola si el renderizado lo requiere. Si el cambio visual está dentro de la tarea, corrige solo los hallazgos relacionados y repite la comprobación afectada.

Resume ruta, viewports revisados y hallazgos concretos. No generes vídeo, trazas ni suites de tests salvo que se pidan.
