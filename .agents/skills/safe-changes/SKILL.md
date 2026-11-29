---
name: safe-changes
description: Realizar cambios acotados en RUNDASH protegiendo la rama, el trabajo local, los archivos existentes y las verificaciones necesarias.
---

Activa esta skill al modificar código o preparar operaciones Git en RUNDASH.

- Sigue las restricciones de Git y conservación de `AGENTS.md`. Antes de editar, consulta `git status --short --branch` y revisa solo los archivos pertinentes.
- Haz el cambio mínimo; no reformatees áreas ajenas ni sustituyas archivos enteros cuando baste un ajuste localizado.
- Si se pide staging, añade rutas concretas; nunca uses `git add .` ni `git add -A`.
- Elige la verificación según el cambio: para React/TypeScript ejecuta `npm.cmd run build` cuando se solicite o haga falta comprobar compilación; para cambios documentales omítelo. Usa `$visual-qa` solo si cambia el renderizado.
- Informa qué cambió, qué comprobaste y cualquier fallo restante. No amplíes una reparación a una auditoría completa.
