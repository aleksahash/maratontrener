export function calculatePace(distance: number, seconds: number, interval: 1 | 5) {
  if (!Number.isFinite(distance) || distance <= 0 || distance > 42.195 ||
      !Number.isFinite(seconds) || seconds <= 0 || !Number.isInteger(seconds)) {
    throw new RangeError('Proveri distancu i ciljno vreme.');
  }

  const pace = seconds / distance;
  const splits = Array.from({ length: Math.ceil(distance / interval) }, (_, index) => {
    const end = Math.min(distance, (index + 1) * interval);
    const elapsed = Math.round(end * pace);
    const previous = Math.round(index * interval * pace);
    return { distance: end, elapsed, segment: elapsed - previous };
  });
  return { pace, splits };
}

export function formatTime(seconds: number, showHours = true) {
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor(rounded / 60);
  const remainder = String(rounded % 60).padStart(2, '0');
  return hours && showHours ? `${hours}:${String(minutes % 60).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
}
