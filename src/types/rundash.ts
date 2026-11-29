export type RunnerLevel = 'beginner' | 'intermediate' | 'advanced';
export type GoalKind = '10k' | 'half-marathon' | 'marathon' | 'personal-best' | 'habit' | 'endurance';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface RunnerProfile {
  id: string;
  level: RunnerLevel;
  availableWeekdays: Weekday[];
  approximateWeeklyDistanceKm: number | null;
  currentPaceSecondsPerKm: number | null;
  personalBest?: {
    distanceMeters: number;
    durationSeconds: number;
    date?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TrainingGoal {
  id: string;
  kind: GoalKind;
  targetDate: string | null;
  targetTimeSeconds: number | null;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ManualRunActivity {
  id: string;
  date: string;
  distanceMeters: number;
  durationSeconds: number;
  notes: string | null;
  source: 'manual';
  createdAt: string;
  updatedAt: string;
}

export type TrainingSessionType = 'easy' | 'recovery' | 'long' | 'tempo' | 'intervals' | 'hills' | 'quality' | 'strength' | 'mobility' | 'rest';
export type TrainingSessionStatus = 'planned' | 'completed' | 'skipped' | 'modified';
export type TrainingPhaseKind = 'general' | 'base' | 'development' | 'consolidation' | 'taper' | 'race-week' | 'recovery';

export interface TrainingPhase {
  kind: TrainingPhaseKind;
  title: string;
  startDate: string;
  endDate: string;
  objective: string;
  progressionCriteria: string;
  durationWeeks?: number;
  plannedWeeklyDistanceMeters?: number | null;
  sessionDistribution?: string;
}

export interface PlannedWorkout {
  id: string;
  date: string;
  type: TrainingSessionType;
  distanceMeters: number | null;
  durationSeconds: number | null;
  status: TrainingSessionStatus;
  objective?: string;
  reasonCodes: string[];
  explanation: string;
  userEdited: boolean;
  intensity?: string;
  recovery?: string;
  steps?: string;
  activityId?: string;
  originalDate?: string;
  feedback?: {
    fatigue: 'low' | 'moderate' | 'high' | null;
    painReported: boolean;
    reportedAt: string;
  };
}

export interface TrainingPlan {
  id: string;
  goalId: string;
  rulesVersion: string;
  generatedAt: string;
  weekStart: string;
  workouts: PlannedWorkout[];
  inputSummary: {
    baselineDistanceKm: number | null;
    baselineSource: 'recent-activities' | 'self-reported' | 'unknown';
    recentRunCount?: number;
  };
  /** Optional so plans saved by schema version 1 remain readable. */
  planType?: 'introductory' | 'adaptive';
  weeklyTargetDistanceMeters?: number | null;
  explanation?: string;
  inputFingerprint?: string;
  planPhase?: TrainingPhaseKind;
  phaseWeek?: number;
  programWeek?: number;
  programWeeks?: number;
  phaseObjective?: string;
  weeksToGoal?: number | null;
  phases?: TrainingPhase[];
}

export interface LocalDataSnapshot {
  profile: RunnerProfile | null;
  goals: TrainingGoal[];
  activities: ManualRunActivity[];
  plans: TrainingPlan[];
}

export interface LocalDataExport {
  format: 'rundash-local-data';
  schemaVersion: number;
  exportedAt: string;
  data: LocalDataSnapshot;
}
