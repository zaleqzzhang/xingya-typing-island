import { describe, expect, it } from 'vitest';
import {
  buildPageContext,
  getQuickPrompts,
  shouldSuppressBackgroundAudio,
  type TeacherConversationAudioState,
} from './teacher';

const IDLE_TEACHER_AUDIO: TeacherConversationAudioState = {
  panelOpen: false,
  quickActive: false,
  composerFocused: false,
  listening: false,
  recording: false,
  transcribing: false,
  sending: false,
  speaking: false,
};

describe('teacher conversation background audio', () => {
  it('keeps background audio available while the teacher is idle and closed', () => {
    expect(shouldSuppressBackgroundAudio(IDLE_TEACHER_AUDIO)).toBe(false);
  });

  it.each([
    'panelOpen',
    'quickActive',
    'composerFocused',
    'listening',
    'recording',
    'transcribing',
    'sending',
    'speaking',
  ] as const)('suppresses background audio during %s', (state) => {
    expect(shouldSuppressBackgroundAudio({ ...IDLE_TEACHER_AUDIO, [state]: true })).toBe(true);
  });
});

describe('global teacher page context', () => {
  it('provides lesson context and lesson-specific quick prompts', () => {
    expect(buildPageContext('/academy/home-base')).toContain('基准键：八个小家');
    expect(buildPageContext('/academy/home-base')).toContain('本课重点键');
    expect(getQuickPrompts('/academy/home-base')).toEqual(['这一页怎么打？', '给我一个记忆小窍门', '再讲一遍']);
  });

  it('provides practice context and practice-specific quick prompts', () => {
    expect(buildPageContext('/practice/home-warmup')).toContain('基准键热身操');
    expect(getQuickPrompts('/practice/home-warmup')).toEqual(['这题用什么手指？', '给我一个提示', '鼓励我一下']);
  });

  it('falls back to home prompts and identifies growth context', () => {
    expect(buildPageContext('/home')).toContain('首页');
    expect(getQuickPrompts('/home')).toContain('为什么手指要放在基准键？');
    expect(getQuickPrompts('/growth')).toEqual(['我最弱的键是什么？', '下一步练什么？']);
  });
});
