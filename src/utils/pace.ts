/** Format a known running pace in seconds per kilometre. Invalid values stay unknown. */
export function formatPaceSecondsPerKm(secondsPerKm: number | null): string | null {
  if (secondsPerKm == null || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return null;
  const roundedSeconds = Math.round(secondsPerKm);
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function calculatePaceSecondsPerKm(distanceMeters: number, durationSeconds: number): number | null {
  if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds) || distanceMeters <= 0 || durationSeconds <= 0) {
    return null;
  }
  return durationSeconds / (distanceMeters / 1000);
}
