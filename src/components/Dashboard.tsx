import React from 'react';
import type { Activity, AthleteProfile, Goals, TrainingDay } from '../types';
import { Activity as ActivityIcon, CalendarDays, Clock3, Footprints, Target, Timer, Zap } from 'lucide-react';
import { RunningTrackWidget } from './RunningTrackWidget';
import ProfileCard from './ProfileCard';
import TrainingCalendar from './TrainingCalendar';
import { StravaConnect } from './StravaConnect';
import { Card } from '@/components/ui/card';

interface DashboardProps {
  activities: Activity[];
  goals: Goals;
  profile: AthleteProfile;
  trainingDays: TrainingDay[];
}

interface StatCardProps {
  title: string;
  value: string;
  unit: string;
  icon: React.ElementType;
  accent?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, unit, icon: Icon, accent }) => (
  <Card className="group flex min-h-36 flex-col justify-between border-border/70 bg-card/80 p-5 sm:p-6">
    <div className="flex items-center justify-between">
      <span className="text-xs font-bold uppercase tracking-widest !text-muted-foreground">{title}</span>
      <span className={`grid size-9 place-items-center rounded-xl border ${accent ? 'border-primary/20 bg-primary/10 !text-primary' : 'border-border bg-background/70 !text-muted-foreground'}`}>
        <Icon size={17} strokeWidth={1.8} />
      </span>
    </div>
    <div className="mt-5 flex items-baseline gap-2">
      <span className="text-3xl font-semibold tracking-tight !text-white tabular-nums sm:text-4xl">{value}</span>
      <span className="text-xs font-semibold uppercase tracking-widest !text-muted-foreground">{unit}</span>
    </div>
  </Card>
);

const parseLocalDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
};

const Dashboard: React.FC<DashboardProps> = ({ activities, goals, profile, trainingDays }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - 6);

  const activitiesThisWeek = activities.filter((activity) => {
    const date = parseLocalDate(activity.date);
    return activity.type === 'Running' && date >= weekStart && date <= today;
  });
  const weeklyRunningKm = activitiesThisWeek.reduce((total, activity) => total + activity.distance, 0);
  const currentMonthActivities = activities.filter((activity) => {
    const date = parseLocalDate(activity.date);
    return activity.type === 'Running' && date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth();
  });
  const monthlyKm = currentMonthActivities.reduce((total, activity) => total + activity.distance, 0);
  const totalDuration = activities.reduce((total, activity) => total + activity.duration, 0);
  const pendingSessions = trainingDays.filter((day) => !day.completed && parseLocalDate(day.date) >= today);
  const nextSession = pendingSessions[0];
  const dateLabel = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-6 animate-in fade-in duration-500 sm:gap-8">
      <header className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between sm:pb-6">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <img src="/brand/03-rundash-logo-horizontal-transparente.png" alt="RUNDASH" className="hidden h-10 w-auto sm:block" />
            <img src="/brand/01-rundash-R-transparente.png" alt="" className="size-8 sm:hidden" />
            <span className="text-xs font-bold uppercase tracking-widest !text-primary">SG Running Club <span className="mx-2 text-border">/</span> Performance</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight !text-white sm:text-4xl">Dashboard<span className="!text-primary">.</span></h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium capitalize !text-muted-foreground">
          <CalendarDays size={15} className="!text-primary" />
          <span>{dateLabel}</span>
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-12 xl:gap-6" aria-label="Progreso y perfil">
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-background via-card to-background p-5 shadow-2xl shadow-black/20 sm:p-7 xl:col-span-8 xl:p-8">
          <div className="pointer-events-none absolute -right-28 -top-32 size-80 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative mb-3 flex items-start justify-between gap-3 sm:mb-1">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest !text-primary">Training load</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight !text-white sm:text-2xl">Tu ritmo, en pista</h2>
            </div>
            <span className="shrink-0 rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider !text-muted-foreground">Últimos 7 días</span>
          </div>
          <RunningTrackWidget weeklyGoal={goals.weekly} runningKm={weeklyRunningKm} />
        </div>
        <div className="xl:col-span-4">
          <ProfileCard profile={profile} />
        </div>
      </section>

      <section aria-label="Métricas de rendimiento">
        <div className="mb-3 flex items-center gap-2 px-1">
          <ActivityIcon size={14} className="!text-primary" />
          <h2 className="text-xs font-bold uppercase tracking-widest !text-muted-foreground">Rendimiento registrado</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard title="Running · 7 días" value={weeklyRunningKm.toFixed(1)} unit="km" icon={Footprints} accent />
          <StatCard title="Running · mes" value={monthlyKm.toFixed(1)} unit="km" icon={Target} />
          <StatCard title="Actividades" value={String(activities.length)} unit="cargadas" icon={Zap} />
          <StatCard title="Tiempo activo" value={String(Math.floor(totalDuration / 3600))} unit="horas" icon={Timer} />
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-12 lg:gap-6" aria-label="Plan de entrenamiento">
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2 px-1">
            <Target size={15} className="!text-primary" />
          <h2 className="text-xs font-bold uppercase tracking-widest !text-muted-foreground">Próximo entrenamiento</h2>
          </div>
          {nextSession ? (
            <Card className="h-full border-primary/20 bg-gradient-to-br from-card to-background p-6 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-wider !text-primary">{nextSession.dayOfWeek} · {new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(parseLocalDate(nextSession.date))}</p>
              <h3 className="mt-5 text-2xl font-semibold tracking-tight !text-white">{nextSession.title}</h3>
              <p className="mt-2 text-sm !text-muted-foreground">{nextSession.type} <span className="px-1 text-border">/</span> Intensidad {nextSession.intensity.toLowerCase()}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                {nextSession.plannedDistance != null && <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-sm font-semibold tabular-nums !text-white"><Footprints size={15} className="!text-primary" />{nextSession.plannedDistance} km</span>}
                {nextSession.plannedDuration && <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-sm font-semibold !text-white"><Clock3 size={15} className="!text-muted-foreground" />{nextSession.plannedDuration}</span>}
              </div>
            </Card>
          ) : (
            <Card className="flex h-full min-h-48 flex-col justify-center border-border/70 bg-card/70 p-6 sm:p-7">
              <span className="mb-4 grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 !text-primary"><Target size={18} /></span>
              <p className="text-sm font-semibold !text-white">No hay sesiones futuras en el plan</p>
              <p className="mt-2 max-w-sm text-xs leading-5 !text-muted-foreground">Cuando añadas nuevos entrenamientos, el próximo objetivo aparecerá aquí.</p>
            </Card>
          )}
        </div>
        <div className="lg:col-span-7">
          <TrainingCalendar days={trainingDays} />
        </div>
      </section>

      <section aria-label="Conexión con Strava" className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7">
          <StravaConnect />
        </div>
        <Card className="flex flex-col justify-between gap-4 border-border/70 bg-card/60 p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider !text-muted-foreground">Objetivo del mes</p>
            <p className="mt-2 text-sm font-medium !text-white">{profile.primaryGoalText}</p>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="text-2xl font-semibold tabular-nums !text-white">{monthlyKm.toFixed(1)}<span className="ml-1 text-xs font-medium !text-muted-foreground">/ {profile.monthlyRunningGoal} km</span></p>
            <svg className="mt-2 h-1.5 w-full sm:w-36" viewBox="0 0 100 2" preserveAspectRatio="none" role="progressbar" aria-label="Progreso del objetivo mensual" aria-valuenow={monthlyKm} aria-valuemax={profile.monthlyRunningGoal}>
              <rect width="100" height="2" rx="1" fill="var(--color-background)" />
              <rect width={Math.min(100, profile.monthlyRunningGoal > 0 ? monthlyKm / profile.monthlyRunningGoal * 100 : 0)} height="2" rx="1" fill="var(--color-primary)" />
            </svg>
          </div>
        </Card>
      </section>
    </div>
  );
};

export default Dashboard;
