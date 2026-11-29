import type { ManualRunActivity, RunnerProfile, TrainingGoal, TrainingPlan } from '../types/rundash.ts';
import { summarizePlanWeek } from './trainingEngine.ts';
import { calculatePaceSecondsPerKm, formatPaceSecondsPerKm } from '../utils/pace.ts';

export interface PersonalCoachContext {
  profile: RunnerProfile | null;
  goal: TrainingGoal | null;
  activities: ManualRunActivity[];
  plan: TrainingPlan | null;
}

export function createPersonalCoachGreeting(context: PersonalCoachContext, today = new Date()): string {
  if (!context.profile || !context.goal) return 'Configura tu perfil y objetivo para que pueda explicar las sesiones que se generen.';
  if (context.activities.length === 0) return 'Aún no has registrado carreras personales. Puedo explicar tu plan introductorio; no usaré actividades de demostración.';
  const week = context.plan ? summarizePlanWeek(context.plan, context.activities, today) : null;
  const registeredKm = week ? (week.completedDistanceMeters / 1000).toFixed(1) : null;
  return week
    ? `He encontrado ${context.activities.length} carrera(s) personal(es). Esta semana figuran ${registeredKm} km registrados y ${week.completedSessions} sesión(es) coinciden con el plan. Puedo explicar el plan y cómo se obtiene este resumen.`
    : `He encontrado ${context.activities.length} carrera(s) personal(es). Todavía no hay un plan semanal disponible.`;
}

export function respondToPersonalCoach(query: string, context: PersonalCoachContext, today = new Date()): string {
  const normalized = query.toLocaleLowerCase('es');
  if (/fatiga|cansancio/.test(normalized)) {
    const feedback = context.plan?.workouts.flatMap((item) => item.feedback ? [item.feedback] : []).sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))[0];
    if (!feedback) return 'No has declarado fatiga recientemente en esta semana del plan. No puedo inferirla a partir de la distancia o el ritmo.';
    if (feedback.painReported) return 'Has indicado dolor o molestias. No entrenes con dolor; detén la sesión y consulta a un profesional sanitario.';
    return feedback.fatigue === 'high' ? 'Has declarado fatiga alta. El plan reduce la carga y omite intensidad; puedes descansar si no te encuentras recuperado.' : feedback.fatigue === 'moderate' ? 'Has declarado fatiga moderada. El plan reduce la carga de forma prudente y omite el trabajo de calidad.' : 'Has declarado fatiga baja. Esa percepción es tuya; no equivale a una medición fisiológica.';
  }
  if (/dolor|duel[ae]|lesi[oó]n|molestia|mareo|pecho/.test(normalized)) {
    return 'No entrenes con dolor, mareo u otros síntomas. Detén la sesión y consulta a un profesional sanitario; el coach no sustituye una valoración médica.';
  }
  if (context.activities.length === 0) {
    return 'No hay carreras personales registradas para analizar. La demo está separada y no se utiliza en tu espacio personal. Puedes añadir una carrera desde Historial para obtener feedback basado en tus datos.';
  }

  const week = context.plan ? summarizePlanWeek(context.plan, context.activities, today) : null;
  if (/carrera|despu[eé]s|ritmo|feedback|reciente/.test(normalized)) {
    const latest = [...context.activities].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latest) {
      const pace = formatPaceSecondsPerKm(calculatePaceSecondsPerKm(latest.distanceMeters, latest.durationSeconds));
      const matched = context.plan?.workouts.find((item) => item.type !== 'rest' && item.date === latest.date.slice(0, 10));
      const comparison = matched?.distanceMeters != null ? ` El plan indicaba ${ (matched.distanceMeters / 1000).toFixed(1) } km; la diferencia es una comparación de distancia, no de esfuerzo ni de calidad.` : '';
      return `Tu carrera registrada más reciente es del ${latest.date.slice(0, 10)}: ${(latest.distanceMeters / 1000).toFixed(2)} km en ${Math.round(latest.durationSeconds / 60)} min${pace ? ` (${pace} min/km)` : ''}.${matched ? ` Coincide con la sesión planificada “${matched.objective ?? matched.type}”.${comparison}` : ' No coincide con una sesión planificada y queda como actividad adicional.'} Estos son los datos guardados; no tengo pulso ni percepción de esfuerzo. ${matched?.feedback?.painReported ? 'Indicastes molestias: no entrenes con dolor y consulta a un profesional sanitario.' : 'Si persiste fatiga, mantén la siguiente sesión cómoda o descansa.'}`;
    }
  }
  if (/pr[oó]xima|siguiente|explica|entrenamiento|sesi[oó]n/.test(normalized) && context.plan) {
    const todayLabel = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const next = context.plan.workouts.find((item) => item.type !== 'rest' && item.date >= todayLabel && item.status !== 'completed' && item.status !== 'skipped');
    if (next) return `${next.objective ?? next.explanation} Intensidad: ${next.intensity ?? 'cómoda, sin ritmo objetivo medido'}. ${next.recovery ?? ''}`;
  }
  if (/semana|cumpl|adher|plan|sesion|sesión|km|kil[oó]metro/.test(normalized) && week) {
    const missed = week.missedSessions > 0 ? ` Hay ${week.missedSessions} fecha(s) pasada(s) del plan sin carrera registrada; no recomiendo compensarlas acumulando carga.` : '';
    const todayLabel = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const next = context.plan?.workouts.find((item) => item.type !== 'rest' && item.date >= todayLabel && !context.activities.some((run) => run.date.slice(0, 10) === item.date));
    const nextText = next ? ` La próxima sesión propuesta es ${next.type === 'long' ? 'una tirada larga cómoda' : next.type === 'quality' ? 'un trabajo de calidad controlado' : 'una carrera suave'}: ${next.explanation}` : '';
    return `Esta semana has registrado ${(week.completedDistanceMeters / 1000).toFixed(1)} km y ${week.completedSessions} sesión(es) coinciden con el plan${week.plannedDistanceMeters == null ? '' : ` de ${(week.plannedDistanceMeters / 1000).toFixed(1)} km`}.${missed}${nextText}`;
  }

  if (context.plan) return `${context.plan.explanation} Cada sesión incluye el motivo en el plan. Si cambió tu disponibilidad o una carrera, actualiza el perfil o registra la actividad para recalcular la semana con esos datos.`;
  return `Puedo usar tus ${context.activities.length} carrera(s) personales registradas. Completa el perfil y los días disponibles para generar un plan explicable.`;
}
