import type { Activity, AthleteProfile, Goals, TrainingDay } from '../types';
import { MOCK_ACTIVITIES, MOCK_PROFILE, MOCK_GOALS, MOCK_TRAINING_DAYS } from '../data/mockData';

// Demo mode is intentionally isolated from Strava until a real server-side OAuth flow exists.
export const activityService = {
  getActivities: async (): Promise<Activity[]> => MOCK_ACTIVITIES,
  getProfile: (): AthleteProfile => MOCK_PROFILE,
  getGoals: (): Goals => MOCK_GOALS,
  getTrainingDays: (): TrainingDay[] => MOCK_TRAINING_DAYS,
};
