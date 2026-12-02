// also stops JS reading years 0-99 as 1900-1999
// TODO use the earliest year with playback data as the lower bound
const MIN_YEAR = 2000;

export function defaultYear(now: Date): number {
  const rewindSeasonStarted = now.getMonth() === 11;
  return rewindSeasonStarted ? now.getFullYear() : now.getFullYear() - 1;
}

export function pickYear(candidates: (string | null)[], now: Date): number {
  for (const candidate of candidates) {
    const y = Number(candidate);
    if (Number.isInteger(y) && y >= MIN_YEAR && y <= now.getFullYear()) {
      return y;
    }
  }
  return defaultYear(now);
}
