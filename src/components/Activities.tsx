import React, { useState } from 'react';
import type { Activity } from '../types';
import { formatDate, getPaceLabel } from '../utils/formatters';
import { Activity as ActivityIcon, ChevronRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { ManualRunActivity } from '../types/rundash';

interface ActivitiesProps {
  activities: Activity[];
  onCreate?: (activity: ManualRunActivity) => Promise<void>;
  onUpdate?: (activity: ManualRunActivity) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

type ActivityRow = Activity & { source?: 'manual'; createdAt?: string };
const filterLabels = { all: 'Todas', running: 'Carreras', cycling: 'Ciclismo' };
const todayLocal = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };

const Activities: React.FC<ActivitiesProps> = ({ activities, onCreate, onUpdate, onDelete }) => {
  const [filter, setFilter] = useState<'all' | 'running' | 'cycling'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityRow | null>(null);
  const [date, setDate] = useState(todayLocal);
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [saveError, setSaveError] = useState('');
  const isPersonal = Boolean(onCreate && onUpdate && onDelete);
  const filtered = activities.filter((activity) => filter === 'all' || activity.type.toLowerCase() === filter);
  const fieldClass = `mt-1 w-full rounded-lg border px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${isPersonal ? 'border-slate-300 bg-white text-slate-950 placeholder:text-slate-600 focus-visible:border-brand-orange-ink' : 'border-border bg-background text-white placeholder:text-muted-foreground'}`;

  const resetForm = () => { setEditing(null); setDate(todayLocal()); setDistance(''); setDuration(''); setNotes(''); setSaveError(''); };
  const openEdit = (activity: Activity) => {
    setEditing(activity as ActivityRow);
    setDate(activity.date.slice(0, 10));
    setDistance(String(activity.distance));
    setDuration(String(Number((activity.duration / 60).toFixed(2))));
    setNotes(activity.title === 'Carrera manual' ? '' : activity.title);
    setFormOpen(true);
  };
  const submitManual = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const distanceMeters = Number(distance) * 1000;
    const durationSeconds = Math.round(Number(duration) * 60);
    if (!date || date > todayLocal() || !Number.isFinite(distanceMeters) || distanceMeters <= 0 || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      setSaveError('Indica fecha, distancia y duración válidas.');
      return;
    }
    const now = new Date().toISOString();
    const activity: ManualRunActivity = {
      id: editing?.source === 'manual' ? editing.id : crypto.randomUUID(), date, distanceMeters, durationSeconds,
      notes: notes.trim() || null, source: 'manual', createdAt: editing?.createdAt ?? now, updatedAt: now,
    };
    try {
      if (editing) await onUpdate?.(activity);
      else await onCreate?.(activity);
      setFormOpen(false);
      resetForm();
    } catch {
      setSaveError('No se pudo guardar la carrera localmente.');
    }
  };
  const removeActivity = async (id: string) => {
    if (!window.confirm('¿Eliminar esta carrera personal?')) return;
    try { await onDelete?.(id); }
    catch { setSaveError('No se pudo eliminar la carrera localmente.'); }
  };

  return (
    <div className={`mx-auto max-w-7xl space-y-6 rounded-3xl p-4 sm:p-6 ${isPersonal ? 'bg-slate-100 text-slate-950 shadow-xl shadow-black/10' : 'text-white'}`}>
      <header className={`flex flex-col justify-between gap-4 pb-5 md:flex-row md:items-end ${isPersonal ? 'border-b border-slate-300' : 'border-b border-border'}`}>
        <div>
          <h2 className={`text-3xl font-black tracking-tight uppercase italic ${isPersonal ? 'text-slate-950' : 'text-white'}`}>Historial</h2>
          <p className={`mt-1 text-sm font-medium ${isPersonal ? 'text-slate-700' : 'text-muted-foreground'}`}>Análisis de tus sesiones registradas.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Filtrar actividades" className={`flex rounded-xl border p-1 ${isPersonal ? 'border-slate-300 bg-white' : 'border-border bg-background'}`}>
            {(isPersonal ? ['all', 'running'] as const : ['all', 'running', 'cycling'] as const).map((item) => (
              <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${filter === item ? 'bg-primary text-primary-foreground' : isPersonal ? 'text-slate-800 hover:bg-slate-100' : 'text-muted-foreground hover:bg-accent'}`}>
                {filterLabels[item]}
              </button>
            ))}
          </div>
          {isPersonal && <button type="button" onClick={() => { resetForm(); setFormOpen((open) => !open); }} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-slate-100">{formOpen ? 'Cerrar formulario' : 'Añadir carrera'}</button>}
        </div>
      </header>

      {isPersonal && formOpen && (
        <form onSubmit={submitManual} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-semibold text-slate-800">Fecha<input required type="date" max={todayLocal()} value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} /></label>
          <label className="text-xs font-semibold text-slate-800">Distancia (km)<input required type="number" min="0.01" step="0.01" value={distance} onChange={(event) => setDistance(event.target.value)} className={fieldClass} /></label>
          <label className="text-xs font-semibold text-slate-800">Duración (minutos)<input required type="number" min="0.1" step="0.1" value={duration} onChange={(event) => setDuration(event.target.value)} className={fieldClass} /></label>
          <label className="text-xs font-semibold text-slate-800">Observaciones (opcional)<input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} className={fieldClass} /></label>
          <div className="flex flex-wrap items-end gap-2">
            <button className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{editing ? 'Guardar cambios' : 'Registrar carrera'}</button>
            {editing && <button type="button" onClick={resetForm} className="rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Cancelar</button>}
          </div>
          {saveError && <p role="alert" className="text-sm font-medium text-destructive sm:col-span-2">{saveError}</p>}
        </form>
      )}

      {filtered.length ? (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((activity) => (
            <Dialog key={activity.id}>
              <Card className={`flex items-center justify-between gap-3 p-4 transition-colors ${isPersonal ? 'border-slate-200 bg-white text-slate-950 shadow-sm hover:border-brand-orange/50' : 'hover:border-primary/40'}`}>
                <DialogTrigger render={<button type="button" className="flex min-w-0 flex-1 items-center gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                  <div className={`grid size-11 shrink-0 place-items-center rounded-xl border ${isPersonal ? 'border-brand-orange/30 bg-orange-50' : 'border-border bg-background'}`}><ActivityIcon size={20} className={isPersonal ? 'text-brand-orange-ink' : 'text-primary'} /></div>
                  <div className="min-w-0 text-left">
                    <h4 className={`truncate text-sm font-bold ${isPersonal ? 'text-slate-950' : 'text-white'}`}>{activity.title}</h4>
                    <p className={`mt-1 text-xs font-medium ${isPersonal ? 'text-slate-700' : 'text-muted-foreground'}`}>{formatDate(activity.date)} · {activity.type}</p>
                  </div>
                </button>} />
                <div className="flex shrink-0 items-center gap-3">
                  <p className={`text-sm font-bold tabular-nums ${isPersonal ? 'text-slate-950' : 'text-white'}`}>{activity.distance} <span className={`text-xs ${isPersonal ? 'text-slate-700' : 'text-muted-foreground'}`}>km</span></p>
                  {isPersonal && <span className="flex items-center gap-2">
                    <button type="button" aria-label={`Editar ${activity.title}`} onClick={(event) => { event.stopPropagation(); openEdit(activity); }} className="rounded-md px-1.5 py-1 text-xs font-semibold text-brand-orange-ink hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Editar</button>
                    <button type="button" aria-label={`Borrar ${activity.title}`} onClick={(event) => { event.stopPropagation(); void removeActivity(activity.id); }} className="min-h-10 rounded-md px-2 py-1 text-xs font-semibold text-destructive hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive">Borrar</button>
                  </span>}
                  <ChevronRight size={18} className={isPersonal ? 'text-slate-600' : 'text-muted-foreground'} />
                </div>
              </Card>
              <DialogContent className={isPersonal ? 'border-slate-200 bg-white text-slate-950' : 'border-border bg-background text-foreground'}>
                <DialogHeader><DialogTitle className={`text-xl font-black uppercase italic ${isPersonal ? 'text-slate-950' : 'text-white'}`}>{activity.title}</DialogTitle></DialogHeader>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className={`rounded-xl border p-4 ${isPersonal ? 'border-slate-200 bg-slate-50' : 'border-border bg-card'}`}><p className={`text-xs font-bold uppercase tracking-widest ${isPersonal ? 'text-slate-700' : 'text-muted-foreground'}`}>Distancia</p><p className={`mt-1 text-lg font-black ${isPersonal ? 'text-slate-950' : 'text-white'}`}>{activity.distance} km</p></div>
                  <div className={`rounded-xl border p-4 ${isPersonal ? 'border-slate-200 bg-slate-50' : 'border-border bg-card'}`}><p className={`text-xs font-bold uppercase tracking-widest ${isPersonal ? 'text-slate-700' : 'text-muted-foreground'}`}>Ritmo</p><p className={`mt-1 text-lg font-black ${isPersonal ? 'text-slate-950' : 'text-white'}`}>{activity.pace} {getPaceLabel(activity.type)}</p></div>
                </div>
              </DialogContent>
            </Dialog>
          ))}
        </div>
      ) : (
        <Card className={`p-6 text-sm leading-6 ${isPersonal ? 'border-slate-200 bg-white text-slate-700 shadow-sm' : 'border-border bg-card text-muted-foreground'}`}>
          {isPersonal ? 'Todavía no hay carreras personales. Añade tu primera actividad para verla aquí.' : 'No hay actividades para mostrar con este filtro.'}
        </Card>
      )}
    </div>
  );
};

export default Activities;
