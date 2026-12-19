import { describe, expect, it } from 'vitest';
import { createDefaultProgress, normalizeProgress } from './storage';

describe('progress normalization', () => {
  it('returns safe defaults for missing or invalid data', () => {
    const base = createDefaultProgress();
    for (const input of [null, 'broken']) {
      const normalized = normalizeProgress(input);
      expect(normalized).toMatchObject({
        onboarded: false,
        xp: 0,
        stars: 0,
        completedLessons: [],
        badges: [],
        sessions: [],
        keyStats: {},
        dailyActivity: {},
        profile: { name: '小小探险家', gradeBand: 'middle' },
        settings: { sound: true, narration: true, continuousVoice: true, voiceRate: 1 },
      });
      expect(normalized.settings.llm).toEqual(base.settings.llm);
      expect(normalized.profile.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });

  it('fills audio model defaults for progress saved by an older version', () => {
    const old = createDefaultProgress();
    const oldLlm = old.settings.llm as Partial<typeof old.settings.llm>;
    delete oldLlm.sttModel;
    delete oldLlm.ttsModel;
    delete oldLlm.ttsVoice;
    const normalized = normalizeProgress(old);
    expect(normalized.settings.llm.sttModel).toBe('whisper-1');
    expect(normalized.settings.llm.ttsModel).toBe('gpt-4o-mini-tts');
    expect(normalized.settings.llm.ttsVoice).toBe('coral');
  });

  it('sanitizes names, clamps numbers, and removes unknown badges', () => {
    const normalized = normalizeProgress({
      onboarded: true,
      profile: { name: '  一个非常非常非常非常长的昵称  ', gradeBand: 'invalid' },
      xp: -500,
      stars: 3.7,
      dailyGoalMin: 999,
      badges: ['first-step', 'not-a-real-badge', 'first-step'],
      settings: { voiceRate: 99 },
    });
    expect(normalized.profile.name.length).toBeLessThanOrEqual(20);
    expect(normalized.profile.gradeBand).toBe('middle');
    expect(normalized.xp).toBe(0);
    expect(normalized.dailyGoalMin).toBe(120);
    expect(normalized.badges).toEqual(['first-step']);
    expect(normalized.settings.voiceRate).toBe(1.4);
  });

  it('keeps valid settings, key stats, activity and quiz scores', () => {
    const base = createDefaultProgress();
    base.onboarded = true;
    base.profile.name = '小星';
    base.profile.gradeBand = 'lower';
    base.xp = 126;
    base.stars = 5;
    base.completedLessons = ['posture'];
    base.quizScores = { posture: 100 };
    base.keyStats = { f: { attempts: 12, errors: 1 } };
    base.dailyActivity = { '2026-12-19': { seconds: 95, xp: 50, sessions: 1, lessons: 1 } };
    base.settings.llm.apiKey = 'sk-local-only';
    const normalized = normalizeProgress(base);
    expect(normalized.profile).toMatchObject({ name: '小星', gradeBand: 'lower' });
    expect(normalized.completedLessons).toEqual(['posture']);
    expect(normalized.quizScores.posture).toBe(100);
    expect(normalized.keyStats.f).toEqual({ attempts: 12, errors: 1 });
    expect(normalized.dailyActivity['2026-12-19'].seconds).toBe(95);
    expect(normalized.settings.llm.apiKey).toBe('sk-local-only');
  });
});
