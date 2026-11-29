import type { ManualRunActivity, PlannedWorkout, RunnerProfile, TrainingGoal, TrainingPhase, TrainingPlan, Weekday } from '../types/rundash.ts';

export const TRAINING_RULES_VERSION = '2.0.0';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface TrainingPlanInput {
  profile: RunnerProfile;
  goal: TrainingGoal;
  activities: ManualRunActivity[];
  today?: Date;
}

export interface WeekSummary {
  start: string;
  end: string;
  plannedDistanceMeters: number | null;
  completedDistanceMeters: number;
  plannedSessions: number;
  completedSessions: number;
  missedSessions: number;
}

export interface TrainingProgramInput extends TrainingPlanInput {
  /** How many non-race weeks to show when the goal has no event date. */
  horizonWeeks?: number;
  /** Existing plans are read only as user edits and self-reported readiness signals. */
  previousPlans?: TrainingPlan[];
}

function dateOnly(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getMonday(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - offset);
  return monday;
}

function dateForWeekday(weekStart: Date, weekday: Weekday): Date {
  const date = new Date(weekStart);
  date.setDate(date.getDate() + weekday - 1);
  return date;
}

function countUniqueWeeksOfRuns(activities: ManualRunActivity[], today: Date): number {
  const weekKeys = new Set<string>();
  for (const activity of activities) {
    const date = new Date(`${activity.date.slice(0, 10)}T00:00:00`);
    const age = today.getTime() - date.getTime();
    if (Number.isFinite(date.getTime()) && age >= 0 && age < 28 * DAY_MS) weekKeys.add(dateOnly(getMonday(date)));
  }
  return weekKeys.size;
}

function workout(
  goalId: string,
  date: string,
  type: PlannedWorkout['type'],
  distanceMeters: number | null,
  durationSeconds: number | null,
  explanation: string,
  reasonCodes: string[],
  objective?: string,
): PlannedWorkout {
  return {
    id: `${goalId}:${date}:${type}`,
    date,
    type,
    distanceMeters,
    durationSeconds,
    status: 'planned',
    objective: objective ?? (type === 'rest' ? 'Facilitar recuperación y adaptación.' : type === 'long' ? 'Desarrollar resistencia aeróbica con esfuerzo cómodo.' : type === 'quality' ? 'Añadir un estímulo controlado sin prescribir ritmo.' : 'Mantener continuidad con esfuerzo cómodo.'),
    reasonCodes,
    explanation,
    userEdited: false,
    intensity: type === 'quality' ? 'Controlado, repetible; no se prescribe un ritmo objetivo.' : type === 'rest' ? 'Sin carrera.' : 'Cómodo; deberías poder hablar en frases.',
    recovery: type === 'quality' ? 'Recupera con trote muy suave hasta respirar con control.' : undefined,
    steps: type === 'quality' ? '10 min suaves + 3 × 4 min controlados con 2 min suaves entre bloques + 10 min suaves. Ajusta o detén si aparece dolor.' : undefined,
  };
}

/**
 * Deterministic, conservative weekly planning from local profile and manual runs.
 * Generated durations are recommendations, never claims about the runner's fitness.
 */
export function generateTrainingPlan(input: TrainingPlanInput): TrainingPlan {
  const today = new Date(input.today ?? new Date());
  today.setHours(0, 0, 0, 0);
  const weekStart = getMonday(today);
  const weekStartLabel = dateOnly(weekStart);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const raceGoal = ['10k', 'half-marathon', 'marathon'].includes(input.goal.kind);
  const targetDate = input.goal.targetDate ? new Date(`${input.goal.targetDate.slice(0, 10)}T00:00:00`) : null;
  const goalWeek = Boolean(targetDate && targetDate >= today && targetDate <= weekEnd && raceGoal);
  const recentActivities = input.activities.filter((activity) => {
    const date = new Date(`${activity.date.slice(0, 10)}T00:00:00`);
    const age = today.getTime() - date.getTime();
    return Number.isFinite(date.getTime()) && age >= 0 && age < 28 * DAY_MS && Number.isFinite(activity.distanceMeters) && activity.distanceMeters > 0 && Number.isFinite(activity.durationSeconds) && activity.durationSeconds > 0;
  });
  const recentKmPerWeek = recentActivities.reduce((total, activity) => total + activity.distanceMeters / 1000, 0) / 4;
  const recentRunCount = recentActivities.length;
  const sufficientHistory = recentRunCount >= 3 && countUniqueWeeksOfRuns(recentActivities, today) >= 2;
  const reportedKm = Number.isFinite(input.profile.approximateWeeklyDistanceKm) && (input.profile.approximateWeeklyDistanceKm ?? 0) > 0
    ? input.profile.approximateWeeklyDistanceKm
    : null;
  const baselineSource: TrainingPlan['inputSummary']['baselineSource'] = sufficientHistory
    ? 'recent-activities'
    : reportedKm != null ? 'self-reported' : 'unknown';
  const baselineKm = baselineSource === 'recent-activities'
    ? recentKmPerWeek
    : baselineSource === 'self-reported' ? reportedKm : null;
  const regularTargetKm = baselineKm == null ? null : sufficientHistory
    ? Math.min(baselineKm * 1.1, baselineKm + Math.max(1, baselineKm * 0.1))
    : baselineKm;
  const available = [...new Set(input.profile.availableWeekdays)].filter((weekday) => Number.isInteger(weekday) && weekday >= 1 && weekday <= 7).sort((a, b) => a - b)
    .filter((weekday) => !goalWeek || !targetDate || (dateForWeekday(weekStart, weekday) >= today && dateForWeekday(weekStart, weekday) < targetDate));
  const targetKm = goalWeek || available.length < 2 || !sufficientHistory ? null : regularTargetKm;
  const recentLongestMeters = recentActivities.reduce((max, activity) => Math.max(max, activity.distanceMeters), 0);
  const singleSessionCapMeters = recentLongestMeters > 0 ? Math.round(recentLongestMeters * 1.1 / 100) * 100 : null;
  const observedFrequency = recentRunCount / 4;
  const desiredCount = goalWeek ? 2 : sufficientHistory
    ? Math.min(4, Math.max(2, Math.round(observedFrequency)))
    : Math.min(3, input.profile.level === 'beginner' ? 2 : 3);
  const sessionCount = Math.min(available.length, desiredCount);
  const canQuality = !goalWeek && sufficientHistory && input.profile.level !== 'beginner' && sessionCount >= 3 && (baselineKm ?? 0) >= 20 && !['habit', 'endurance'].includes(input.goal.kind);
  const workouts: PlannedWorkout[] = [];

  if (sessionCount > 0) {
    const chosenDays = sessionCount === available.length
      ? available
      : Array.from({ length: sessionCount }, (_, index) => available[Math.round(index * (available.length - 1) / Math.max(1, sessionCount - 1))]);
    const totalMeters = targetKm == null ? null : Math.round(targetKm * 1000 / 100) * 100;
    const longShare = input.goal.kind === 'marathon' || input.goal.kind === 'half-marathon' || input.goal.kind === 'endurance' ? 0.35 : 0.3;
    const longMeters = totalMeters == null ? null : Math.round(totalMeters * longShare / 100) * 100;
    const qualityMeters = canQuality && totalMeters != null ? Math.round(totalMeters * 0.2 / 100) * 100 : 0;
    const easyMeters = totalMeters == null ? null : Math.max(0, totalMeters - (longMeters ?? 0) - qualityMeters);
    const durationScale = input.profile.level === 'beginner' ? 20 * 60 : 30 * 60;

    chosenDays.forEach((day, index) => {
      const date = dateOnly(dateForWeekday(weekStart, day));
      let type: PlannedWorkout['type'] = 'easy';
      let distanceMeters = totalMeters == null ? null : Math.round((easyMeters! / Math.max(1, sessionCount - 1 - (canQuality ? 1 : 0))) / 100) * 100;
      let durationSeconds: number | null = totalMeters == null ? durationScale : null;
      let explanation = sufficientHistory
        ? 'Rodaje cómodo para mantener continuidad; el volumen propuesto se limita a partir de tus carreras recientes.'
        : 'Sesión introductoria y cómoda. El tiempo es una propuesta inicial, no una estimación de tu ritmo ni de tu condición física.';
      let reasonCodes = [sufficientHistory ? 'recent-load' : 'introductory', 'easy-effort'];

      if (sessionCount > 1 && !goalWeek && index === chosenDays.length - 1) {
        type = 'long';
        distanceMeters = totalMeters == null ? null : longMeters;
        durationSeconds = totalMeters == null ? durationScale + 10 * 60 : null;
        explanation = sufficientHistory
          ? 'Tirada larga a esfuerzo cómodo; su volumen se mantiene dentro del límite conservador calculado con tus registros.'
          : 'Tirada introductoria a ritmo conversacional. Se recomienda por tiempo porque aún no hay una base de distancia fiable.';
        reasonCodes = [sufficientHistory ? 'recent-load' : 'introductory', 'long-easy'];
      } else if (canQuality && index === Math.floor(chosenDays.length / 2)) {
        type = 'quality';
        distanceMeters = totalMeters == null ? null : qualityMeters;
        durationSeconds = totalMeters == null ? durationScale + 5 * 60 : null;
        explanation = 'Trabajo de calidad moderado incluido porque tu historial reciente muestra continuidad y volumen suficientes. Si notas dolor o malestar, detén la sesión.';
        reasonCodes = ['history-criteria-met', 'controlled-quality'];
      }

      const objective = type === 'long'
        ? input.goal.kind === 'marathon' || input.goal.kind === 'half-marathon' ? 'Desarrollar resistencia aeróbica de larga duración a esfuerzo cómodo.' : 'Mejorar resistencia aeróbica sin aumentar la intensidad.'
        : type === 'quality' ? 'Introducir trabajo controlado; no se prescribe ritmo objetivo.'
        : 'Acumular carrera cómoda y facilitar la continuidad del plan.';
      if (distanceMeters != null && singleSessionCapMeters != null) distanceMeters = Math.min(distanceMeters, singleSessionCapMeters);
      workouts.push(workout(input.goal.id, date, type, distanceMeters, durationSeconds, explanation, reasonCodes, objective));
    });
  }
  const selectedDates = new Set(workouts.map((item) => item.date));
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const date = dateOnly(dateForWeekday(weekStart, weekday as Weekday));
    if (!selectedDates.has(date)) {
      const isGoalDate = targetDate && date === dateOnly(targetDate);
      workouts.push(workout(input.goal.id, date, 'rest', null, null, isGoalDate ? 'Fecha objetivo indicada. No se asigna entrenamiento adicional.' : 'Día sin sesión programada según la disponibilidad indicada; facilita la recuperación entre carreras.', ['recovery', 'availability'], isGoalDate ? 'Dejar espacio a la fecha objetivo indicada.' : 'Recuperación o día libre.'));
    }
  }
  workouts.sort((left, right) => left.date.localeCompare(right.date));
  const completedRunDates = new Set(recentActivities.map((activity) => activity.date.slice(0, 10)));
  const assessedWorkouts = workouts.map((item) => item.type === 'rest' ? item : {
    ...item,
    status: completedRunDates.has(item.date) ? 'completed' as const : item.date < dateOnly(today) ? 'skipped' as const : 'planned' as const,
  });

  const planType = sufficientHistory ? 'adaptive' : 'introductory';
  const explanation = goalWeek
    ? 'Semana de objetivo: se omite el trabajo de calidad y no se programan sesiones el día indicado ni después. No se asigna kilometraje semanal para evitar repartir carga a ciegas.'
    : available.length === 0
      ? 'No hay días disponibles configurados. No se han generado sesiones ni objetivos de carga; elige días en tu perfil para crear un plan.'
      : available.length === 1
        ? 'Solo hay un día disponible. Se propone una carrera suave por tiempo y no se asigna un objetivo semanal de distancia para evitar concentrar toda la carga en una sesión.'
    : sufficientHistory
    ? 'Plan basado en carreras manuales de las últimas cuatro semanas. El motor limita el aumento semanal y evita que una sesión supere más del 10% tu carrera más larga reciente. Son límites prudentes del motor, no una garantía de seguridad.'
    : baselineSource === 'self-reported'
      ? 'Plan introductorio que conserva como contexto el kilometraje aproximado que indicaste, pero propone sesiones por tiempo hasta contar con historial local suficiente para asignar distancias.'
      : 'Plan introductorio por falta de historial suficiente. Las sesiones se expresan por tiempo, sin inferir ritmos ni kilometraje.';

  const inputFingerprint = JSON.stringify({
    rulesVersion: TRAINING_RULES_VERSION,
    goal: { kind: input.goal.kind, targetDate: input.goal.targetDate, targetTimeSeconds: input.goal.targetTimeSeconds },
    profile: {
      level: input.profile.level,
      availableWeekdays: available,
      approximateWeeklyDistanceKm: input.profile.approximateWeeklyDistanceKm,
    },
    assessmentDate: dateOnly(today),
    recentRuns: recentActivities.map(({ id, date, distanceMeters, durationSeconds }) => [id, date, distanceMeters, durationSeconds]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  });

  return {
    id: `${input.goal.id}:${weekStartLabel}`,
    goalId: input.goal.id,
    rulesVersion: TRAINING_RULES_VERSION,
    generatedAt: new Date(input.today ?? new Date()).toISOString(),
    weekStart: weekStartLabel,
    workouts: assessedWorkouts,
    inputSummary: { baselineDistanceKm: baselineKm == null ? null : Math.round(baselineKm * 10) / 10, baselineSource, recentRunCount },
    planType,
    weeklyTargetDistanceMeters: targetKm == null ? null : workouts.reduce((sum, item) => sum + (item.type !== 'rest' ? item.distanceMeters ?? 0 : 0), 0),
    explanation,
    inputFingerprint,
    planPhase: goalWeek ? 'race-week' : sufficientHistory ? 'base' : 'general',
  };
}

export function summarizePlanWeek(plan: TrainingPlan, activities: ManualRunActivity[], today = new Date()): WeekSummary {
  const start = new Date(`${plan.weekStart}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const startLabel = dateOnly(start);
  const endLabel = dateOnly(end);
  const todayLabel = dateOnly(today);
  const runs = activities.filter((activity) => activity.date.slice(0, 10) >= startLabel && activity.date.slice(0, 10) <= endLabel && activity.date.slice(0, 10) <= todayLabel && Number.isFinite(activity.distanceMeters) && activity.distanceMeters > 0 && Number.isFinite(activity.durationSeconds) && activity.durationSeconds > 0);
  const doneDates = new Set(runs.map((activity) => activity.date.slice(0, 10)));
  const trainingWorkouts = plan.workouts.filter((item) => item.type !== 'rest');
  const completedWorkouts = trainingWorkouts.filter((item) => item.status === 'completed' || doneDates.has(item.date));
  const missedSessions = trainingWorkouts.filter((item) => item.date < todayLabel && item.status !== 'completed' && item.status !== 'skipped' && !doneDates.has(item.date)).length
    + trainingWorkouts.filter((item) => item.status === 'skipped' && item.date < todayLabel).length;
  return {
    start: startLabel,
    end: endLabel,
    plannedDistanceMeters: plan.weeklyTargetDistanceMeters ?? null,
    completedDistanceMeters: runs.reduce((sum, activity) => sum + activity.distanceMeters, 0),
    plannedSessions: trainingWorkouts.length,
    completedSessions: completedWorkouts.length,
    missedSessions,
  };
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return dateOnly(date);
}

function phaseForWeek(index: number, total: number, hasRace: boolean): TrainingPhase['kind'] {
  if (!hasRace) {
    if (index === total - 1) return 'consolidation';
    return index < Math.ceil(total / 2) ? 'base' : 'development';
  }
  if (index === total - 1) return 'recovery';
  if (index === total - 2) return 'race-week';
  const preparationWeeks = total - 2;
  const taperWeeks = preparationWeeks >= 12 ? 2 : preparationWeeks >= 7 ? 1 : 0;
  const consolidationWeeks = preparationWeeks >= 5 ? 1 : 0;
  const baseWeeks = Math.max(1, Math.min(4, Math.floor(preparationWeeks * 0.3)));
  const raceIndex = total - 2;
  const taperStart = raceIndex - taperWeeks;
  const consolidationStart = taperStart - consolidationWeeks;
  if (index < baseWeeks) return 'base';
  if (index >= taperStart) return 'taper';
  if (index >= consolidationStart) return 'consolidation';
  return 'development';
}

const phaseInfo: Record<TrainingPhase['kind'], { title: string; objective: string; criteria: string }> = {
  general: { title: 'Introducción', objective: 'Establecer continuidad con sesiones cómodas y observables.', criteria: 'Revisar disponibilidad y registrar actividad real antes de aumentar la especificidad.' },
  base: { title: 'Base aeróbica', objective: 'Construir una rutina sostenible con esfuerzo conversacional.', criteria: 'Avanzar solo si las sesiones previstas se toleraron y la disponibilidad sigue igual.' },
  development: { title: 'Desarrollo', objective: 'Añadir especificidad gradualmente sin prescribir ritmos no medidos.', criteria: 'Mantener o reducir carga si hay sesiones omitidas, cambios de disponibilidad o fatiga declarada.' },
  consolidation: { title: 'Consolidación', objective: 'Asimilar el trabajo y sostener la frecuencia sin perseguir volumen.', criteria: 'Consolidar antes de añadir estímulos; no recuperar sesiones acumulando carga.' },
  taper: { title: 'Puesta a punto', objective: 'Reducir volumen y conservar sensaciones de movimiento antes del evento.', criteria: 'No añadir trabajo perdido ni intensidades nuevas.' },
  'race-week': { title: 'Semana del objetivo', objective: 'Llegar descansado a la fecha indicada; el plan no predice el resultado.', criteria: 'Priorizar descanso y ajustar según sensaciones; detenerse ante dolor.' },
  recovery: { title: 'Recuperación', objective: 'Dejar espacio de recuperación después de la fecha objetivo.', criteria: 'Volver a entrenar de forma gradual según sensaciones, sin asumir recuperación completa.' },
};

function groupPhases(kinds: TrainingPhase['kind'][], start: string, base: TrainingPlan): TrainingPhase[] {
  const result: TrainingPhase[] = [];
  kinds.forEach((kind, index) => {
    const previous = result.at(-1);
    if (previous?.kind === kind) previous.endDate = addDays(start, index * 7 + 6);
    else {
      const phaseScale = kind === 'consolidation' ? 0.9 : kind === 'taper' ? 0.75 : kind === 'race-week' ? 0.45 : kind === 'recovery' ? 0.55 : 1;
      const sessionTypes = base.workouts.filter((item) => item.type !== 'rest').map((item) => item.type);
      const distribution = kind === 'recovery'
        ? `${sessionTypes.length} posible(s) rodaje(s) de recuperación; no se acumula trabajo perdido.`
        : kind === 'race-week'
          ? 'Sesiones suaves y descanso en la fecha objetivo; la carrera no se registra como actividad automáticamente.'
          : kind === 'taper'
            ? `${sessionTypes.length} sesión(es) fáciles como máximo, con reducción del volumen propuesto.`
            : `${sessionTypes.length} sesión(es) disponibles: ${sessionTypes.join(', ') || 'descanso'}.`;
      result.push({
        kind, title: phaseInfo[kind].title, startDate: addDays(start, index * 7), endDate: addDays(start, index * 7 + 6),
        objective: phaseInfo[kind].objective, progressionCriteria: phaseInfo[kind].criteria, durationWeeks: 1,
        plannedWeeklyDistanceMeters: base.weeklyTargetDistanceMeters == null ? null : Math.round(base.weeklyTargetDistanceMeters * phaseScale / 100) * 100,
        sessionDistribution: distribution,
      });
    }
  });
  for (const phase of result) phase.durationWeeks = Math.max(1, Math.round((new Date(`${phase.endDate}T00:00:00`).getTime() - new Date(`${phase.startDate}T00:00:00`).getTime()) / (7 * DAY_MS)) + 1);
  return result;
}

/** Builds a dated, deterministic horizon from the existing weekly rules. Unknown fitness stays time-based. */
export function generateTrainingProgram(input: TrainingProgramInput): TrainingPlan[] {
  const today = new Date(input.today ?? new Date());
  today.setHours(0, 0, 0, 0);
  const weekStart = getMonday(today);
  const weekStartLabel = dateOnly(weekStart);
  const raceGoal = ['10k', 'half-marathon', 'marathon'].includes(input.goal.kind) && Boolean(input.goal.targetDate);
  const parsedTarget = raceGoal ? new Date(`${input.goal.targetDate!.slice(0, 10)}T00:00:00`) : null;
  const pastTarget = Boolean(parsedTarget && Number.isFinite(parsedTarget.getTime()) && parsedTarget < today);
  const raceDate = parsedTarget && Number.isFinite(parsedTarget.getTime()) && parsedTarget >= today ? parsedTarget : null;
  const hasRace = Boolean(raceDate);
  const raceMonday = raceDate ? getMonday(raceDate) : null;
  const untilRace = raceMonday ? Math.max(1, Math.floor((raceMonday.getTime() - weekStart.getTime()) / (7 * DAY_MS)) + 1) : null;
  const requestedHorizon = Number.isFinite(input.horizonWeeks) ? Math.floor(input.horizonWeeks!) : 4;
  const horizon = Math.max(1, Math.min(24, hasRace ? untilRace! + 1 : requestedHorizon));
  const eventInHorizon = Boolean(hasRace && untilRace! <= 23);
  const minimumLeadWeeks: Partial<Record<TrainingGoal['kind'], number>> = { '10k': 6, 'half-marathon': 10, marathon: 16 };
  const shortPreparationWindow = Boolean(hasRace && untilRace! < (minimumLeadWeeks[input.goal.kind] ?? 0));
  const base = generateTrainingPlan({ ...input, today });
  const kinds = Array.from({ length: horizon }, (_, index) => phaseForWeek(index, horizon, eventInHorizon));
  const phases = groupPhases(kinds, weekStartLabel, base);
  const recentReadiness = (input.previousPlans ?? []).flatMap((plan) => plan.workouts.map((item) => ({ date: item.feedback?.reportedAt?.slice(0, 10) ?? item.date, reportedAt: item.feedback?.reportedAt ?? item.date, feedback: item.feedback })))
    .filter((item) => item.feedback && Number.isFinite(new Date(`${item.date}T00:00:00`).getTime()) && item.date <= dateOnly(today))
    .sort((left, right) => right.reportedAt.localeCompare(left.reportedAt));
  const latestReadiness = recentReadiness[0]?.feedback;
  const painReported = latestReadiness?.painReported ?? false;
  const readinessAge = recentReadiness[0] ? today.getTime() - new Date(`${recentReadiness[0].date}T00:00:00`).getTime() : Number.POSITIVE_INFINITY;
  const currentFatigue = readinessAge <= 14 * DAY_MS ? latestReadiness?.fatigue : null;
  const highFatigueReported = currentFatigue === 'high';
  const moderateFatigueReported = currentFatigue === 'moderate';
  const missedRecent = (input.previousPlans ?? []).some((plan) => {
    const age = weekStart.getTime() - new Date(`${plan.weekStart}T00:00:00`).getTime();
    return age > 0 && age <= 14 * DAY_MS && plan.workouts.some((item) => item.type !== 'rest' && item.date < dateOnly(today) && (item.status === 'skipped' || item.status === 'planned' && !input.activities.some((activity) => activity.date.slice(0, 10) === item.date)));
  });
  const recentLongestMeters = input.activities.reduce((longest, activity) => {
    const date = new Date(`${activity.date.slice(0, 10)}T00:00:00`);
    const age = today.getTime() - date.getTime();
    return Number.isFinite(date.getTime()) && age >= 0 && age < 28 * DAY_MS && Number.isFinite(activity.distanceMeters) && activity.distanceMeters > 0 && Number.isFinite(activity.durationSeconds) && activity.durationSeconds > 0
      ? Math.max(longest, activity.distanceMeters)
      : longest;
  }, 0);
  const individualDistanceCeiling = recentLongestMeters > 0 ? Math.round(recentLongestMeters * 1.1 / 100) * 100 : null;
  const plans = Array.from({ length: horizon }, (_, index): TrainingPlan => {
    const start = addDays(weekStartLabel, index * 7);
    const phase = kinds[index];
    const missedBeforeWeek = index === 0 ? missedRecent : (input.previousPlans ?? []).some((previous) => {
      const age = new Date(`${start}T00:00:00`).getTime() - new Date(`${previous.weekStart}T00:00:00`).getTime();
      return age > 0 && age <= 14 * DAY_MS && previous.workouts.some((item) => item.type !== 'rest' && item.date < start && (item.status === 'skipped' || item.status !== 'completed' && !input.activities.some((activity) => activity.date.slice(0, 10) === item.date)));
    });
    const baseWeeks = kinds.findIndex((kind) => kind !== 'base');
    const scale = base.planType === 'adaptive' && phase === 'development'
      ? Math.min(1.12, 1 + Math.max(0, index - baseWeeks) * 0.04)
      : phase === 'consolidation' ? 0.9
      : phase === 'taper' ? 0.75 : phase === 'race-week' ? 0.45 : 1;
    const phaseScale = phase === 'recovery' ? 0.55 : scale;
    const workouts = base.workouts.map((item): PlannedWorkout => {
      const date = addDays(item.date, index * 7);
      let type = item.type;
      if (phase === 'race-week' && type === 'quality') type = 'easy';
      const raceLabelForWorkout = raceDate ? dateOnly(raceDate) : null;
      if (phase === 'race-week' && raceLabelForWorkout && date > raceLabelForWorkout) type = 'rest';
      if (phase === 'recovery') type = type === 'rest' ? 'rest' : 'recovery';
      if (!painReported && highFatigueReported && ['quality', 'intervals', 'hills', 'long'].includes(type)) type = 'recovery';
      if (!painReported && moderateFatigueReported && ['quality', 'intervals', 'hills'].includes(type)) type = 'easy';
      if (!painReported && missedBeforeWeek && ['quality', 'intervals', 'hills'].includes(type)) type = 'easy';
      if (painReported && type !== 'rest') type = 'rest';
      const adaptationScale = painReported ? 0 : highFatigueReported || missedBeforeWeek ? Math.min(phaseScale, 0.8) : moderateFatigueReported ? Math.min(phaseScale, 0.9) : phaseScale;
      const scaledDistance = item.distanceMeters == null ? null : Math.round(item.distanceMeters * adaptationScale / 100) * 100;
      const distanceMeters = type === 'rest' || scaledDistance == null ? null : individualDistanceCeiling == null ? scaledDistance : Math.min(scaledDistance, individualDistanceCeiling);
      const durationSeconds = type === 'rest' || item.durationSeconds == null || adaptationScale === 0 ? null : Math.max(15 * 60, Math.round(item.durationSeconds * adaptationScale / 60) * 60);
      const status = index === 0 ? item.status : 'planned';
      return {
        ...item,
        id: `${input.goal.id}:${date}:${type}`,
        date,
        type,
        distanceMeters,
        durationSeconds,
        status,
        userEdited: false,
        intensity: type === 'rest' || type === 'strength' || type === 'mobility' ? 'Sin carrera' : ['easy', 'recovery', 'long'].includes(type) ? 'Cómodo; deberías poder hablar en frases.' : 'Controlado y repetible; sin ritmo objetivo prescrito.',
        recovery: ['intervals', 'hills', 'quality'].includes(type) ? 'Recuperación suave hasta volver a respirar con control.' : undefined,
        steps: type === 'quality' ? item.steps : type === 'long' ? 'Mantén un esfuerzo conversacional y una zancada cómoda; no persigas distancia si el cuerpo pide acortar.' : undefined,
        objective: painReported ? 'Descanso. No se recomienda entrenar con dolor; solicita valoración profesional.' : phaseInfo[phase].objective,
        reasonCodes: [...item.reasonCodes, `phase-${phase}`, ...(painReported ? ['pain-reported'] : highFatigueReported ? ['high-fatigue-reported'] : moderateFatigueReported ? ['moderate-fatigue-reported'] : missedBeforeWeek ? ['missed-sessions'] : [])],
        explanation: painReported ? 'Se ha registrado dolor recientemente. El motor propone descanso y no recomienda correr con dolor; consulta a un profesional sanitario. Esto no es un diagnóstico.' : `${item.explanation} Fase ${phaseInfo[phase].title.toLocaleLowerCase('es')}: ${phaseInfo[phase].objective}${highFatigueReported ? ' Se redujo la carga por fatiga alta declarada.' : moderateFatigueReported ? ' Se reduce ligeramente la carga y se omite intensidad por fatiga moderada declarada.' : missedBeforeWeek ? ' No se recuperan sesiones omitidas; se evita añadir intensidad.' : ''}`,
      };
    });
    const planWeekDate = new Date(`${start}T00:00:00`);
    const planEnd = addDays(start, 6);
    const isRaceWeek = Boolean(eventInHorizon && raceDate && raceDate >= planWeekDate && raceDate <= new Date(`${planEnd}T23:59:59`));
    if (isRaceWeek && raceDate) {
      const raceLabel = dateOnly(raceDate);
      const raceWorkout = workouts.find((item) => item.date === raceLabel);
      if (raceWorkout) {
        raceWorkout.type = 'rest'; raceWorkout.distanceMeters = null; raceWorkout.durationSeconds = null;
        raceWorkout.objective = 'Fecha objetivo indicada; la distancia real depende del evento.';
        raceWorkout.explanation = 'Día de competición indicado por el corredor. No se inventa una actividad ni un resultado.';
        raceWorkout.status = 'planned';
      }
    }
    const plannedDistance = workouts.reduce((sum, item) => sum + (item.type === 'rest' ? 0 : item.distanceMeters ?? 0), 0);
    const weeksToGoal = raceDate ? Math.max(0, Math.ceil((raceDate.getTime() - new Date(`${start}T00:00:00`).getTime()) / (7 * DAY_MS))) : null;
    return {
      ...base,
      id: `${input.goal.id}:${start}`,
      generatedAt: new Date(input.today ?? new Date()).toISOString(),
      weekStart: start,
      workouts,
      weeklyTargetDistanceMeters: painReported || base.weeklyTargetDistanceMeters == null ? null : plannedDistance,
      explanation: `${base.explanation} ${phaseInfo[phase].criteria}${individualDistanceCeiling != null ? ' Cada sesión conserva un límite interno respecto a la carrera más larga registrada en las últimas cuatro semanas; es una heurística, no una garantía de seguridad.' : ''}${hasRace && !eventInHorizon ? ' Se muestra un horizonte de hasta 24 semanas; vuelve a generar el plan al acercarse la fecha.' : ''}${shortPreparationWindow ? ` El tiempo disponible es inferior a ${minimumLeadWeeks[input.goal.kind]} semanas según una heurística interna; no se puede afirmar que baste para preparar el objetivo. Considera una fecha posterior o una meta intermedia.` : ''}${pastTarget ? ' La fecha objetivo ya pasó; se muestra una propuesta continua y puedes editar tu objetivo para escoger otra fecha.' : raceGoal && !raceDate && !pastTarget ? ' La fecha indicada no es válida; no se ha programado una semana de competición.' : ''}`,
      inputFingerprint: JSON.stringify([base.inputFingerprint, start, phase, TRAINING_RULES_VERSION]),
      planPhase: phase,
      phaseWeek: kinds.slice(0, index + 1).filter((kind) => kind === phase).length,
      programWeek: index + 1,
      programWeeks: horizon,
      phaseObjective: phaseInfo[phase].objective,
      weeksToGoal,
      phases,
    };
  });
  for (const phase of phases) {
    const phasePlans = plans.filter((plan) => plan.planPhase === phase.kind);
    const distances = phasePlans.map((plan) => plan.weeklyTargetDistanceMeters);
    phase.plannedWeeklyDistanceMeters = distances.length > 0 && distances.every((distance): distance is number => distance != null)
      ? Math.round(distances.reduce((sum, distance) => sum + distance, 0) / distances.length / 100) * 100
      : null;
    const typical = phasePlans[0]?.workouts.filter((item) => item.type !== 'rest') ?? [];
    phase.sessionDistribution = typical.length === 0
      ? 'Sin sesiones de carrera propuestas hasta disponer de datos suficientes.'
      : `${typical.length} sesión(es) semanales en los días disponibles: ${typical.map((item) => item.type).join(', ')}.`;
  }
  return plans;
}

/** Preserve completed, skipped and manually edited entries when fresh rules regenerate a week. */
export function preservePlanEdits(generated: TrainingPlan, existing?: TrainingPlan): TrainingPlan {
  if (!existing) return generated;
  const oldById = new Map(existing.workouts.map((item) => [item.id, item]));
  const workouts = generated.workouts.map((item) => {
    const exact = oldById.get(item.id);
    const previous = exact
      ?? existing.workouts.find((old) => old.date === item.date && old.status === 'completed')
      ?? existing.workouts.find((old) => old.date === item.date && old.feedback);
    return exact && (exact.userEdited || exact.status === 'completed' || exact.status === 'skipped')
      ? { ...item, ...exact, explanation: exact.explanation || item.explanation }
      : previous?.status === 'completed'
      ? { ...item, ...previous, explanation: previous.explanation || item.explanation }
      : previous?.feedback ? { ...item, feedback: previous.feedback } : item;
  });
  const retainedCompleted = existing.workouts.filter((item) => item.status === 'completed' && !workouts.some((next) => next.id === item.id || next.date === item.date));
  const merged = [...workouts, ...retainedCompleted];
  const byDate = new Map<string, PlannedWorkout>();
  for (const item of merged) {
    const current = byDate.get(item.date);
    if (!current || current.type === 'rest' && item.type !== 'rest') byDate.set(item.date, item);
  }
  const normalized = [...byDate.values()];
  for (const item of [...normalized]) {
    if (item.type !== 'rest' && item.originalDate && item.originalDate !== item.date && !normalized.some((candidate) => candidate.date === item.originalDate)) {
      normalized.push({
        id: `${generated.goalId}:${item.originalDate}:rest:moved`, date: item.originalDate, type: 'rest', distanceMeters: null,
        durationSeconds: null, status: 'planned', objective: 'Descanso tras mover la sesión.', reasonCodes: ['user-moved-session'],
        explanation: 'Día libre creado al mover la sesión en el calendario.', userEdited: true,
      });
    }
  }
  const runningWorkouts = normalized.filter((item) => !['rest', 'strength', 'mobility'].includes(item.type));
  const weeklyTargetDistanceMeters = generated.weeklyTargetDistanceMeters == null || runningWorkouts.length === 0 || runningWorkouts.some((item) => item.distanceMeters == null)
    ? null
    : runningWorkouts.reduce((sum, item) => sum + (item.distanceMeters ?? 0), 0);
  return { ...generated, workouts: normalized.sort((a, b) => a.date.localeCompare(b.date)), weeklyTargetDistanceMeters };
}
