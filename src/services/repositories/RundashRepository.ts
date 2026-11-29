import type { LocalDataSnapshot, ManualRunActivity, RunnerProfile, TrainingGoal, TrainingPlan } from '../../types/rundash.ts';

/** Storage boundary used by local-first features; no UI or browser globals belong here. */
export interface RundashRepository {
  getRunnerProfile(): Promise<RunnerProfile | null>;
  saveRunnerProfile(profile: RunnerProfile): Promise<void>;

  listGoals(): Promise<TrainingGoal[]>;
  saveGoal(goal: TrainingGoal): Promise<void>;
  deleteGoal(id: string): Promise<void>;

  listActivities(): Promise<ManualRunActivity[]>;
  saveActivity(activity: ManualRunActivity): Promise<void>;
  deleteActivity(id: string): Promise<void>;

  listPlans(): Promise<TrainingPlan[]>;
  savePlan(plan: TrainingPlan): Promise<void>;
  deletePlan(id: string): Promise<void>;

  getSnapshot(): Promise<LocalDataSnapshot>;
  clearAllData(): Promise<void>;
}
