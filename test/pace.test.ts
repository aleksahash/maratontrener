import { describe, expect, it } from 'vitest';
import { calculatePace, formatTime } from '../shared/pace.js';

describe('race pace', () => {
  it('uses the full certified marathon distance and reaches the exact finish time', () => {
    const result = calculatePace(42.195, 3 * 3600 + 30 * 60, 5);
    expect(formatTime(result.pace)).toBe('4:59');
    expect(result.splits.at(-1)).toEqual({
      distance: 42.195,
      elapsed: 12600,
      segment: 655,
    });
  });

  it('keeps exact whole-distance finishes unique and segment times consistent', () => {
    const result = calculatePace(5, 1502, 1);
    expect(result.splits).toHaveLength(5);
    expect(result.splits.reduce((sum, split) => sum + split.segment, 0)).toBe(
      1502,
    );
  });

  it.each([21.0975, 42.195])(
    'keeps exact certified distance and finish with a faster second half over %s km',
    (distance) => {
      const goal = 12601;
      const result = calculatePace(distance, goal, 5, 'brzi-finis');
      const even = calculatePace(distance, goal, 5);

      expect(result.firstHalf).toBe(6427);
      expect(result.secondHalf).toBe(6174);
      expect(result.splits[0].elapsed).toBeGreaterThan(even.splits[0].elapsed);
      expect(result.splits.at(-1)).toMatchObject({ distance, elapsed: goal });
      expect(result.splits.reduce((sum, split) => sum + split.segment, 0)).toBe(
        goal,
      );
    },
  );

  it('calculates the exact change of pace at halfway even when it falls inside an interval', () => {
    const result = calculatePace(10, 1500, 3, 'brzi-finis');
    expect(result.splits).toEqual([
      { distance: 3, elapsed: 459, segment: 459 },
      { distance: 6, elapsed: 912, segment: 453 },
      { distance: 9, elapsed: 1353, segment: 441 },
      { distance: 10, elapsed: 1500, segment: 147 },
    ]);
  });

  it('rejects non-positive values and formats rounded hour transitions', () => {
    expect(() => calculatePace(5, 0, 1)).toThrow(RangeError);
    expect(() => calculatePace(5, 1500, 0)).toThrow(RangeError);
    expect(formatTime(3599.8)).toBe('1:00:00');
  });
});
