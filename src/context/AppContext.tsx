import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AppProgress,
  BadgeDef,
  GradeBand,
  KeyStat,
  LlmSettings,
  PracticeModeId,
  PracticeResult,
  PracticeSession,
  UserSettings,
} from '../types';
import { evaluateBadges } from '../data/badges';
import { LESSON_MAP } from '../data/lessons';
import {
  clearStoredProgress,
  createDefaultProgress,
  loadProgress,
  normalizeProgress,
  saveProgress,
} from '../lib/storage';
import {
  calculateMetrics,
  ensureTodayActivity,
  findWeakKeys,
  levelFromXp,
  localDateKey,
  mergeKeyStats,
  nextStreak,
  starsForResult,
  xpForResult,
} from '../lib/typing';

export interface LessonCompletionResult {
  firstTime: boolean;
  xpGained: number;
  starsGained: number;
  newBadges: BadgeDef[];
}

export interface PracticeInput {
  mode: PracticeModeId;
  modeLabel: string;
  totalPrompts: number;
  completedPrompts: number;
  correct: number;
  errors: number;
  elapsedMs: number;
  keyStats: Record<string, KeyStat>;
  completed: boolean;
}

interface AppContextValue {
  progress: AppProgress;
  completeOnboarding: (name: string, gradeBand: GradeBand) => void;
  completeLesson: (lessonId: string, score: number) => LessonCompletionResult;
  recordPractice: (input: PracticeInput) => PracticeResult;
  updateSettings: (patch: Partial<Omit<UserSettings, 'llm'>>) => void;
  updateLlmSettings: (patch: Partial<LlmSettings>) => void;
  updateProfile: (patch: Partial<Pick<AppProgress['profile'], 'name' | 'gradeBand'>>) => void;
  resetProgress: () => void;
  importProgress: (raw: string) => { ok: boolean; message: string };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<AppProgress>(() => loadProgress());
  const progressRef = useRef(progress);

  useEffect(() => {
    progressRef.current = progress;
    saveProgress(progress);
  }, [progress]);

  const commit = useCallback((next: AppProgress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  }, []);

  const completeOnboarding = useCallback(
    (name: string, gradeBand: GradeBand) => {
      const current = progressRef.current;
      const cleanName = name.trim().slice(0, 12) || '小小探险家';
      commit({
        ...current,
        onboarded: true,
        profile: {
          ...current.profile,
          name: cleanName,
          gradeBand,
        },
      });
    },
    [commit],
  );

  const completeLesson = useCallback(
    (lessonId: string, score: number): LessonCompletionResult => {
      const current = progressRef.current;
      const lesson = LESSON_MAP[lessonId];
      if (!lesson) {
        return { firstTime: false, xpGained: 0, starsGained: 0, newBadges: [] };
      }

      const today = localDateKey();
      const firstTime = !current.completedLessons.includes(lessonId);
      const xpGained = firstTime ? lesson.xp : 0;
      const starsGained = firstTime ? 2 : 0;
      const streak = nextStreak(current.lastActiveDate, today, current.streak);
      const activity = ensureTodayActivity(current, today);
      const previousDay = activity[today];
      activity[today] = {
        ...previousDay,
        seconds: previousDay.seconds + (firstTime ? 60 : 0),
        xp: previousDay.xp + xpGained,
        lessons: previousDay.lessons + (firstTime ? 1 : 0),
      };

      const draft: AppProgress = {
        ...current,
        completedLessons: firstTime ? [...current.completedLessons, lessonId] : current.completedLessons,
        quizScores: {
          ...current.quizScores,
          [lessonId]: Math.max(current.quizScores[lessonId] ?? 0, Math.min(100, Math.max(0, Math.round(score)))),
        },
        xp: current.xp + xpGained,
        stars: current.stars + starsGained,
        streak,
        bestStreak: Math.max(current.bestStreak, streak),
        lastActiveDate: today,
        dailyActivity: activity,
      };

      const newBadges = evaluateBadges(draft);
      const next: AppProgress = {
        ...draft,
        badges: [...draft.badges, ...newBadges.map((badge) => badge.id)],
      };
      commit(next);
      return { firstTime, xpGained, starsGained, newBadges };
    },
    [commit],
  );

  const recordPractice = useCallback(
    (input: PracticeInput): PracticeResult => {
      const current = progressRef.current;
      const today = localDateKey();
      const metrics = calculateMetrics({
        correct: input.correct,
        errors: input.errors,
        elapsedMs: input.elapsedMs,
      });
      const completed = input.completed && input.completedPrompts > 0;
      const stars = starsForResult(metrics.accuracy, completed);
      const baseXp = xpForResult(stars, input.completedPrompts, metrics.accuracy);
      const xpEarned = completed ? baseXp : Math.max(5, Math.round(baseXp * 0.5));
      const mergedKeyStats = mergeKeyStats(current.keyStats, input.keyStats);
      const weakKeys = findWeakKeys(mergedKeyStats, 3);
      const session: PracticeSession = {
        id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        mode: input.mode,
        modeLabel: input.modeLabel,
        date: new Date().toISOString(),
        durationSec: Math.max(1, Math.round(input.elapsedMs / 1000)),
        wpm: metrics.wpm,
        cpm: metrics.cpm,
        accuracy: metrics.accuracy,
        correct: input.correct,
        errors: input.errors,
        completedPrompts: input.completedPrompts,
        totalPrompts: input.totalPrompts,
        xp: xpEarned,
        stars,
        weakKeys,
      };

      const streak = nextStreak(current.lastActiveDate, today, current.streak);
      const activity = ensureTodayActivity(current, today);
      const previousDay = activity[today];
      activity[today] = {
        ...previousDay,
        seconds: previousDay.seconds + session.durationSec,
        xp: previousDay.xp + xpEarned,
        sessions: previousDay.sessions + 1,
      };

      const levelBefore = levelFromXp(current.xp);
      const draft: AppProgress = {
        ...current,
        xp: current.xp + xpEarned,
        stars: current.stars + stars,
        streak,
        bestStreak: Math.max(current.bestStreak, streak),
        lastActiveDate: today,
        sessions: [session, ...current.sessions].slice(0, 80),
        keyStats: mergedKeyStats,
        dailyActivity: activity,
      };
      const levelAfter = levelFromXp(draft.xp);
      const newBadges = evaluateBadges(draft);
      const next: AppProgress = {
        ...draft,
        badges: [...draft.badges, ...newBadges.map((badge) => badge.id)],
      };
      commit(next);

      return {
        session,
        newBadges,
        levelBefore,
        levelAfter,
      };
    },
    [commit],
  );

  const updateSettings = useCallback(
    (patch: Partial<Omit<UserSettings, 'llm'>>) => {
      const current = progressRef.current;
      commit({
        ...current,
        settings: {
          ...current.settings,
          ...patch,
        },
      });
    },
    [commit],
  );

  const updateLlmSettings = useCallback(
    (patch: Partial<LlmSettings>) => {
      const current = progressRef.current;
      commit({
        ...current,
        settings: {
          ...current.settings,
          llm: {
            ...current.settings.llm,
            ...patch,
          },
        },
      });
    },
    [commit],
  );

  const updateProfile = useCallback(
    (patch: Partial<Pick<AppProgress['profile'], 'name' | 'gradeBand'>>) => {
      const current = progressRef.current;
      const nextName =
        patch.name !== undefined ? patch.name.trim().slice(0, 12) || current.profile.name : current.profile.name;
      commit({
        ...current,
        profile: {
          ...current.profile,
          ...patch,
          name: nextName,
        },
      });
    },
    [commit],
  );

  const resetProgress = useCallback(() => {
    const current = progressRef.current;
    const fresh = createDefaultProgress();
    fresh.settings = {
      ...current.settings,
      llm: { ...current.settings.llm },
    };
    clearStoredProgress();
    commit(fresh);
  }, [commit]);

  const importProgress = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(raw) as unknown;
        const normalized = normalizeProgress(parsed);
        if (typeof parsed !== 'object' || parsed === null || !('profile' in parsed)) {
          return { ok: false, message: '这不是有效的星芽学习档案。' };
        }
        normalized.onboarded = true;
        commit(normalized);
        return { ok: true, message: '学习档案已恢复，欢迎回来！' };
      } catch {
        return { ok: false, message: '档案内容无法识别，请检查文件是否完整。' };
      }
    },
    [commit],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      progress,
      completeOnboarding,
      completeLesson,
      recordPractice,
      updateSettings,
      updateLlmSettings,
      updateProfile,
      resetProgress,
      importProgress,
    }),
    [
      progress,
      completeOnboarding,
      completeLesson,
      recordPractice,
      updateSettings,
      updateLlmSettings,
      updateProfile,
      resetProgress,
      importProgress,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
