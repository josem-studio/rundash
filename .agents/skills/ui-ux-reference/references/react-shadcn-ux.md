# Referencia breve: React, shadcn/ui y UX

Extracto selectivo de las referencias locales UI UX Pro Max para RUNDASH. Úsalo como criterio, no como requisito ciego.

## React

- Deriva filtros, totales y valores visibles durante el render; no dupliques datos calculables en estado ni uses efectos para mantenerlos sincronizados.
- Reserva `useEffect` para sincronizar con sistemas externos. Usa `React.memo` solo después de medir un coste de render real.
- Comprueba el comportamiento que ve y usa la persona, no detalles internos del componente.

## shadcn/ui

- Importa el componente desde su archivo local y consulta su implementación/tipos actuales antes de asumir props o composición. Este proyecto usa Base UI en sus wrappers.
- Los campos necesitan una etiqueta visible o nombre accesible; el placeholder no sustituye la etiqueta.
- Conserva la gestión de foco y teclado que ya ofrecen Dialog/Sheet. Evita recrear manualmente el foco si el componente lo gestiona.

## UX web

- Mantén foco de teclado visible, contraste suficiente y nombres accesibles en controles solo-icono.
- En móvil, facilita el uso táctil y evita depender de hover. Comprueba que navegación fija no tape el contenido.
- No ocultes desbordamientos a ciegas: identifica qué contenido se recorta y elige una adaptación o scroll intencionado.
- El color no debe ser la única señal de estado; acompáñalo con texto, forma o icono cuando corresponda.
