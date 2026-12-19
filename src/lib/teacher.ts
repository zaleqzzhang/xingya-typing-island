import { LESSON_MAP } from '../data/lessons';
import { PRACTICE_MODE_MAP } from '../data/practice';

export const QUICK_PROMPTS = [
  '为什么手指要放在基准键？',
  '总按错键怎么办？',
  '给我一个 1 分钟小挑战',
  '怎样打得更快？',
  '讲个打字小故事',
];

export const LESSON_QUICK_PROMPTS = ['这一页怎么打？', '给我一个记忆小窍门', '再讲一遍'];
export const PRACTICE_QUICK_PROMPTS = ['这题用什么手指？', '给我一个提示', '鼓励我一下'];
export const GROWTH_QUICK_PROMPTS = ['我最弱的键是什么？', '下一步练什么？'];

export interface TeacherConversationAudioState {
  panelOpen: boolean;
  quickActive: boolean;
  composerFocused: boolean;
  listening: boolean;
  recording: boolean;
  transcribing: boolean;
  sending: boolean;
  speaking: boolean;
}

export function shouldSuppressBackgroundAudio(state: TeacherConversationAudioState): boolean {
  return (
    state.panelOpen ||
    state.quickActive ||
    state.composerFocused ||
    state.listening ||
    state.recording ||
    state.transcribing ||
    state.sending ||
    state.speaking
  );
}

export function buildPageContext(path: string): string {
  const segments = path.split('/').filter(Boolean);
  const root = segments[0] ?? 'home';
  if (root === 'academy' && segments[1]) {
    const lesson = LESSON_MAP[segments[1]];
    if (lesson) {
      return `孩子正在学习打字课堂《${lesson.title}》，本课重点键：${lesson.focusKeys.join('、')}。`;
    }
  }
  if (root === 'practice' && segments[1]) {
    const mode = PRACTICE_MODE_MAP[segments[1] as keyof typeof PRACTICE_MODE_MAP];
    if (mode) {
      return `孩子正在闯关练习《${mode.title}》，本关技能：${mode.skills.join('、')}。`;
    }
  }
  const labels: Record<string, string> = {
    home: '首页',
    academy: '打字课堂列表',
    practice: '闯关练习列表',
    teacher: '语音教室',
    growth: '成长档案',
  };
  return `孩子当前在「${labels[root] ?? '星芽打字岛'}」。`;
}

export function getQuickPrompts(path: string): string[] {
  const segments = path.split('/').filter(Boolean);
  const root = segments[0] ?? 'home';
  if (root === 'academy' && segments[1]) return LESSON_QUICK_PROMPTS;
  if (root === 'practice' && segments[1]) return PRACTICE_QUICK_PROMPTS;
  if (root === 'growth') return GROWTH_QUICK_PROMPTS;
  return QUICK_PROMPTS;
}
