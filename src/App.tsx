import { useCallback, useEffect, useState } from 'react';
import { activityService } from './services/dataService';
import type { Activity } from './types';
import Sidebar from './components/Sidebar';
import MobileNav from './components/MobileNav';
import Dashboard from './components/Dashboard';
import Activities from './components/Activities';
import Goals from './components/Goals';
import Stats from './components/Stats';
import { CoachChat } from './components/CoachChat';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Bot } from 'lucide-react';
import { IndexedDbRundashRepository } from './services/local/IndexedDbRundashRepository';
import { toManualActivityView } from './services/adapters/manualActivityAdapter';
import type { ManualRunActivity, RunnerProfile, TrainingGoal, TrainingPlan } from './types/rundash';
import PersonalDashboard from './components/PersonalDashboard';
import PersonalSetup from './components/PersonalSetup';
import { generateTrainingProgram, getMonday, preservePlanEdits } from './services/trainingEngine';

const localRepository = new IndexedDbRundashRepository();

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [personalMode, setPersonalMode] = useState(false);
  const [runnerProfile, setRunnerProfile] = useState<RunnerProfile | null>(null);
  const [personalGoal, setPersonalGoal] = useState<TrainingGoal | null>(null);
  const [personalActivities, setPersonalActivities] = useState<ManualRunActivity[]>([]);
  const [personalPlan, setPersonalPlan] = useState<TrainingPlan | null>(null);
  const [personalPlans, setPersonalPlans] = useState<TrainingPlan[]>([]);
  const [storageError, setStorageError] = useState('');
  const [demoError, setDemoError] = useState('');

  const profile = activityService.getProfile();
  const goals = activityService.getGoals();
  const trainingDays = activityService.getTrainingDays();

  const loadActivities = useCallback(async () => {
    try {
      const data = await activityService.getActivities();
      setActivities(data);
      setDemoError('');
    } catch {
      setActivities([]);
      setDemoError('No se pudieron cargar los datos de demostración o la conexión existente. El espacio personal permanece separado.');
    }
  }, []);

  const loadPersonalData = useCallback(async () => {
    const snapshot = await localRepository.getSnapshot();
    const goal = [...snapshot.goals].filter((item) => item.status === 'active').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? snapshot.goals[0] ?? null;
    setStorageError('');
    setRunnerProfile(snapshot.profile);
    if (snapshot.profile) setPersonalMode(true);
    setPersonalGoal(goal);
    setPersonalActivities(snapshot.activities);
    if (snapshot.profile && goal) {
      const generated = generateTrainingProgram({ profile: snapshot.profile, goal, activities: snapshot.activities, previousPlans: snapshot.plans });
      const generatedWithEdits = generated.map((plan) => {
        const saved = snapshot.plans.find((item) => item.id === plan.id);
        return preservePlanEdits(plan, saved);
      });
      await Promise.all(generatedWithEdits.map((plan) => localRepository.savePlan(plan)));
      const retained = snapshot.plans.filter((item) => item.goalId !== goal.id || !generatedWithEdits.some((plan) => plan.id === item.id));
      const allPlans = [...generatedWithEdits, ...retained].sort((a, b) => b.weekStart.localeCompare(a.weekStart));
      const monday = getMonday(new Date());
      const mondayLabel = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
      const currentWeek = `${goal.id}:${mondayLabel}`;
      setPersonalPlans(allPlans);
      setPersonalPlan(generatedWithEdits.find((plan) => plan.id === currentWeek) ?? generatedWithEdits[0] ?? null);
    } else {
      setPersonalPlan(null);
      setPersonalPlans(snapshot.plans);
    }
  }, []);

  useEffect(() => {
    Promise.all([loadActivities(), loadPersonalData()])
      .catch(() => setStorageError('No se pudieron cargar todos los datos locales. La demo sigue disponible; revisa el almacenamiento del navegador.'))
      .finally(() => setLoading(false));
  }, [loadActivities, loadPersonalData]);

  const personalActivityViews = personalActivities.map(toManualActivityView);

  return (
    <div className="flex min-h-screen bg-background text-foreground selection:bg-primary/30 pb-20 lg:pb-0">
      <div className="hidden lg:block w-64 shrink-0">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>

      <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 p-4 lg:p-8 overflow-y-auto w-full">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            <p className="text-sm font-medium animate-pulse">Cargando...</p>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto">
            {storageError && <p role="alert" className="mb-4 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">{storageError}</p>}
            {demoError && <p role="alert" className="mb-4 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">{demoError}</p>}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/50 px-4 py-3">
              <p className="text-sm text-muted-foreground">{personalMode ? 'Estás viendo tus datos personales locales, separados de la demo.' : '¿Quieres empezar a registrar tus propias carreras? Tu espacio personal estará separado de la demo.'}</p>
              {personalMode ? <button onClick={() => setPersonalMode(false)} className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-foreground">Ver demo</button> : <button onClick={() => { setPersonalMode(true); setActiveTab('goals'); }} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">Crear espacio personal</button>}
            </div>
            {personalMode && activeTab === 'dashboard' && (
              <PersonalDashboard profile={runnerProfile} goal={personalGoal} activities={personalActivities} plan={personalPlan} plans={personalPlans} onPlanChange={async (next) => { await localRepository.savePlan(next); await loadPersonalData(); }} onOpenSetup={() => setActiveTab('goals')} />
            )}
            {!personalMode && activeTab === 'dashboard' && (
              <Dashboard activities={activities} goals={goals} profile={profile} trainingDays={trainingDays} />
            )}
            {activeTab === 'activities' && (personalMode ? (
              <Activities activities={personalActivityViews} onCreate={async (activity) => { await localRepository.saveActivity(activity); await loadPersonalData(); }} onUpdate={async (activity) => { await localRepository.saveActivity(activity); await loadPersonalData(); }} onDelete={async (id) => { await localRepository.deleteActivity(id); await loadPersonalData(); }} />
            ) : (
              <Activities activities={activities} />
            ))}
            {personalMode && activeTab === 'goals' && (
              <PersonalSetup profile={runnerProfile} goal={personalGoal} onSaved={async () => { await loadPersonalData(); setPersonalMode(true); setActiveTab('dashboard'); }} onExport={() => import('./services/local/dataLifecycle').then(({ downloadLocalDataExport }) => downloadLocalDataExport(localRepository))} onDeleteAll={async () => { if (window.confirm('¿Borrar todos los datos personales locales? Esta acción no se puede deshacer.')) { await localRepository.clearAllData(); setRunnerProfile(null); setPersonalGoal(null); setPersonalActivities([]); setPersonalMode(false); setActiveTab('dashboard'); } }} />
            )}
            {!personalMode && activeTab === 'goals' && (
              <Goals profile={profile} goals={goals} trainingDays={trainingDays} activities={activities} />
            )}
            {activeTab === 'stats' && (
              <Stats activities={personalMode ? personalActivityViews : activities} variant={personalMode ? 'personal' : 'demo'} />
            )}
          </div>
        )}
      </main>

      {/* Floating Action Button for Coach */}
      <Dialog>
        <DialogTrigger aria-label="Abrir chat de coaching" className="fixed bottom-24 lg:bottom-8 right-6 lg:right-8 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl shadow-primary/30 transition-transform hover:scale-105 z-50">
          <Bot size={24} />
        </DialogTrigger>
        <DialogContent className="max-w-[400px] p-0 border-none bg-transparent">
          <DialogTitle className="sr-only">Coach de running RUNDASH</DialogTitle>
          {personalMode
            ? <CoachChat mode="personal" personal={{ profile: runnerProfile, goal: personalGoal, activities: personalActivities, plan: personalPlan }} />
            : <CoachChat mode="demo" activities={activities} goals={goals} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default App;
