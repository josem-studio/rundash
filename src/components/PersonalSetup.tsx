import { useEffect, useState } from 'react';
import type { GoalKind, RunnerLevel, RunnerProfile, TrainingGoal, Weekday } from '../types/rundash';
import { LOCAL_RUNNER_PROFILE_ID } from '../services/local/schema';
import { IndexedDbRundashRepository } from '../services/local/IndexedDbRundashRepository';
import { Card } from '@/components/ui/card';
import { formatPaceSecondsPerKm } from '../utils/pace';

interface Props {
  profile: RunnerProfile | null;
  goal: TrainingGoal | null;
  onSaved: () => Promise<void>;
  onExport: () => Promise<void>;
  onDeleteAll: () => Promise<void>;
}

const goalOptions: { value: GoalKind; label: string }[] = [
  { value: '10k', label: 'Preparar 10K' },
  { value: 'half-marathon', label: 'Preparar media maratón (21K)' },
  { value: 'marathon', label: 'Preparar maratón (42K)' },
  { value: 'personal-best', label: 'Mejorar marca' },
  { value: 'habit', label: 'Crear hábito' },
  { value: 'endurance', label: 'Mejorar resistencia' },
];
const weekdays: { value: Weekday; label: string }[] = [
  { value: 1, label: 'L' }, { value: 2, label: 'M' }, { value: 3, label: 'X' },
  { value: 4, label: 'J' }, { value: 5, label: 'V' }, { value: 6, label: 'S' }, { value: 7, label: 'D' },
];
const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-950 shadow-sm placeholder:text-slate-600 focus-visible:border-brand-orange-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600';
const labelClass = 'block space-y-1.5 text-xs font-semibold uppercase tracking-wider text-slate-800';

export default function PersonalSetup({ profile, goal, onSaved, onExport, onDeleteAll }: Props) {
  const [level, setLevel] = useState<RunnerLevel>(profile?.level ?? 'beginner');
  const [available, setAvailable] = useState<Weekday[]>(profile?.availableWeekdays ?? []);
  const [weeklyKm, setWeeklyKm] = useState(profile?.approximateWeeklyDistanceKm?.toString() ?? '');
  const [pace, setPace] = useState(formatPaceSecondsPerKm(profile?.currentPaceSecondsPerKm ?? null) ?? '');
  const [pbDistance, setPbDistance] = useState(profile?.personalBest ? String(profile.personalBest.distanceMeters / 1000) : '');
  const [pbDuration, setPbDuration] = useState(profile?.personalBest ? String(Number((profile.personalBest.durationSeconds / 60).toFixed(2))) : '');
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? 'habit');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setLevel(profile?.level ?? 'beginner');
    setAvailable(profile?.availableWeekdays ?? []);
    setWeeklyKm(profile?.approximateWeeklyDistanceKm?.toString() ?? '');
    setPace(formatPaceSecondsPerKm(profile?.currentPaceSecondsPerKm ?? null) ?? '');
    setPbDistance(profile?.personalBest ? String(profile.personalBest.distanceMeters / 1000) : '');
    setPbDuration(profile?.personalBest ? String(Number((profile.personalBest.durationSeconds / 60).toFixed(2))) : '');
    setKind(goal?.kind ?? 'habit');
    setTargetDate(goal?.targetDate ?? '');
  }, [profile, goal]);

  const toggleDay = (day: Weekday) => setAvailable((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort());
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setNotice('');
    if (available.length === 0) {
      setFormError('Selecciona al menos un día disponible para generar sesiones.');
      return;
    }
    const weeklyKmNumber = Number(weeklyKm);
    if (weeklyKm.trim() && (!Number.isFinite(weeklyKmNumber) || weeklyKmNumber < 0)) {
      setFormError('El kilometraje semanal debe ser un número válido igual o mayor que cero.');
      return;
    }
    const paceMatch = pace.trim().match(/^(\d{1,2}):([0-5]\d)$/);
    if (pace.trim() && !paceMatch) {
      setFormError('Escribe el ritmo como minutos:segundos por kilómetro, por ejemplo 5:30.');
      return;
    }
    const hasPbDistance = pbDistance.trim() !== '';
    const hasPbDuration = pbDuration.trim() !== '';
    const pbKm = Number(pbDistance);
    const pbMinutes = Number(pbDuration);
    if (hasPbDistance !== hasPbDuration || (hasPbDistance && (!Number.isFinite(pbKm) || pbKm <= 0 || !Number.isFinite(pbMinutes) || pbMinutes <= 0))) {
      setFormError('Para guardar una marca, indica una distancia y un tiempo válidos. Puedes dejar ambos vacíos.');
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const paceSeconds = paceMatch ? Number(paceMatch[1]) * 60 + Number(paceMatch[2]) : null;
      const nextProfile: RunnerProfile = {
        id: LOCAL_RUNNER_PROFILE_ID,
        level,
        availableWeekdays: available,
        approximateWeeklyDistanceKm: weeklyKm.trim() ? weeklyKmNumber : null,
        currentPaceSecondsPerKm: paceSeconds,
        ...(pbKm > 0 && pbMinutes > 0 ? { personalBest: { distanceMeters: pbKm * 1000, durationSeconds: Math.round(pbMinutes * 60) } } : {}),
        createdAt: profile?.createdAt ?? now,
        updatedAt: now,
      };
      const repository = new IndexedDbRundashRepository();
      await repository.saveRunnerProfile(nextProfile);
      const nextGoal: TrainingGoal = {
        id: goal?.id ?? crypto.randomUUID(),
        kind,
        targetDate: targetDate || null,
        targetTimeSeconds: null,
        status: 'active',
        createdAt: goal?.createdAt ?? now,
        updatedAt: now,
      };
      await repository.saveGoal(nextGoal);
      await onSaved();
      setNotice('Perfil y objetivo guardados localmente.');
    } catch {
      setNotice('No se pudieron guardar los datos en este navegador.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 rounded-3xl bg-slate-100 p-4 text-slate-950 shadow-xl shadow-black/10 sm:p-6 lg:p-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-orange-ink">Espacio personal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{profile ? 'Tu perfil de corredor' : 'Configura tu entrenamiento'}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-700">Solo se guardan los datos que introduces. Las actividades y métricas de la demo no se copian aquí.</p>
      </header>

      <form onSubmit={submit} className="space-y-5">
        <Card className="grid gap-5 border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6">
          <label className={labelClass}>Objetivo
            <select className={fieldClass} value={kind} onChange={(e) => setKind(e.target.value as GoalKind)}>{goalOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
          </label>
          <label className={labelClass}>Fecha objetivo (opcional)
            <input className={fieldClass} type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </label>
          <label className={labelClass}>Nivel
            <select className={fieldClass} value={level} onChange={(e) => setLevel(e.target.value as RunnerLevel)}><option value="beginner">Inicial</option><option value="intermediate">Intermedio</option><option value="advanced">Avanzado</option></select>
          </label>
          <label className={labelClass}>Km semanales aproximados (opcional)
            <input className={fieldClass} type="number" min="0" step="0.1" value={weeklyKm} onChange={(e) => setWeeklyKm(e.target.value)} placeholder="No lo sé" />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-800">Días disponibles</legend>
            <div className="flex flex-wrap gap-2">{weekdays.map((day) => <button key={day.value} type="button" aria-label={`Entrenar ${day.label}`} aria-pressed={available.includes(day.value)} onClick={() => toggleDay(day.value)} className={`grid size-10 place-items-center rounded-full border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${available.includes(day.value) ? 'border-primary bg-primary text-primary-foreground hover:brightness-95' : 'border-slate-300 bg-white text-slate-800 hover:border-slate-500'}`}>{day.label}</button>)}</div>
          </fieldset>
          <label className={labelClass}>Ritmo actual min/km (opcional)
            <input className={fieldClass} inputMode="numeric" value={pace} onChange={(e) => setPace(e.target.value)} placeholder="m:ss; puedes dejarlo vacío" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClass}>Marca: distancia km
              <input className={fieldClass} type="number" min="0" step="0.001" value={pbDistance} onChange={(e) => setPbDistance(e.target.value)} placeholder="Opcional" />
            </label>
            <label className={labelClass}>Tiempo (minutos)
              <input className={fieldClass} type="number" min="0" step="0.1" value={pbDuration} onChange={(e) => setPbDuration(e.target.value)} placeholder="Opcional" />
            </label>
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-white">{saving ? 'Guardando…' : 'Guardar perfil y objetivo'}</button>
          {notice && <span role="status" className="text-sm font-medium text-brand-orange-ink">{notice}</span>}
          {formError && <p role="alert" className="text-sm font-semibold text-destructive">{formError}</p>}
        </div>
      </form>

      <Card className="space-y-3 border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-950">Tus datos locales</h2>
        <p className="text-sm leading-6 text-slate-700">Exporta una copia JSON o elimina los datos personales guardados en este navegador.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="min-h-11 rounded-xl border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" onClick={async () => { try { await onExport(); setNotice('Exportación JSON iniciada.'); } catch { setFormError('No se pudieron exportar los datos locales.'); } }}>Exportar datos</button>
          <button type="button" className="rounded-xl border border-destructive bg-white px-4 py-2 text-sm font-semibold text-destructive transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive focus-visible:ring-offset-2" onClick={() => void onDeleteAll()}>Borrar datos locales</button>
        </div>
      </Card>
    </div>
  );
}
