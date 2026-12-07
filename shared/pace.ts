export type PaceStrategy = 'ravnomerno' | 'brzi-finis';

export function calculatePace(
  distance: number,
  seconds: number,
  interval: number,
  strategy: PaceStrategy = 'ravnomerno',
) {
  if (
    !Number.isFinite(distance) ||
    distance <= 0 ||
    distance > 42.195 ||
    !Number.isInteger(seconds) ||
    seconds <= 0 ||
    !Number.isInteger(interval) ||
    interval <= 0
  ) {
    throw new RangeError('Proveri distancu, ciljno vreme i deonicu.');
  }

  const pace = seconds / distance;
  const halfway = distance / 2;
  const firstHalfExact = seconds * (strategy === 'brzi-finis' ? 0.51 : 0.5);
  const secondHalfExact = seconds - firstHalfExact;
  function elapsedAt(km: number) {
    if (km === distance) return seconds;
    const first = (Math.min(km, halfway) / halfway) * firstHalfExact;
    const second = (Math.max(0, km - halfway) / halfway) * secondHalfExact;
    return Math.round(first + second);
  }

  const splits = Array.from(
    { length: Math.ceil(distance / interval) },
    (_, index) => {
      const end = Math.min(distance, (index + 1) * interval);
      const elapsed = elapsedAt(end);
      const previous = elapsedAt(index * interval);
      return { distance: end, elapsed, segment: elapsed - previous };
    },
  );
  const firstHalf = Math.round(firstHalfExact);
  return { pace, firstHalf, secondHalf: seconds - firstHalf, splits };
}

export function formatTime(seconds: number, showHours = true) {
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor(rounded / 60);
  const remainder = String(rounded % 60).padStart(2, '0');
  return hours && showHours
    ? `${hours}:${String(minutes % 60).padStart(2, '0')}:${remainder}`
    : `${minutes}:${remainder}`;
}
