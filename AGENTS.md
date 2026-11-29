# RUNDASH

- **Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Base UI), Astryx 0.7.14, Recharts y Lucide. Build: `npm.cmd run build`.
- **Arquitectura:** UI en `src/components`, dominio en `src/types`, acceso a datos en `src/services` y utilidades puras en `src/utils`. La UI consume servicios; no importa `mockData` directamente.
- **Identidad:** SG Running Club, estética deportiva premium, superficies carbón/negro y rojo SG; la pista ovalada de progreso es el foco visual. Geist Variable y Lucide son la tipografía e iconografía actuales.
- **Astryx:** usa la API instalada (`npx.cmd astryx component <Name>`) cuando sea pertinente. Conserva páginas existentes y usa plantillas para superficies nuevas; consulta `astryx docs layout` al cambiar su marco. Prefiere props/tokens y filas para datos densos. Los CSS base `reset.css` y `astryx.css` aún no están integrados; considera el orden de capas al hacerlo.
- **Cambios:** limita el alcance a lo solicitado y conserva los cambios, archivos sin seguimiento y datos existentes. No limpies, descartes, sobrescribas ni muevas archivos ajenos al alcance; no instales dependencias sin autorización.
- **Git:** trabaja en `redesign/dashboard-rebuild`; no cambies de rama ni modifiques `main`. Nunca uses `reset`, `clean`, `checkout` para descartar, ni `stash` para ocultar cambios del usuario. Stage con rutas explícitas; commit y push solo con autorización expresa.
- **Verificación:** comprueba solo lo afectado. Ejecuta el build cuando cambie React/TypeScript o cuando se solicite verificarlo; evita builds, suites y auditorías completas para cambios solo documentales o de alcance reducido.
