import { Activity, LockKeyhole } from 'lucide-react';

export function StravaConnect() {
  return (
    <section className="h-full rounded-2xl border border-border/70 bg-card/65 p-5 sm:p-6" aria-labelledby="strava-status-title">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary"><Activity size={17} /></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="strava-status-title" className="text-sm font-semibold text-white">Strava</h2>
            <span className="rounded-full border border-border bg-background/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Integración pendiente</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">La conexión segura con Strava aún no está disponible. No se almacenan tokens ni se simula una sincronización. Puedes registrar carreras manualmente en tu espacio personal.</p>
          <p className="mt-3 flex items-center gap-2 text-xs font-medium text-muted-foreground"><LockKeyhole size={14} className="shrink-0 text-primary" />La futura conexión requerirá OAuth oficial y gestión de tokens fuera del navegador.</p>
        </div>
      </div>
    </section>
  );
}

export default StravaConnect;
