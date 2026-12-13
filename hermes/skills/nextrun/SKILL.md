---
name: nextrun
description: Entrenamiento de maratón de Jose (Zurich Marató Barcelona, 14 mar 2027) con datos de Strava. Úsala SIEMPRE que pregunte qué le toca hoy, cómo va la semana, sus últimas actividades, ritmos, predicción o el plan.
version: 1.0.0
metadata:
  hermes:
    tags: [running, maraton, strava, entrenamiento, nextrun]
    category: personal
---

# NextRun · plan de maratón de Jose

Los datos se actualizan cada hora desde Strava. Léelos SIEMPRE con:

```
curl -fsSL https://josem-studio.github.io/rundash/nextrun/data/resumen.json
```

No uses `/root/rundash/site/data.json`: está obsoleto.

## Qué hay en resumen.json

- `hoy`, `manana`, `siguiente`: sesión del plan (titulo, detalle, km_plan, km_real, bici_real, estado).
- `semana`: fase, km_hechos, objetivo_km, restante_km, pct y `dias` de la semana.
- `forma`: ritmos (maratón, media, umbral, suave), predicción, tirada máxima, media de 4 semanas, días para la maratón.
- `ultima_actividad` y `ultimas_actividades`: fecha, deporte, km, minutos, ritmo y esfuerzo.
- `alertas`: avisos del entrenador (nivel alta/media/info).
- `generado_local`: hora de la última actualización.

## Reglas

1. Contesta con los datos del archivo, no de memoria. Si `generado_local` tiene más de 3 horas, avísale de que puede faltar lo último.
2. Respuestas cortas para Telegram: lo que toca hoy, km y ritmo objetivo, y cómo va la semana.
3. No cambies el plan por tu cuenta; si pregunta por ajustes, apóyate en las `alertas`.
4. Dashboard completo: https://josem-studio.github.io/rundash/nextrun/
