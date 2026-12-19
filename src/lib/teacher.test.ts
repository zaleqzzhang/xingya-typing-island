import { describe, expect, it } from 'vitest';
import {
  buildPageContext,
  getQuickPrompts,
  isConversationClosingReply,
  isConversationExitIntent,
  isConversationQuestionLike,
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

describe('teacher conversation exit intent', () => {
  it.each([
    '晚安',
    '星星老师再见',
    '拜拜啦',
    '明天见',
    '我要去练习了',
    '继续练习',
    '谢谢老师，晚安！',
    '今天先到这里吧',
    '我困了',
    '我要去写作业了',
    '先不聊了',
    '不聊了',
    '我要去睡觉啦',
    '关闭星星老师',
  ])('recognizes exit phrase: %s', (text) => {
    expect(isConversationExitIntent(text)).toBe(true);
  });

  it.each([
    '晚安是什么意思？',
    '再见怎么写？',
    '怎么退出聊天？',
    '我不想睡觉',
    '不要结束对话',
    '别关闭星星老师',
    '谢谢老师',
    '你可以对爸爸妈妈说晚安。',
    '我想听晚安故事',
    '我今天不想去练习',
    '我不去练习了',
    '我们继续学习晚安这个词。',
  ])('does not exit for: %s', (text) => {
    expect(isConversationExitIntent(text)).toBe(false);
  });

  it('detects closing replies without treating teaching mentions as goodbye', () => {
    expect(isConversationClosingReply('好的，晚安。')).toBe(true);
    expect(isConversationClosingReply('晚安，明天见！')).toBe(true);
    expect(isConversationClosingReply('下次见！')).toBe(true);
    expect(isConversationClosingReply('你可以对爸爸妈妈说晚安。')).toBe(false);
    expect(isConversationClosingReply('晚安是什么意思？')).toBe(false);
    expect(isConversationClosingReply('我们继续学习晚安这个词。')).toBe(false);
  });

  it('distinguishes real questions from short exit phrases', () => {
    expect(isConversationQuestionLike('晚安是什么意思？')).toBe(true);
    expect(isConversationQuestionLike('晚安')).toBe(false);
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
