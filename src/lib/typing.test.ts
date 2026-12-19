import { describe, expect, it } from 'vitest';
import {
  accuracyForChar,
  buildSmartDrill,
  calculateMetrics,
  findWeakKeys,
  levelFromXp,
  localDateKey,
  mergeKeyStats,
  nextStreak,
  shiftDateKey,
  starsForResult,
  xpForResult,
  xpIntoLevel,
} from './typing';

describe('calculateMetrics', () => {
  it('calculates accuracy, CPM and WPM for a one-minute sample', () => {
    expect(calculateMetrics({ correct: 50, errors: 0, elapsedMs: 60_000 })).toEqual({
      accuracy: 100,
      cpm: 50,
      wpm: 10,
    });
  });

  it('counts mistakes in accuracy and uses five characters per word', () => {
    expect(calculateMetrics({ correct: 45, errors: 5, elapsedMs: 60_000 })).toEqual({
      accuracy: 90,
      cpm: 45,
      wpm: 9,
    });
  });

  it('never divides by zero before any typing has happened', () => {
    const metrics = calculateMetrics({ correct: 0, errors: 0, elapsedMs: 0 });
    expect(metrics.accuracy).toBe(100);
    expect(metrics.wpm).toBe(0);
    expect(Number.isFinite(metrics.cpm)).toBe(true);
  });
});

describe('rewards', () => {
  it('awards three stars only at 95% accuracy or higher when the round is complete', () => {
    expect(starsForResult(95, true)).toBe(3);
    expect(starsForResult(94.9, true)).toBe(2);
    expect(starsForResult(85, true)).toBe(2);
    expect(starsForResult(84.9, true)).toBe(1);
    expect(starsForResult(100, false)).toBe(1);
  });

  it('gives more XP for more completed prompts and higher accuracy', () => {
    expect(xpForResult(3, 12, 100)).toBeGreaterThan(xpForResult(2, 12, 90));
    expect(xpForResult(2, 12, 90)).toBeGreaterThan(xpForResult(2, 4, 90));
  });

  it('computes levels and progress inside a level', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(119)).toBe(1);
    expect(levelFromXp(120)).toBe(2);
    expect(xpIntoLevel(150)).toEqual({ current: 30, needed: 120, percent: 25 });
  });
});

describe('dates and streaks', () => {
  it('formats local dates and shifts across month boundaries', () => {
    const date = new Date(2026, 1, 28, 12, 0, 0);
    expect(localDateKey(date)).toBe('2026-02-28');
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('extends a streak on consecutive days, keeps it on the same day, and resets after a gap', () => {
    expect(nextStreak('2026-12-18', '2026-12-19', 4)).toBe(5);
    expect(nextStreak('2026-12-19', '2026-12-19', 4)).toBe(4);
    expect(nextStreak('2026-12-16', '2026-12-19', 4)).toBe(1);
    expect(nextStreak(null, '2026-12-19', 0)).toBe(1);
  });
});

describe('key analytics', () => {
  it('finds keys with enough attempts and high error rates, ordered by need', () => {
    const weak = findWeakKeys({
      f: { attempts: 20, errors: 8 },
      j: { attempts: 20, errors: 1 },
      k: { attempts: 3, errors: 3 },
      d: { attempts: 40, errors: 5 },
    });
    expect(weak[0]).toBe('f');
    expect(weak).toContain('d');
    expect(weak).not.toContain('k');
    expect(weak).not.toContain('j');
  });

  it('merges key statistics without mutating the original object', () => {
    const original = { f: { attempts: 5, errors: 1 } };
    const merged = mergeKeyStats(original, { f: { attempts: 3, errors: 2 }, j: { attempts: 2, errors: 0 } });
    expect(merged.f).toEqual({ attempts: 8, errors: 3 });
    expect(merged.j).toEqual({ attempts: 2, errors: 0 });
    expect(original.f).toEqual({ attempts: 5, errors: 1 });
    expect(accuracyForChar(merged.f)).toBe(63);
    expect(accuracyForChar(undefined)).toBe(100);
  });

  it('builds deterministic weak-key drills containing the selected keys', () => {
    const first = buildSmartDrill(['f', 'j'], 42, 12);
    const second = buildSmartDrill(['f', 'j'], 42, 12);
    expect(first).toHaveLength(12);
    expect(first).toEqual(second);
    expect(first.every((item) => item.target.length === 4)).toBe(true);
    expect(first.every((item) => /^[asdfjkl;]+$/.test(item.target))).toBe(true);
    expect(first.every((item) => item.target.includes('f') || item.target.includes('j'))).toBe(true);
  });

  it('falls back to home-row keys when no weak keys are available', () => {
    const items = buildSmartDrill([], 7, 12);
    expect(items).toHaveLength(12);
    expect(items.every((item) => /^[asdfjkl;]+$/.test(item.target))).toBe(true);
  });
});
