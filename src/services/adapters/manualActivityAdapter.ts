import type { Activity } from '../../types/index.ts';
import type { ManualRunActivity } from '../../types/rundash.ts';
import { calculatePaceSecondsPerKm, formatPaceSecondsPerKm } from '../../utils/pace.ts';

export type ManualActivityView = Activity & { source: 'manual'; createdAt: string; updatedAt: string };

/** Adapt local domain data to the existing dashboard view model without mixing repositories. */
export function toManualActivityView(activity: ManualRunActivity): ManualActivityView {
  const paceSecondsPerKm = calculatePaceSecondsPerKm(activity.distanceMeters, activity.durationSeconds);

  return {
    id: activity.id,
    date: activity.date,
    type: 'Running',
    distance: activity.distanceMeters / 1000,
    duration: activity.durationSeconds,
    pace: formatPaceSecondsPerKm(paceSecondsPerKm) ?? '—',
    title: activity.notes?.trim() || 'Carrera manual',
    source: 'manual',
    createdAt: activity.createdAt,
    updatedAt: activity.updatedAt,
  };
}
