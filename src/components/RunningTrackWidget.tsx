import React from 'react';
import type { Activity, Goal } from '../types';
import { cn } from '@/lib/utils';

interface RunningTrackWidgetProps {
  weeklyGoal: Goal;
  runningKm?: number;
  activities?: Activity[];
  targetKnown?: boolean;
  className?: string;
}

export const RunningTrackWidget: React.FC<RunningTrackWidgetProps> = ({ weeklyGoal, runningKm: currentRunningKm, activities = [], targetKnown = weeklyGoal.target > 0, className }) => {
  const runningKm = currentRunningKm ?? activities.filter((activity) => activity.type === 'Running').reduce((total, activity) => total + activity.distance, 0);
  const target = weeklyGoal.target;
  const percentage = targetKnown && target > 0 ? Math.min(100, runningKm / target * 100) : 0;
  const remaining = targetKnown ? Math.max(0, target - runningKm) : null;

  const width = 420;
  const height = 230;
  const straight = 178;
  const radius = 76;
  const startX = (width - straight) / 2;
  const startY = 24;
  const strokeWidth = 19;
  const stadiumPath = `M ${startX} ${startY} h ${straight} a ${radius} ${radius} 0 0 1 0 ${radius * 2} h -${straight} a ${radius} ${radius} 0 0 1 0 -${radius * 2} z`;
  const perimeter = 2 * straight + 2 * Math.PI * radius;
  const dashOffset = perimeter * (1 - percentage / 100);
  const markerAngle = percentage / 100 * 360;
  const markerPoint = (() => {
    const distance = percentage / 100 * perimeter;
    const straightLength = straight;
    const curveLength = Math.PI * radius;
    if (distance <= straightLength) return { x: startX + distance, y: startY };
    if (distance <= straightLength + curveLength) {
      const angle = -Math.PI / 2 + (distance - straightLength) / radius;
      return { x: startX + straight + radius * Math.cos(angle), y: startY + radius + radius * Math.sin(angle) };
    }
    if (distance <= straightLength * 2 + curveLength) return { x: startX + straight - (distance - straightLength - curveLength), y: startY + radius * 2 };
    const angle = Math.PI / 2 + (distance - straightLength * 2 - curveLength) / radius;
    return { x: startX + radius * Math.cos(angle), y: startY + radius + radius * Math.sin(angle) };
  })();

  return (
    <div className={cn('w-full', className)}>
      <div className="relative mx-auto mt-1 w-full max-w-2xl">
        <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full overflow-visible" role="img" aria-label={targetKnown ? `${runningKm.toFixed(1)} kilómetros de ${target} completados, ${percentage.toFixed(0)} por ciento del objetivo` : `${runningKm.toFixed(1)} kilómetros registrados esta semana; sin objetivo de distancia asignado`}>
          <defs>
            <linearGradient id="rundash-track-progress" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--color-primary)" />
              <stop offset="100%" stopColor="var(--color-primary)" />
            </linearGradient>
            <filter id="rundash-track-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <path d={stadiumPath} fill="none" stroke="var(--color-muted-foreground)" strokeWidth={strokeWidth} strokeLinecap="round" opacity="0.24" />
          <path d={stadiumPath} fill="none" stroke="var(--color-muted-foreground)" strokeWidth="1.5" strokeDasharray="2 5" opacity="0.52" />
          <path d={stadiumPath} fill="none" stroke="var(--color-background)" strokeWidth="1.5" transform="scale(0.91) translate(20 11)" />
          {targetKnown && <path d={stadiumPath} fill="none" stroke="url(#rundash-track-progress)" strokeWidth={strokeWidth} strokeLinecap="round" strokeDasharray={perimeter} strokeDashoffset={dashOffset} filter="url(#rundash-track-glow)" />}
          {targetKnown && <><circle cx={markerPoint.x} cy={markerPoint.y} r="8" fill="var(--color-foreground)" stroke="var(--color-primary)" strokeWidth="3" filter="url(#rundash-track-glow)" /><circle cx={markerPoint.x} cy={markerPoint.y} r="2" fill="var(--color-primary)" /></>}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-1 text-center">
          <span className="text-xs font-bold uppercase tracking-widest !text-muted-foreground">{targetKnown ? 'Kilómetros recorridos' : 'Kilómetros esta semana'}</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-5xl font-semibold leading-none tracking-tighter !text-white tabular-nums sm:text-7xl">{runningKm.toFixed(1)}</span>
            <span className="text-xs font-semibold uppercase tracking-widest !text-muted-foreground">km</span>
          </div>
          {targetKnown ? <div className="mt-2 flex items-center gap-2 sm:mt-3">
            <span className="rounded-md bg-primary px-2 py-1 text-xs font-bold tabular-nums text-primary-foreground">{percentage.toFixed(0)}%</span>
            <span className="text-xs font-semibold uppercase tracking-wider !text-muted-foreground">del objetivo</span>
          </div> : <span className="mt-2 text-xs font-semibold uppercase tracking-wider !text-muted-foreground">Sin objetivo de distancia asignado</span>}
        </div>
      </div>
      {targetKnown && remaining != null ? <div className="mt-2 grid grid-cols-2 overflow-hidden rounded-2xl border border-border/70 bg-background/50">
        <div className="border-r border-border/70 px-4 py-3 sm:px-6 sm:py-4">
          <p className="text-xs font-semibold uppercase tracking-wider !text-muted-foreground">Para completar</p>
          <p className="mt-1 text-xl font-semibold tabular-nums !text-white sm:text-2xl">{remaining.toFixed(1)} <span className="text-xs font-medium uppercase !text-muted-foreground">km</span></p>
        </div>
        <div className="px-4 py-3 sm:px-6 sm:py-4">
          <p className="text-xs font-semibold uppercase tracking-wider !text-muted-foreground">Objetivo semanal</p>
          <p className="mt-1 text-xl font-semibold tabular-nums !text-white sm:text-2xl">{target} <span className="text-xs font-medium uppercase !text-muted-foreground">km</span></p>
        </div>
      </div> : <p className="mt-2 rounded-2xl border border-border/70 bg-background/50 px-4 py-3 text-center text-xs leading-5 !text-muted-foreground">Se muestra la distancia registrada; el plan no asigna un kilometraje semanal sin base suficiente.</p>}
      {targetKnown && <span className="sr-only">Indicador de posición {markerAngle.toFixed(0)} grados.</span>}
    </div>
  );
};
