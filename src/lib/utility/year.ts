// also stops JS reading years 0-99 as 1900-1999
// TODO use the earliest year with playback data as the lower bound
const MIN_YEAR = 2000;

export function pickYear(candidates: (string | null)[], now: Date): number {
  const current = now.getFullYear();
  for (const candidate of candidates) {
    const y = Number(candidate);
    if (Number.isInteger(y) && y >= MIN_YEAR && y <= current) return y;
  }
  const rewindSeasonStarted = now.getMonth() === 11;
  return rewindSeasonStarted ? current : current - 1;
}
