import { describe, expect, it } from 'vitest';
import { calculatePace, formatTime } from '../shared/pace.js';

describe('race pace', () => {
  it('uses the full certified marathon distance and reaches the exact finish time', () => {
    const result = calculatePace(42.195, 3 * 3600 + 30 * 60, 5);
    expect(formatTime(result.pace)).toBe('4:59');
    expect(result.splits.at(-1)).toEqual({ distance: 42.195, elapsed: 12600, segment: 655 });
  });

  it('keeps exact whole-distance finishes unique and segment times consistent', () => {
    const result = calculatePace(5, 1502, 1);
    expect(result.splits).toHaveLength(5);
    expect(result.splits.reduce((sum, split) => sum + split.segment, 0)).toBe(1502);
  });

  it('rejects non-positive values and formats rounded hour transitions', () => {
    expect(() => calculatePace(5, 0, 1)).toThrow(RangeError);
    expect(formatTime(3599.8)).toBe('1:00:00');
  });
});
