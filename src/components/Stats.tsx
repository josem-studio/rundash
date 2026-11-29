import React from 'react';
import type { Activity } from '../types';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Activity as ActivityIcon, Clock, HeartPulse } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/card';

interface StatsProps {
  activities: Activity[];
  variant?: 'demo' | 'personal';
}

interface StatCardProps {
  title: string;
  value: string | number;
  unit: string;
  icon: React.ElementType;
  personal: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, unit, icon: Icon, personal }) => (
  <Card className={`flex flex-col justify-between p-5 ${personal ? 'border-slate-200 bg-white shadow-sm' : 'border-border bg-background'}`}>
    <div className="mb-4 flex items-center gap-3">
      <span className={`rounded-xl border p-2 ${personal ? 'border-brand-orange/30 bg-orange-50 text-brand-orange-ink' : 'border-primary/20 bg-primary/10 text-primary'}`}><Icon size={18} /></span>
      <span className={`text-[10px] font-black uppercase tracking-widest ${personal ? 'text-slate-700' : 'text-muted-foreground'}`}>{title}</span>
    </div>
    <div className="flex items-baseline gap-1.5">
      <span className={`text-2xl font-black tracking-tight tabular-nums ${personal ? 'text-slate-950' : 'text-white'}`}>{value}</span>
      <span className={`text-[10px] font-medium ${personal ? 'text-slate-700' : 'text-muted-foreground'}`}>{unit}</span>
    </div>
  </Card>
);

const Stats: React.FC<StatsProps> = ({ activities, variant = 'demo' }) => {
  const personal = variant === 'personal';
  if (personal && activities.length === 0) {
    return <div className="mx-auto max-w-7xl rounded-3xl bg-slate-100 p-4 text-slate-950 shadow-xl shadow-black/10 sm:p-6">
      <header className="border-b border-slate-300 pb-6"><h2 className="text-3xl font-black uppercase italic tracking-tight text-slate-950">Análisis</h2><p className="mt-1 text-sm font-medium text-slate-700">Evolución de tus actividades personales.</p></header>
      <Card className="mt-6 border-slate-200 bg-white p-6 text-sm leading-6 text-slate-700 shadow-sm">Aún no hay carreras personales. Tus métricas aparecerán aquí cuando registres una actividad; no se usarán datos de la demo.</Card>
    </div>;
  }
  const runningKm = activities.filter((activity) => activity.type === 'Running').reduce((sum, activity) => sum + activity.distance, 0);
  const cyclingKm = activities.filter((activity) => activity.type === 'Cycling').reduce((sum, activity) => sum + activity.distance, 0);
  const disciplineData = [
    { name: 'Carreras', value: runningKm, color: 'var(--color-brand-orange)' },
    { name: 'Ciclismo', value: cyclingKm, color: 'var(--color-muted-foreground)' },
  ];
  const paceData = [...activities].filter((activity) => activity.type === 'Running').sort((left, right) => left.date.localeCompare(right.date)).slice(-7)
    .map((activity) => {
      const [minutes, seconds] = activity.pace.split(':').map(Number);
      return { name: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(`${activity.date.slice(0, 10)}T12:00:00`)), ritmo: minutes + seconds / 60 };
    })
    .filter((item) => Number.isFinite(item.ritmo));
  const heartRateValues = activities.flatMap((activity) => activity.heartRate ? [activity.heartRate] : []);
  const tooltipStyle = { backgroundColor: personal ? 'var(--color-white)' : 'var(--color-background)', color: personal ? 'var(--color-slate-900)' : 'var(--color-foreground)', borderColor: personal ? 'var(--color-slate-300)' : 'var(--color-border)', borderRadius: '12px' };

  return (
    <div className={`mx-auto max-w-7xl space-y-6 animate-in fade-in duration-500 ${personal ? 'rounded-3xl bg-slate-100 p-4 text-slate-950 shadow-xl shadow-black/10 sm:p-6' : ''}`}>
      <header className={`border-b pb-6 ${personal ? 'border-slate-300' : 'border-border'}`}>
        <h2 className={`text-3xl font-black tracking-tight uppercase italic ${personal ? 'text-slate-950' : 'text-white'}`}>Análisis</h2>
        <p className={`mt-1 text-sm font-medium ${personal ? 'text-slate-700' : 'text-muted-foreground'}`}>Evolución detallada de tu rendimiento.</p>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard personal={personal} title="Km Totales" value={activities.reduce((sum, activity) => sum + activity.distance, 0).toFixed(1)} unit="km" icon={TrendingUp} />
        <StatCard personal={personal} title="Sesiones" value={activities.length} unit="sesiones" icon={ActivityIcon} />
        <StatCard personal={personal} title="Tiempo Total" value={Math.floor(activities.reduce((sum, activity) => sum + activity.duration, 0) / 3600)} unit="horas" icon={Clock} />
        <StatCard personal={personal} title="FC Media" value={heartRateValues.length ? String(Math.round(heartRateValues.reduce((sum, value) => sum + value, 0) / heartRateValues.length)) : '—'} unit={heartRateValues.length ? 'bpm' : 'sin datos'} icon={HeartPulse} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className={`p-6 ${personal ? 'border-slate-200 bg-white shadow-sm' : 'border-border bg-background'}`}>
          <CardTitle className={`mb-6 text-sm font-black uppercase tracking-widest ${personal ? 'text-slate-950' : 'text-white'}`}>{personal ? 'Carreras registradas' : 'Distribución'}</CardTitle>
          {personal ? <div className="grid h-64 place-items-center text-center"><div><p className="text-5xl font-semibold tabular-nums text-slate-950">{activities.filter((activity) => activity.type === 'Running').length}</p><p className="mt-2 text-sm font-medium text-slate-700">carreras manuales</p><p className="mt-1 text-xs text-slate-700">{runningKm.toFixed(1)} km en total</p></div></div> : <div className="h-64">
            {runningKm + cyclingKm > 0 ? <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={disciplineData} innerRadius={60} outerRadius={80} paddingAngle={10} dataKey="value">{disciplineData.map((entry, index) => <Cell key={index} fill={entry.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart>
            </ResponsiveContainer> : <div className={`grid h-full place-items-center text-center text-sm ${personal ? 'text-slate-700' : 'text-muted-foreground'}`}>Aún no hay distancia registrada.</div>}
          </div>}
        </Card>

        <Card className={`p-6 ${personal ? 'border-slate-200 bg-white shadow-sm' : 'border-border bg-background'}`}>
          <CardTitle className={`mb-6 text-sm font-black uppercase tracking-widest ${personal ? 'text-slate-950' : 'text-white'}`}>Ritmo medio (Running)</CardTitle>
          <div className="h-64">
            {paceData.length ? <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paceData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={personal ? 'var(--color-slate-300)' : 'var(--color-border)'} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: personal ? 'var(--color-slate-700)' : 'var(--color-muted-foreground)', fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: personal ? 'var(--color-slate-700)' : 'var(--color-muted-foreground)', fontSize: 10 }} domain={['dataMin - 0.5', 'dataMax + 0.5']} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="ritmo" fill={personal ? 'var(--color-brand-orange-ink)' : 'var(--color-brand-orange)'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer> : <div className={`grid h-full place-items-center text-center text-sm ${personal ? 'text-slate-700' : 'text-muted-foreground'}`}>No hay ritmos disponibles para graficar.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Stats;
