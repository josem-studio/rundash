import type { Activity } from '../types';

/** Strava OAuth is intentionally unavailable until a secure server-side flow is implemented. */
export interface StravaActivity {
  id: number;
  name: string;
  distance: number;
  moving_time: number;
  type: string;
  start_date_local: string;
  average_heartrate?: number;
  average_speed: number;
}

/** Pure response adapter retained for future server-authorized imports. */
export const convertStravaActivity = (item: StravaActivity): Activity => {
  const running = item.type === 'Run';
  const distanceKm = item.distance / 1000;
  const speed = item.average_speed;
  const pace = running
    ? speed > 0 ? `${Math.floor(1000 / speed / 60)}:${String(Math.floor(1000 / speed % 60)).padStart(2, '0')}` : '—'
    : `${(speed * 3.6).toFixed(1)}`;
  return {
    id: `strava-${item.id}`,
    date: item.start_date_local.slice(0, 10),
    type: running ? 'Running' : 'Cycling',
    distance: Number(distanceKm.toFixed(2)),
    duration: item.moving_time,
    pace,
    heartRate: item.average_heartrate == null ? undefined : Math.round(item.average_heartrate),
    title: item.name,
  };
};

export const stravaService = {
  isAuthenticated: (): boolean => false,
  fetchActivities: async (): Promise<Activity[]> => [],
};
