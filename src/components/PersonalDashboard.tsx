import { useState } from 'react';
import type { ManualRunActivity, PlannedWorkout, RunnerProfile, TrainingGoal, TrainingPlan, TrainingSessionType } from '../types/rundash';
import type { Goal } from '../types';
import { Card } from '@/components/ui/card';
import { RunningTrackWidget } from './RunningTrackWidget';
import { calculatePaceSecondsPerKm, formatPaceSecondsPerKm } from '../utils/pace';
import { getMonday, summarizePlanWeek } from '../services/trainingEngine';

interface Props {
  profile: RunnerProfile | null;
  goal: TrainingGoal | null;
  activities: ManualRunActivity[];
  plan: TrainingPlan | null;
  plans?: TrainingPlan[];
  onPlanChange?: (plan: TrainingPlan) => void;
  onOpenSetup: () => void;
}

const goalNames: Record<TrainingGoal['kind'], string> = {
  '10k': 'Preparar 10K', 'half-marathon': 'Preparar 21K', marathon: 'Preparar 42K',
  'personal-best': 'Mejorar marca', habit: 'Crear hábito', endurance: 'Mejorar resistencia',
};
const goalDistance: Partial<Record<TrainingGoal['kind'], number>> = { '10k': 10, 'half-marathon': 21.0975, marathon: 42.195 };
const actionClass = 'min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

const localDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
};
const formatDate = (value: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('es-ES', options).format(localDate(value));

function distanceLabel(meters: number | null): string {
  return meters == null ? 'Sin distancia asignada' : `${(meters / 1000).toFixed(meters % 1000 === 0 ? 0 : 1)} km`;
}

export default function PersonalDashboard({ profile, goal, activities, plan, plans = [], onPlanChange, onOpenSetup }: Props) {
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const displayPlan = plans.find((item) => item.id === (selectedPlanId || plan?.id)) ?? plan;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const totalKm = activities.reduce((sum, run) => sum + run.distanceMeters / 1000, 0);
  const weekSummary = displayPlan ? summarizePlanWeek(displayPlan, activities, today) : null;
  const activePhase = displayPlan?.phases?.find((phase) => displayPlan.weekStart >= phase.startDate && displayPlan.weekStart <= phase.endDate);
  const latestReadiness = [...plans.flatMap((item) => item.workouts.flatMap((workout) => workout.feedback ? [workout.feedback] : []))].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))[0];
  const activePlan = displayPlan?.workouts.map((session) => {
    const completedRun = session.type === 'rest' ? undefined : activities.find((run) => run.date.slice(0, 10) === session.date);
    const sessionDate = localDate(session.date);
    const overdue = sessionDate < today && !completedRun;
    return { session, completedRun, overdue, sessionDate };
  }) ?? [];
  const nextSession = activePlan.find(({ session, sessionDate, completedRun }) => session.type !== 'rest' && !completedRun && sessionDate >= today);
  const weeklyTargetKm = displayPlan?.weeklyTargetDistanceMeters == null ? null : displayPlan.weeklyTargetDistanceMeters / 1000;
  const weekStart = getMonday(today);
  const weeklyHistory = Array.from({ length: 4 }, (_, index) => {
    const start = new Date(weekStart);
    start.setDate(start.getDate() - (3 - index) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const km = activities
      .filter((run) => {
        const date = localDate(run.date);
        return date >= start && date < end;
      })
      .reduce((sum, run) => sum + run.distanceMeters / 1000, 0);
    return { start, km };
  });
  const maximumWeek = Math.max(...weeklyHistory.map((week) => week.km), 1);
  const longestRunKm = activities.reduce((max, run) => Math.max(max, run.distanceMeters / 1000), 0);
  const distanceGoalKm = goal ? goalDistance[goal.kind] : undefined;
  const workoutLabel = (type: TrainingSessionType) => ({ rest: 'Descanso / día libre', easy: 'Carrera suave', recovery: 'Rodaje de recuperación', long: 'Tirada larga', tempo: 'Ritmo controlado', intervals: 'Intervalos', hills: 'Cuestas', quality: 'Trabajo de calidad', strength: 'Fuerza opcional', mobility: 'Movilidad opcional' })[type];
  const replaceWorkout = (session: PlannedWorkout, type: TrainingSessionType) => {
    const details: Record<TrainingSessionType, Pick<PlannedWorkout, 'objective' | 'intensity' | 'steps' | 'recovery'>> = {
      rest: { objective: 'Descanso y recuperación.', intensity: 'Sin carrera.', steps: undefined, recovery: undefined },
      easy: { objective: 'Mantener continuidad con carrera cómoda.', intensity: 'Conversacional; deberías poder hablar en frases.', steps: 'Carrera continua suave; termina con sensación de poder haber seguido.', recovery: undefined },
      recovery: { objective: 'Facilitar recuperación con movimiento muy cómodo.', intensity: 'Muy suave; puedes hablar con facilidad.', steps: 'Acorta o cambia por descanso si no te sientes recuperado.', recovery: undefined },
      long: { objective: 'Desarrollar resistencia con esfuerzo cómodo.', intensity: 'Conversacional, sin ritmo objetivo.', steps: 'Esfuerzo regular y cómodo; no persigas la distancia si necesitas parar o acortar.', recovery: undefined },
      quality: { objective: 'Trabajo controlado, sin ritmo objetivo medido.', intensity: 'Moderado, repetible; no al límite.', steps: '10 min suaves + 3 × 4 min controlados con 2 min suaves entre bloques + 10 min suaves.', recovery: 'Trote fácil hasta recuperar una respiración cómoda.' },
      tempo: { objective: 'Practicar un esfuerzo controlado sin fijar ritmo.', intensity: 'Moderado y repetible; puedes decir frases cortas.', steps: '10 min suaves + 3 × 4 min controlados con 2 min suaves entre bloques + 10 min suaves.', recovery: 'Trote fácil entre bloques; no aceleres para cumplir un ritmo.' },
      intervals: { objective: 'Practicar cambios breves de esfuerzo con recuperación completa.', intensity: 'Controlado, nunca sprint ni esfuerzo máximo.', steps: '10 min suaves + 6 × 1 min ágil con 2 min muy suaves + 10 min suaves.', recovery: 'Trote o caminata suave durante 2 min entre repeticiones.' },
      hills: { objective: 'Practicar fuerza de carrera en pendiente sin buscar velocidad máxima.', intensity: 'Ágil y controlado; conserva la técnica.', steps: '10 min suaves + 6 × 20 s cuesta arriba con vuelta caminando/trotando + 10 min suaves.', recovery: 'Recupera completamente bajando con calma entre repeticiones.' },
      strength: { objective: 'Sesión opcional de fuerza general.', intensity: 'Ligera o moderada; técnica cómoda.', steps: '20 min de ejercicios generales sin dolor; no es una evaluación física.', recovery: undefined },
      mobility: { objective: 'Sesión opcional de movilidad.', intensity: 'Suave, dentro de un rango cómodo.', steps: '15 min de movilidad sin rebotes ni dolor.', recovery: undefined },
    };
    const structuredDuration: Partial<Record<TrainingSessionType, number>> = { quality: 36 * 60, tempo: 36 * 60, intervals: 36 * 60, hills: 30 * 60 };
    const structuredSession = Object.hasOwn(structuredDuration, type);
    editWorkout(session, { type, ...details[type], distanceMeters: type === 'strength' || type === 'mobility' || type === 'rest' || structuredSession ? null : session.distanceMeters, durationSeconds: structuredDuration[type] ?? (type === 'strength' ? 20 * 60 : type === 'mobility' ? 15 * 60 : type === 'rest' ? null : session.durationSeconds), status: 'modified' });
  };
  const editWorkout = (workout: PlannedWorkout, patch: Partial<PlannedWorkout>) => {
    if (!displayPlan || !onPlanChange) return;
    const moving = typeof patch.date === 'string' && patch.date !== workout.date;
    const movedFrom = workout.originalDate ?? workout.date;
    const originalDate = moving && patch.date !== movedFrom ? movedFrom : patch.date === workout.originalDate ? undefined : workout.originalDate;
    let nextWorkouts = displayPlan.workouts.map((item) => item.id === workout.id ? { ...item, ...patch, originalDate, userEdited: true } : item);
    if (moving && patch.date) {
      nextWorkouts = nextWorkouts.filter((item) => !(item.type === 'rest' && item.date === patch.date));
      const previousRestId = `${displayPlan.goalId}:${workout.date}:rest:moved`;
      if (!nextWorkouts.some((item) => item.date === workout.date)) nextWorkouts.push({
        id: previousRestId, date: workout.date, type: 'rest', distanceMeters: null, durationSeconds: null, status: 'planned',
        objective: 'Descanso tras mover la sesión.', reasonCodes: ['user-moved-session'], explanation: 'Día libre creado al mover la sesión en el calendario.', userEdited: true,
      });
    }
    const nonRestDates = nextWorkouts.filter((item) => item.type !== 'rest').map((item) => item.date);
    if (new Set(nonRestDates).size !== nonRestDates.length) return;
    const plannedRuns = nextWorkouts.filter((item) => !['rest', 'strength', 'mobility'].includes(item.type));
    const weeklyTargetDistanceMeters = plannedRuns.length > 0 && plannedRuns.every((item) => item.distanceMeters != null)
      ? plannedRuns.reduce((sum, item) => sum + (item.distanceMeters ?? 0), 0)
      : null;
    onPlanChange({ ...displayPlan, workouts: nextWorkouts, weeklyTargetDistanceMeters });
  };
  const readinessControls = (session: PlannedWorkout) => <fieldset className="mt-3 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2">
    <legend className="sr-only">Tu sensación para esta sesión</legend>
    <label className="text-xs font-medium text-slate-700">Fatiga declarada<select className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-slate-950" value={session.feedback?.fatigue ?? latestReadiness?.fatigue ?? ''} onChange={(event) => editWorkout(session, { feedback: { fatigue: (event.target.value || null) as 'low' | 'moderate' | 'high' | null, painReported: session.feedback?.painReported ?? latestReadiness?.painReported ?? false, reportedAt: new Date().toISOString() } })}><option value="">Sin indicar</option><option value="low">Baja</option><option value="moderate">Moderada</option><option value="high">Alta</option></select></label>
    <label className="flex min-h-10 items-center gap-2 text-xs font-semibold text-slate-800"><input type="checkbox" checked={session.feedback?.painReported ?? latestReadiness?.painReported ?? false} onChange={(event) => editWorkout(session, { feedback: { fatigue: session.feedback?.fatigue ?? latestReadiness?.fatigue ?? null, painReported: event.target.checked, reportedAt: new Date().toISOString() } })} />He notado dolor o molestias</label>
    {session.feedback?.painReported && <p role="alert" className="text-xs font-semibold leading-5 text-red-800 sm:col-span-2">El motor propondrá descanso y no recomendará correr con dolor. Busca valoración de un profesional sanitario.</p>}
  </fieldset>;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 rounded-3xl bg-slate-100 p-4 pb-6 text-slate-950 shadow-xl shadow-black/10 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-300 pb-5">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-orange-ink">SG Running Club / Espacio personal</p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Tu entrenamiento.</h1>
          <p className="mt-2 text-sm text-slate-700">Datos guardados en este navegador; separados de la demostración.</p>
        </div>
        <button className={actionClass} onClick={onOpenSetup}>{goal ? 'Editar perfil y objetivo' : 'Configurar perfil'}</button>
      </header>

      {!profile || !goal ? (
        <Card className="space-y-4 border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-semibold text-slate-950">Configura tu punto de partida</h2>
          <p className="text-sm leading-6 text-slate-700">El plan se creará a partir de tus preferencias y actividades personales. No se copiarán datos de la demo.</p>
          <button className={actionClass} onClick={onOpenSetup}>Configurar entrenamiento</button>
        </Card>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-3" aria-label="Resumen personal">
            <Card className="border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Objetivo</p>
              <p className="mt-3 text-xl font-semibold text-slate-950">{goalNames[goal.kind]}</p>
              {goal.targetDate && <p className="mt-1 text-sm text-slate-700">Fecha objetivo: {formatDate(goal.targetDate, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
            </Card>
            <Card className="border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Carreras personales</p>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-950">{activities.length}</p>
              <p className="mt-1 text-xs text-slate-700">{totalKm.toFixed(1)} km registrados en total</p>
            </Card>
            <Card className="border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Tu referencia</p>
              {profile.personalBest ? <>
                <p className="mt-3 text-2xl font-semibold tabular-nums text-slate-950">{(profile.personalBest.distanceMeters / 1000).toFixed(1)} km</p>
                <p className="mt-1 text-xs text-slate-700">Marca que indicaste · {formatPaceSecondsPerKm(calculatePaceSecondsPerKm(profile.personalBest.distanceMeters, profile.personalBest.durationSeconds)) ?? 'ritmo no disponible'} min/km</p>
              </> : <>
                <p className="mt-3 text-lg font-semibold text-slate-950">{profile.approximateWeeklyDistanceKm == null ? 'Sin kilometraje estimado' : `${profile.approximateWeeklyDistanceKm} km/semana`}</p>
                <p className="mt-1 text-xs text-slate-700">{profile.approximateWeeklyDistanceKm == null ? 'Puedes añadirlo en tu perfil, si lo conoces.' : 'Kilometraje aproximado indicado por ti.'}</p>
              </>}
            </Card>
          </section>

          <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
            <Card className="overflow-hidden border-border bg-background p-4 text-foreground sm:p-6">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-primary">{displayPlan?.phases?.find((phase) => displayPlan.weekStart >= phase.startDate && displayPlan.weekStart <= phase.endDate)?.title ?? 'Plan de entrenamiento'}</p>
                  <h2 className="mt-1 text-lg font-semibold text-white">Semana del {formatDate(displayPlan?.weekStart ?? '', { day: 'numeric', month: 'short' })}</h2>
                </div>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {displayPlan?.planType === 'adaptive' ? 'Adaptado a tu historial' : 'Plan introductorio'}
                </span>
              </div>
              {displayPlan && <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Semana {displayPlan.programWeek ?? 1}{displayPlan.programWeeks ? ` de ${displayPlan.programWeeks}` : ''}</span>
                {displayPlan.weeksToGoal != null && <span>{displayPlan.weeksToGoal === 0 ? 'Objetivo esta semana' : `Faltan ${displayPlan.weeksToGoal} semanas`}</span>}
                {plans.filter((item) => item.goalId === displayPlan.goalId).length > 1 && <label className="ml-auto flex items-center gap-2">Consultar semana
                  <select aria-label="Consultar semana del plan" className="rounded-lg border border-border bg-background px-2 py-1 text-foreground" value={displayPlan.id} onChange={(event) => setSelectedPlanId(event.target.value)}>
                    {plans.filter((item) => item.goalId === displayPlan.goalId).sort((a, b) => a.weekStart.localeCompare(b.weekStart)).map((item) => <option key={item.id} value={item.id}>Semana {item.programWeek ?? item.weekStart.slice(5)}</option>)}
                  </select>
                </label>}
              </div>}
              {activePhase && <p className="mb-3 rounded-xl border border-border/70 bg-card/70 px-3 py-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-foreground">{activePhase.objective}</span>{activePhase.durationWeeks ? ` · ${activePhase.durationWeeks} semana(s)` : ''}{activePhase.plannedWeeklyDistanceMeters == null ? ' · sin objetivo de km hasta tener historial suficiente' : ` · volumen orientativo: ${(activePhase.plannedWeeklyDistanceMeters / 1000).toFixed(1)} km/semana`}{activePhase.sessionDistribution ? ` · ${activePhase.sessionDistribution}` : ''}</p>}
              {weekSummary ? (
                <>
                  <p className="mb-1 text-sm text-muted-foreground">Planificado frente a actividad personal registrada</p>
                  <div className="mt-2"><RunningTrackWidget weeklyGoal={{ type: 'weekly', target: weeklyTargetKm ?? 0, current: weekSummary.completedDistanceMeters / 1000 } satisfies Goal} runningKm={weekSummary.completedDistanceMeters / 1000} targetKnown={weeklyTargetKm != null} /></div>
                </>
              ) : <p className="mt-3 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">No hay datos suficientes para asignar kilometraje semanal sin inventarlo. Las sesiones introductorias se expresan por tiempo.</p>}
              <p className="mt-4 text-sm leading-6 text-muted-foreground">{displayPlan?.explanation ?? 'Completa el perfil para generar una propuesta semanal.'}</p>
              {nextSession && <div className="mt-4 rounded-xl border border-primary/30 bg-primary/10 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Próxima sesión · {formatDate(nextSession.session.date)}</p>
                <p className="mt-1 font-semibold text-white">{nextSession.session.type === 'long' ? 'Tirada larga' : nextSession.session.type === 'quality' ? 'Trabajo controlado' : 'Carrera suave'}</p>
                <p className="mt-1 text-sm text-muted-foreground">{distanceLabel(nextSession.session.distanceMeters)}{nextSession.session.durationSeconds != null ? ` · ${Math.round(nextSession.session.durationSeconds / 60)} min propuestos` : ''}</p>
              </div>}
            </Card>

            <Card className="border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-widest text-brand-orange-ink">Actividad real</p><h2 className="mt-1 text-lg font-semibold text-slate-950">Últimas cuatro semanas</h2></div>
                <span className="text-xs text-slate-700">km por semana</span>
              </div>
              {activities.length ? <div className="mt-6 grid grid-cols-4 items-end gap-3" role="img" aria-label={`Kilómetros registrados en las últimas cuatro semanas: ${weeklyHistory.map((week) => week.km.toFixed(1)).join(', ')}`}>
                {weeklyHistory.map((week) => <div key={week.start.toISOString()} className="flex min-w-0 flex-col items-center gap-2">
                  <span className="text-xs font-semibold tabular-nums text-slate-800">{week.km.toFixed(1)}</span>
                  <div className="flex h-28 w-full items-end rounded-t-lg bg-background"><div className="w-full rounded-t-lg bg-brand-orange" style={{ height: `${Math.max(week.km > 0 ? 8 : 0, week.km / maximumWeek * 100)}%` }} /></div>
                  <span className="text-[10px] font-medium text-slate-700">{new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(week.start)}</span>
                </div>)}
              </div> : <p className="mt-6 rounded-xl border border-dashed border-slate-300 px-4 py-7 text-center text-sm leading-6 text-slate-700">Aún no hay actividad personal para mostrar una evolución.</p>}
              {distanceGoalKm && activities.length > 0 && <p className="mt-4 text-xs leading-5 text-slate-700">Tu carrera más larga registrada: {longestRunKm.toFixed(1)} km de {distanceGoalKm} km del objetivo. Es una comparación de distancia, no una estimación de preparación para competir.</p>}
            </Card>
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-widest text-brand-orange-ink">Calendario editable</p><h2 className="mt-1 text-lg font-semibold text-slate-950">Sesiones y descanso</h2></div>
              <p className="text-xs text-slate-700">Marca estados, cambia tipo o mueve una sesión a otro día disponible.</p>
            </div>
            {activePlan.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {activePlan.map(({ session, completedRun, overdue }) => (
                <Card key={session.id} className="border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-700">{formatDate(session.date)}</p><h3 className="mt-1 font-semibold text-slate-950">{workoutLabel(session.type)}</h3></div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${session.type === 'rest' ? 'bg-slate-200 text-slate-800' : completedRun || session.status === 'completed' ? 'bg-orange-100 text-brand-orange-ink' : session.status === 'skipped' || overdue ? 'bg-slate-200 text-slate-800' : 'bg-orange-100 text-brand-orange-ink'}`}>{session.type === 'rest' ? 'Descanso' : completedRun || session.status === 'completed' ? 'Completada' : session.status === 'skipped' ? 'Omitida' : overdue ? 'No registrada' : 'Pendiente'}</span>
                  </div>
                  {session.type !== 'rest' && <p className="mt-3 text-sm font-semibold tabular-nums text-slate-950">{completedRun ? `Registraste ${(completedRun.distanceMeters / 1000).toFixed(1)} km` : distanceLabel(session.distanceMeters)}{!completedRun && session.durationSeconds != null ? ` · ${Math.round(session.durationSeconds / 60)} min propuestos` : ''}</p>}
                  {session.objective && <p className="mt-2 text-xs font-semibold text-slate-800">Objetivo: {session.objective}</p>}
                  <p className="mt-2 text-xs leading-5 text-slate-700">{session.explanation}</p>
                  {session.type !== 'rest' && <>
                    <p className="mt-2 text-xs font-semibold text-slate-700">Intensidad: {session.intensity ?? 'Cómoda y conversacional; sin ritmo objetivo.'}{session.recovery ? ` ${session.recovery}` : ''}</p>
                    {session.steps && <p className="mt-2 text-xs leading-5 text-slate-700">Estructura: {session.steps}</p>}
                    {onPlanChange && <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-700">Tipo de sesión<select className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-slate-950" value={session.type} onChange={(event) => replaceWorkout(session, event.target.value as TrainingSessionType)}><option value="easy">Suave</option><option value="recovery">Recuperación</option><option value="long">Tirada larga</option><option value="quality">Trabajo controlado</option>{displayPlan?.planType === 'adaptive' && profile.level !== 'beginner' && <option value="tempo">Ritmo controlado</option>}{displayPlan?.planType === 'adaptive' && profile.level === 'advanced' && (displayPlan?.inputSummary.recentRunCount ?? 0) >= 8 && <><option value="intervals">Intervalos</option><option value="hills">Cuestas</option></>}<option value="strength">Fuerza opcional</option><option value="mobility">Movilidad opcional</option></select></label>
                      <label className="text-xs font-medium text-slate-700">Mover al día<select className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-slate-950" value={session.date} onChange={(event) => editWorkout(session, { date: event.target.value, status: 'modified' })}>{(profile?.availableWeekdays ?? []).map((weekday) => { const date = localDate(displayPlan!.weekStart); date.setDate(date.getDate() + weekday - 1); const value = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; return <option key={weekday} value={value}>{formatDate(value)}</option>; })}</select></label>
                      <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="button" className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800" onClick={() => editWorkout(session, { status: 'completed' })}>Marcar completada</button><button type="button" className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800" onClick={() => editWorkout(session, { status: 'skipped' })}>Marcar omitida</button><button type="button" className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800" onClick={() => editWorkout(session, { status: 'planned' })}>Restablecer</button></div>
                      {readinessControls(session)}
                    </div>}
                  </>}
                  {session.type === 'rest' && onPlanChange && readinessControls(session)}
                </Card>
              ))}
            </div> : <Card className="border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 shadow-sm">No hay días disponibles seleccionados. Actualiza tu perfil para generar sesiones.</Card>}
            {weekSummary && <p className="mt-3 text-xs text-slate-700">Sesiones registradas en las fechas del plan: {weekSummary.completedSessions}/{weekSummary.plannedSessions}. {weekSummary.missedSessions ? `${weekSummary.missedSessions} fecha(s) pasada(s) sin actividad registrada; no se compensan automáticamente.` : ''}</p>}
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-bold uppercase tracking-widest text-slate-800">Actividad personal reciente</h2><button className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-orange-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" onClick={onOpenSetup}>Editar objetivo</button></div>
            {activities.length ? <div className="grid gap-3">{activities.slice(0, 3).map((run) => <Card key={run.id} className="flex flex-wrap items-center justify-between gap-3 border-slate-200 bg-white p-4 shadow-sm"><div><p className="font-semibold text-slate-950">{run.notes?.trim() || 'Carrera manual'}</p><p className="text-xs font-medium text-slate-700">{formatDate(run.date, { day: 'numeric', month: 'long', year: 'numeric' })}</p></div><div className="text-right"><p className="font-semibold tabular-nums text-slate-950">{(run.distanceMeters / 1000).toFixed(2)} km</p><p className="text-xs font-medium text-slate-700">{formatPaceSecondsPerKm(calculatePaceSecondsPerKm(run.distanceMeters, run.durationSeconds)) ?? '—'} min/km</p></div></Card>)}</div> : <Card className="border-slate-200 bg-white p-5 text-sm leading-6 text-slate-700 shadow-sm">Aún no has añadido carreras personales. Regístralas desde Historial.</Card>}
          </section>
        </>
      )}
    </div>
  );
}
