---
name: rundash-design
description: Diseñar o ajustar la interfaz de RUNDASH conservando su identidad deportiva, la pista ovalada protagonista y su jerarquía responsive.
---

Aplica esta skill cuando el usuario pida diseñar, rediseñar o refinar una pantalla o componente visual de RUNDASH. No la cargues para cambios solo de lógica, datos o documentación.

- Mantén el lenguaje SG Running Club: premium deportivo, carbón/negro, rojo SG como acento y Geist Variable con Lucide. Usa los tokens existentes; no inventes otra marca o paleta.
- Conserva la pista ovalada de progreso como elemento hero cuando esté presente. Ordena la lectura desde el progreso y las métricas principales hacia el detalle; evita competir con el foco mediante decoración o colores secundarios.
- Respeta la composición y el comportamiento actuales fuera del alcance pedido. En pantallas grandes conserva el espacio de la navegación lateral; en móvil protege el contenido de la navegación inferior fija y evita scroll horizontal.
- Prioriza cifras legibles, etiquetas claras, contraste y estados accesibles. Usa movimiento solo para explicar progreso o respuesta; respeta `prefers-reduced-motion`.
- Antes de editar, inspecciona el componente objetivo y sus datos inmediatos, no todo el repositorio. No cambies lógica deportiva ni datos para conseguir un efecto visual.
- Para validar renderizado responsive, usa la skill `$visual-qa` cuando el cambio afecte la presentación.
