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

const CONVERSATION_QUESTION_PATTERN =
  /[?？]|(吗|呢|什么|怎么|怎样|为什么|为何|如何|哪|谁|几|多少|是不是|能不能|可不可以|会不会|要不要|该不该|怎么写|怎么说|什么意思)/;
const FAREWELL_MENTION_PATTERN =
  /(说|讲|写|读|教|学|翻译|英文|拼音|意思).{0,4}(晚安|再见|拜拜)|(晚安|再见|拜拜).{0,3}(是什么意思|怎么写|怎么说|的英文|拼音|故事|歌曲|歌|绘本|诗|电影|动画)/;
const NEGATIVE_EXIT_PATTERN =
  /(不想|不要|不能|别|没有|没|不用|不准备|不是).{0,8}(睡觉|休息|练习|打字|上课|写作业|走|聊|退出|关闭|结束|说再见|说晚安|说拜拜)/;
const REFUSAL_EXIT_PATTERN =
  /不(去|再|继续|想|要)?(睡觉|休息|练习|打字|上课|写作业|走|退出|关闭|结束|说再见|说晚安|说拜拜)/;
const EXIT_PHRASES = [
  '晚安',
  '再见',
  '拜拜',
  '明天见',
  '下次见',
  '下次再聊',
  '下次再学',
  '下次再练',
  '明天再聊',
  '明天再学',
  '明天再练',
  '等会儿再聊',
  '待会儿再聊',
  '回头见',
  '先不聊了',
  '不聊了',
  '今天不聊了',
  '结束对话',
  '退出对话',
  '退出聊天',
  '关闭对话',
  '关闭聊天',
  '关闭老师',
  '关闭星星老师',
  '先聊到这里',
  '就聊到这里',
  '今天先到这里',
  '今天就到这里',
  '今天先学到这里',
  '今天就学到这里',
  '先这样',
  '就这样吧',
  '我要走了',
  '我先走了',
  '我走了',
  '我要睡觉',
  '我要去睡觉',
  '我要睡觉了',
  '我去睡觉',
  '我去睡觉了',
  '睡觉去了',
  '先睡了',
  '我先睡了',
  '我要睡了',
  '我去睡了',
  '我想睡了',
  '我要休息',
  '我要去休息',
  '我要休息了',
  '我去休息',
  '我去休息了',
  '先休息了',
  '我先休息了',
  '我要写作业',
  '我要去写作业',
  '我要写作业了',
  '我去写作业了',
  '我要上课',
  '我要去上课',
  '我要去上课了',
  '我去上课了',
  '我要练习',
  '我要去练习',
  '我要去练习了',
  '我去练习了',
  '我要练习了',
  '去练习了',
  '继续练习',
  '我要打字',
  '我要去打字',
  '我要去打字了',
  '我去打字了',
  '我要打字了',
  '去打字了',
  '我要闯关',
  '我要去闯关',
  '我要去闯关了',
  '我去闯关了',
  '去闯关了',
  '我要开始练习了',
  '我要开始打字了',
  '我去复习了',
  '我要复习了',
  '下次再找老师',
  '下次再找星星老师',
  '我先忙了',
  '我去忙了',
  '不打扰老师了',
  '不打扰星星老师了',
  '我困了想睡觉',
  '我困了要睡觉',
];

export function isConversationQuestionLike(text: string): boolean {
  return CONVERSATION_QUESTION_PATTERN.test(text.trim().toLowerCase());
}

export function isConversationExitIntent(text: string): boolean {
  const raw = text.trim().toLowerCase();
  const normalized = raw.replace(/[\s，。！？、,.!?~～…]/g, '');
  if (!normalized || normalized.length > 80) return false;
  if (
    isConversationQuestionLike(raw) ||
    FAREWELL_MENTION_PATTERN.test(raw) ||
    NEGATIVE_EXIT_PATTERN.test(normalized) ||
    REFUSAL_EXIT_PATTERN.test(normalized)
  ) {
    return false;
  }
  if (/(我)?(好|有点|太|很)?困了/.test(normalized) || /(我)?(想|要|准备)睡觉/.test(normalized)) return true;
  return EXIT_PHRASES.some((phrase) => normalized.includes(phrase));
}

export function isConversationClosingReply(text: string): boolean {
  const raw = text.trim();
  if (!raw || raw.length > 100 || isConversationQuestionLike(raw)) return false;
  if (/(说|讲|写|读|教|学|翻译|英文|拼音|意思).{0,4}(晚安|再见|拜拜)[！!。.~～…\s]*$/.test(raw)) {
    return false;
  }
  return (
    /(晚安|再见|拜拜|明天见|下次见|下次再聊|下次再学|下次再练|回头见|等你回来)[！!。.~～…\s]*$/.test(raw) ||
    /^(晚安|再见|拜拜|明天见|下次见)[！!，,。.~～…\s]/.test(raw)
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
