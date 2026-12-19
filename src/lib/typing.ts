import type { AppProgress, KeyStat, PracticeModeId, PromptItem } from '../types';
import { HOME_KEYS } from './fingers';

export interface RawMetrics {
  correct: number;
  errors: number;
  elapsedMs: number;
}

export interface TypingMetrics {
  accuracy: number;
  wpm: number;
  cpm: number;
}

export function calculateMetrics({ correct, errors, elapsedMs }: RawMetrics): TypingMetrics {
  const total = correct + errors;
  const accuracy = total === 0 ? 100 : (correct / total) * 100;
  const safeSeconds = Math.max(elapsedMs / 1000, 1);
  const cpm = (correct / safeSeconds) * 60;
  const wpm = cpm / 5;

  return {
    accuracy: Math.round(accuracy * 10) / 10,
    wpm: Math.round(wpm * 10) / 10,
    cpm: Math.round(cpm),
  };
}

export function starsForResult(accuracy: number, completed: boolean): 1 | 2 | 3 {
  if (!completed) return 1;
  if (accuracy >= 95) return 3;
  if (accuracy >= 85) return 2;
  return 1;
}

export function xpForResult(stars: number, completedPrompts: number, accuracy: number): number {
  return Math.max(10, 20 + stars * 12 + completedPrompts * 3 + Math.round(accuracy / 10));
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

export function nextStreak(lastActiveDate: string | null, today: string, currentStreak: number): number {
  if (lastActiveDate === today) return Math.max(1, currentStreak);
  if (lastActiveDate === shiftDateKey(today, -1)) return Math.max(1, currentStreak) + 1;
  return 1;
}

export function findWeakKeys(keyStats: Record<string, KeyStat>, limit = 3): string[] {
  return Object.entries(keyStats)
    .filter(([key, stat]) => key.trim().length > 0 && stat.attempts >= 4)
    .map(([key, stat]) => {
      const errorRate = stat.errors / stat.attempts;
      return {
        key,
        errorRate,
        score: errorRate * Math.log2(stat.attempts + 1),
      };
    })
    .filter((item) => item.errorRate > 0.06)
    .sort((a, b) => b.score - a.score || b.errorRate - a.errorRate)
    .slice(0, limit)
    .map((item) => item.key);
}

export function accuracyForChar(stat?: KeyStat): number {
  if (!stat || stat.attempts === 0) return 100;
  return Math.round(((stat.attempts - stat.errors) / stat.attempts) * 100);
}

export function levelFromXp(xp: number): number {
  return Math.floor(Math.max(0, xp) / 120) + 1;
}

export function xpIntoLevel(xp: number): { current: number; needed: number; percent: number } {
  const current = Math.max(0, xp) % 120;
  return { current, needed: 120, percent: Math.round((current / 120) * 100) };
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function buildSmartDrill(weakKeys: string[], seed = 1, count = 12): PromptItem[] {
  const allowedWeak = weakKeys
    .map((key) => key.toLowerCase())
    .filter((key) => /^[a-z;]$/.test(key));
  const weak = allowedWeak.length > 0 ? allowedWeak : ['f', 'j', 'd', 'k'];
  const anchors = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'].filter((key) => !weak.includes(key));
  const safeAnchors = anchors.length > 0 ? anchors : [...HOME_KEYS];
  const rng = seededRandom(seed);
  const items: PromptItem[] = [];
  let cursor = 0;

  while (items.length < count) {
    const first = weak[cursor % weak.length];
    const second = weak[(cursor + 1) % weak.length];
    const anchor = safeAnchors[Math.floor(rng() * safeAnchors.length)];
    const patterns = [
      `${first}${anchor}${first}${second}`,
      `${anchor}${first}${second}${anchor}`,
      `${first}${first}${anchor}${second}`,
    ];
    const target = patterns[cursor % patterns.length];
    items.push({
      id: `smart-${cursor}`,
      target,
      display: target,
      sub: `重点练习 ${Array.from(new Set([first, second])).join(' · ')}`,
    });
    cursor += 1;
  }

  return items;
}

export function modeUsesText(mode: PracticeModeId): boolean {
  return mode === 'word-rocket' || mode === 'pinyin-poet' || mode === 'blind-castle';
}

export function mergeKeyStats(
  current: Record<string, KeyStat>,
  updates: Record<string, KeyStat>,
): Record<string, KeyStat> {
  const merged: Record<string, KeyStat> = { ...current };
  for (const [key, stat] of Object.entries(updates)) {
    const previous = merged[key] ?? { attempts: 0, errors: 0 };
    merged[key] = {
      attempts: previous.attempts + stat.attempts,
      errors: previous.errors + stat.errors,
    };
  }
  return merged;
}

export function ensureTodayActivity(progress: AppProgress, today: string): AppProgress['dailyActivity'] {
  return {
    ...progress.dailyActivity,
    [today]: progress.dailyActivity[today] ?? { seconds: 0, xp: 0, sessions: 0, lessons: 0 },
  };
}
