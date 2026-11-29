import { useState } from 'react';
import type { Activity, Goals } from '../types';
import type { ManualRunActivity, RunnerProfile, TrainingGoal, TrainingPlan } from '../types/rundash';
import { Bot, Send, Sparkles } from 'lucide-react';
import { createPersonalCoachGreeting, respondToPersonalCoach } from '../services/personalCoach';

interface CoachChatProps {
  mode: 'demo' | 'personal';
  activities?: Activity[];
  goals?: Goals;
  personal?: { profile: RunnerProfile | null; goal: TrainingGoal | null; activities: ManualRunActivity[]; plan: TrainingPlan | null };
}

interface Message { id: number; text: string; sender: 'coach' | 'user' }

export const CoachChat = ({ mode, activities = [], personal }: CoachChatProps) => {
  const context = personal ?? { profile: null, goal: null, activities: [], plan: null };
  const [messages, setMessages] = useState<Message[]>(() => [{
    id: 1,
    sender: 'coach',
    text: mode === 'personal'
      ? createPersonalCoachGreeting(context)
      : 'Estás viendo una demostración. Las respuestas se basan solo en datos de muestra y no describen tu actividad personal ni una sincronización real.',
  }]);
  const [input, setInput] = useState('');

  const handleSend = () => {
    const query = input.trim();
    if (!query) return;
    const userMessage: Message = { id: Date.now(), text: query, sender: 'user' };
    let reply: string;
    if (mode === 'personal') {
      reply = respondToPersonalCoach(query, context);
    } else {
      const totalKm = activities.filter((activity) => activity.type === 'Running').reduce((sum, activity) => sum + activity.distance, 0);
      const runningCount = activities.filter((activity) => activity.type === 'Running').length;
      const normalized = query.toLocaleLowerCase('es');
      reply = /dolor|lesi[oó]n|mareo/.test(normalized)
        ? 'Si tienes dolor, mareo u otros síntomas, detén el entrenamiento y consulta a un profesional sanitario.'
        : `En los datos de demostración hay ${runningCount} carreras y ${totalKm.toFixed(1)} km. Es información de muestra; no representa registros personales ni actividad sincronizada.`;
    }
    setMessages((current) => [...current, userMessage, { id: Date.now() + 1, text: reply, sender: 'coach' }]);
    setInput('');
  };

  return (
    <section className="flex h-[min(620px,85dvh)] flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-xl" aria-label="Coach RUNDASH">
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10"><Sparkles className="text-primary" size={19} /></div>
          <div className="min-w-0"><h2 className="truncate text-base font-bold tracking-tight text-white">SG Running Coach</h2><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">{mode === 'personal' ? 'Basado en tus datos locales' : 'Datos de demostración'}</p></div>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        {messages.map((message) => <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
          {message.sender === 'coach' && <div className="mr-2 mt-1 grid size-8 shrink-0 place-items-center rounded-full border border-primary/30 bg-card"><Bot size={15} className="text-primary" /></div>}
          <p className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.sender === 'user' ? 'rounded-tr-sm bg-primary font-medium text-primary-foreground' : 'rounded-tl-sm border border-border bg-card text-card-foreground'}`}>{message.text}</p>
        </div>)}
      </div>

      <form onSubmit={(event) => { event.preventDefault(); handleSend(); }} className="border-t border-border bg-background p-3 sm:p-4">
        <label htmlFor="coach-message" className="sr-only">Mensaje para el coach</label>
        <div className="relative flex items-center">
          <input id="coach-message" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Pregunta sobre el plan o tus carreras…" maxLength={500} className="min-h-12 w-full rounded-2xl border border-border bg-card py-3 pl-4 pr-14 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30" />
          <button type="submit" aria-label="Enviar mensaje" disabled={!input.trim()} className="absolute right-2 grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"><Send size={16} /></button>
        </div>
      </form>
    </section>
  );
};

export default CoachChat;
