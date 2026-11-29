import React from 'react';
import type { TrainingDay } from '../types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { CalendarDays, Check, Circle, Clock3 } from 'lucide-react';

interface TrainingCalendarProps {
  days: TrainingDay[];
}

const parseLocalDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
};

const TrainingCalendar: React.FC<TrainingCalendarProps> = ({ days }) => {
  const sortedDays = [...days].sort((left, right) => parseLocalDate(left.date).getTime() - parseLocalDate(right.date).getTime());
  const firstDate = sortedDays[0] ? parseLocalDate(sortedDays[0].date) : null;
  const lastDate = sortedDays.at(-1) ? parseLocalDate(sortedDays.at(-1)!.date) : null;
  const rangeLabel = firstDate && lastDate
    ? `${new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(firstDate)} — ${new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(lastDate)}`
    : 'Sin fechas';

  return (
    <Card className="h-full border-border/70 bg-card/65">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
        <div className="space-y-1.5">
          <CardTitle className="text-xs uppercase tracking-widest !text-muted-foreground">Plan de entrenamiento</CardTitle>
          <p className="text-sm font-medium !text-white">Semana planificada <span className="ml-1 text-xs font-normal !text-muted-foreground">{rangeLabel}</span></p>
        </div>
        <div className="grid size-9 place-items-center rounded-xl border border-border bg-background/70 !text-primary"><CalendarDays size={16} /></div>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5 sm:pb-5 xl:grid-cols-1 2xl:grid-cols-2">
        {sortedDays.map((day) => {
          const date = parseLocalDate(day.date);
          const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(date).replace('.', '');
          return (
            <div key={day.id} className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${day.completed ? 'border-border/60 bg-background/25' : 'border-primary/20 bg-primary/5'}`}>
              <div className="flex w-9 shrink-0 flex-col items-center">
                <span className="text-xs font-semibold uppercase tracking-wider !text-muted-foreground">{weekday}</span>
                <span className="text-sm font-semibold tabular-nums !text-white">{date.getDate()}</span>
              </div>
              <div className="min-w-0 flex-1 border-l border-border/70 pl-3">
                <p className="truncate text-xs font-semibold !text-white">{day.title}</p>
                <p className="mt-0.5 truncate text-xs font-medium uppercase tracking-wider !text-muted-foreground">
                  {day.type}{day.plannedDistance != null ? ` · ${day.plannedDistance} km` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {day.plannedDuration && <span className="hidden items-center gap-1 text-xs tabular-nums !text-muted-foreground md:inline-flex"><Clock3 size={11} />{day.plannedDuration}</span>}
                <span aria-label={day.completed ? 'Completado' : 'Pendiente'} className={day.completed ? '!text-primary' : '!text-muted-foreground'}>{day.completed ? <Check size={15} /> : <Circle size={13} />}</span>
              </div>
            </div>
          );
        })}
        {sortedDays.length === 0 && <p className="px-2 py-4 text-xs !text-muted-foreground">No hay sesiones planificadas.</p>}
      </CardContent>
    </Card>
  );
};

export default TrainingCalendar;
