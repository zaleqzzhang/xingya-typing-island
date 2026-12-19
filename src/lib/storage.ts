import type { AppProgress, DailyActivity, KeyStat, PracticeSession, UserSettings } from '../types';
import { BADGES } from '../data/badges';

export const STORAGE_KEY = ['xingya', 'typing', 'progress', 'v1'].join('-');
export const PROGRESS_VERSION = 1;

export const DEFAULT_SETTINGS: UserSettings = {
  sound: true,
  narration: true,
  voiceRate: 1,
  continuousVoice: true,
  llm: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    sttModel: 'whisper-1',
    ttsModel: 'gpt-4o-mini-tts',
    ttsVoice: 'coral',
  },
};

export function createDefaultProgress(): AppProgress {
  return {
    version: PROGRESS_VERSION,
    onboarded: false,
    profile: {
      name: '小小探险家',
      gradeBand: 'middle',
      createdAt: new Date().toISOString(),
    },
    xp: 0,
    stars: 0,
    streak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    dailyGoalMin: 15,
    completedLessons: [],
    quizScores: {},
    badges: [],
    sessions: [],
    keyStats: {},
    dailyActivity: {},
    settings: {
      ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeNumber(value: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function sanitizeString(value: unknown, fallback: string, maxLength = 200): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLength);
}

export function normalizeProgress(input: unknown): AppProgress {
  const base = createDefaultProgress();
  if (!isRecord(input)) return base;

  const profileInput = isRecord(input.profile) ? input.profile : {};
  const settingsInput = isRecord(input.settings) ? input.settings : {};
  const llmInput = isRecord(settingsInput.llm) ? settingsInput.llm : {};
  const gradeBand =
    profileInput.gradeBand === 'lower' || profileInput.gradeBand === 'middle' || profileInput.gradeBand === 'upper'
      ? profileInput.gradeBand
      : base.profile.gradeBand;

  const completedLessons = Array.isArray(input.completedLessons)
    ? Array.from(new Set(input.completedLessons.filter((item): item is string => typeof item === 'string')))
    : [];

  const quizScores: Record<string, number> = {};
  if (isRecord(input.quizScores)) {
    for (const [key, value] of Object.entries(input.quizScores)) {
      if (typeof value === 'number' && Number.isFinite(value)) quizScores[key] = Math.min(100, Math.max(0, value));
    }
  }

  const sessions: PracticeSession[] = Array.isArray(input.sessions)
    ? input.sessions
        .filter((item): item is PracticeSession => isRecord(item) && typeof item.mode === 'string')
        .slice(0, 80)
    : [];

  const keyStats: Record<string, KeyStat> = {};
  if (isRecord(input.keyStats)) {
    for (const [key, value] of Object.entries(input.keyStats)) {
      if (!isRecord(value)) continue;
      keyStats[key] = {
        attempts: sanitizeNumber(value.attempts, 0, 0, 1_000_000),
        errors: sanitizeNumber(value.errors, 0, 0, 1_000_000),
      };
    }
  }

  const dailyActivity: Record<string, DailyActivity> = {};
  if (isRecord(input.dailyActivity)) {
    for (const [key, value] of Object.entries(input.dailyActivity)) {
      if (!isRecord(value)) continue;
      dailyActivity[key] = {
        seconds: sanitizeNumber(value.seconds, 0, 0, 86_400),
        xp: sanitizeNumber(value.xp, 0, 0, 100_000),
        sessions: sanitizeNumber(value.sessions, 0, 0, 10_000),
        lessons: sanitizeNumber(value.lessons, 0, 0, 10_000),
      };
    }
  }

  const badgeIds = new Set(BADGES.map((badge) => badge.id));
  const badges = Array.isArray(input.badges)
    ? Array.from(new Set(input.badges.filter((item): item is string => typeof item === 'string' && badgeIds.has(item))))
    : [];

  return {
    version: PROGRESS_VERSION,
    onboarded: Boolean(input.onboarded),
    profile: {
      name: sanitizeString(profileInput.name, base.profile.name, 20).trim() || base.profile.name,
      gradeBand,
      createdAt: sanitizeString(profileInput.createdAt, base.profile.createdAt, 40),
    },
    xp: sanitizeNumber(input.xp, 0, 0, 10_000_000),
    stars: sanitizeNumber(input.stars, 0, 0, 1_000_000),
    streak: sanitizeNumber(input.streak, 0, 0, 100_000),
    bestStreak: sanitizeNumber(input.bestStreak, 0, 0, 100_000),
    lastActiveDate: typeof input.lastActiveDate === 'string' ? input.lastActiveDate : null,
    dailyGoalMin: sanitizeNumber(input.dailyGoalMin, base.dailyGoalMin, 5, 120),
    completedLessons,
    quizScores,
    badges,
    sessions,
    keyStats,
    dailyActivity,
    settings: {
      sound: typeof settingsInput.sound === 'boolean' ? settingsInput.sound : base.settings.sound,
      narration:
        typeof settingsInput.narration === 'boolean' ? settingsInput.narration : base.settings.narration,
      voiceRate: sanitizeNumber(settingsInput.voiceRate, base.settings.voiceRate, 0.6, 1.4),
      continuousVoice:
        typeof settingsInput.continuousVoice === 'boolean'
          ? settingsInput.continuousVoice
          : base.settings.continuousVoice,
      llm: {
        baseUrl: sanitizeString(llmInput.baseUrl, base.settings.llm.baseUrl, 300),
        apiKey: sanitizeString(llmInput.apiKey, '', 400),
        model: sanitizeString(llmInput.model, base.settings.llm.model, 100),
        sttModel: sanitizeString(llmInput.sttModel, base.settings.llm.sttModel, 100),
        ttsModel: sanitizeString(llmInput.ttsModel, base.settings.llm.ttsModel, 100),
        ttsVoice: sanitizeString(llmInput.ttsVoice, base.settings.llm.ttsVoice, 60),
      },
    },
  };
}

export function loadProgress(): AppProgress {
  if (typeof window === 'undefined') return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: AppProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage may be unavailable in private mode. The app still works for the current session.
  }
}

export function clearStoredProgress(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
