import React from 'react';
import type { AthleteProfile, Goals, TrainingDay, Activity } from '../types';
import { RunningTrackWidget } from './RunningTrackWidget';
import TrainingCalendar from './TrainingCalendar';
import { Calendar, Target } from 'lucide-react';

interface GoalsProps {
  profile: AthleteProfile;
  goals: Goals;
  trainingDays: TrainingDay[];
  activities: Activity[];
}

const Goals: React.FC<GoalsProps> = ({ profile, goals, trainingDays, activities }) => {
  const runningKm = trainingDays
    .filter((d) => d.type === 'Running')
    .reduce((acc, d) => acc + (d.plannedDistance || 0), 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <header>
        <h2 className="text-3xl font-extrabold text-foreground tracking-tight">Objetivos</h2>
        <p className="mt-1 text-sm text-muted-foreground">Define y monitorea tus metas deportivas.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <RunningTrackWidget weeklyGoal={goals.weekly} activities={activities} />
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center space-x-3 mb-6">
              <Target size={20} className="text-primary" />
              <h3 className="text-lg font-bold text-card-foreground">Configuración de Objetivo</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Objetivo Principal</label>
                <input
                  type="text"
                  value={profile.primaryGoalText}
                  disabled
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary disabled:bg-accent disabled:text-muted-foreground"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Disciplina</label>
                <select
                  disabled
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary disabled:bg-accent disabled:text-muted-foreground"
                >
                  <option>Running</option>
                  <option>Ciclismo</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Km Semanales</label>
                <input
                  type="number"
                  value={profile.weeklyRunningGoal}
                  disabled
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary disabled:bg-accent disabled:text-muted-foreground"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Frecuencia</label>
                <input
                  type="number"
                  value="4"
                  disabled
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary disabled:bg-accent disabled:text-muted-foreground"
                />
              </div>
            </div>

            <p className="mt-4 text-xs italic text-muted-foreground">
              Los objetivos mostrados aquí pertenecen a la demostración y son de solo lectura. Configura objetivos propios desde el espacio personal.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center space-x-3 mb-6">
              <Calendar size={20} className="text-primary" />
              <h3 className="text-lg font-bold text-card-foreground">Plan Semanal Proyectado</h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-background p-4">
                <span className="text-xs text-muted-foreground">Km Running Programados</span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-primary">{runningKm.toFixed(1)} km</p>
              </div>
              <div className="rounded-xl border border-border bg-background p-4">
                <span className="text-xs text-muted-foreground">Sesiones Programadas</span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-foreground">{trainingDays.length}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <TrainingCalendar days={trainingDays} />
    </div>
  );
};

export default Goals;
