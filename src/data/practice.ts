import type { GradeBand, PracticeMode, PracticeModeId, PromptItem } from '../types';
import { buildSmartDrill, seededRandom, shuffle } from '../lib/typing';

export const PRACTICE_MODES: PracticeMode[] = [
  {
    id: 'home-warmup',
    title: '基准键热身操',
    shortTitle: '热身操',
    tagline: '先让八个小家记住你',
    description: '从单个基准键到短组合，活动手指，找到轻轻回位的感觉。',
    accent: '#2FB995',
    soft: '#E2F8F2',
    glyph: '🏡',
    difficulty: 1,
    skills: ['基准键', '回位', '节奏'],
    count: 10,
    cover: 'practice-home-warmup.webp',
  },
  {
    id: 'letter-rain',
    title: '字母流星雨',
    shortTitle: '字母雨',
    tagline: '看准流星，敲下最亮的那一颗',
    description: '单个字母和短组合轮流出现，键盘提示会告诉你该用哪根手指。',
    accent: '#4A8DF8',
    soft: '#E6F0FF',
    glyph: '🌠',
    difficulty: 1,
    skills: ['字母定位', '手指分工', '反应'],
    count: 18,
    cover: 'practice-letter-rain.webp',
  },
  {
    id: 'word-rocket',
    title: '单词小火箭',
    shortTitle: '单词火箭',
    tagline: '一个字母一点动力，送火箭冲上云霄',
    description: '按年级精选常用单词，边认词义边练习连贯输入和空格节奏。',
    accent: '#F26B5B',
    soft: '#FFE8E4',
    glyph: '🚀',
    difficulty: 2,
    skills: ['单词', '空格', '连贯'],
    count: 12,
    cover: 'practice-rocket.webp',
  },
  {
    id: 'pinyin-poet',
    title: '拼音小诗人',
    shortTitle: '拼音诗人',
    tagline: '敲出拼音，再按空格变出汉字',
    description: '看词语、打拼音、按空格确认，提前熟悉中文输入法的节奏。',
    accent: '#A763E8',
    soft: '#F2E8FF',
    glyph: '🪶',
    difficulty: 2,
    skills: ['拼音', '空格确认', '中文输入'],
    count: 9,
    cover: 'lesson-pinyin.webp',
  },
  {
    id: 'blind-castle',
    title: '盲打小城堡',
    shortTitle: '盲打城堡',
    tagline: '眼睛看屏幕，手指自己找到路',
    description: '减少键盘提示，用短句练习不看键盘的肌肉记忆，准确比速度更重要。',
    accent: '#F4A53B',
    soft: '#FFF1D9',
    glyph: '🏰',
    difficulty: 3,
    skills: ['盲打', '短句', '专注'],
    count: 10,
    cover: 'lesson-blind.webp',
  },
  {
    id: 'smart-drill',
    title: '弱键特训营',
    shortTitle: '弱键特训',
    tagline: '哪里容易错，就专门练哪里',
    description: '根据你的真实练习记录，找出最容易出错的按键，生成专属小组合。',
    accent: '#2FA9D6',
    soft: '#E2F5FC',
    glyph: '🎯',
    difficulty: 2,
    skills: ['自适应', '弱键', '个性化'],
    count: 12,
    cover: 'practice-smart-drill.webp',
  },
];

export const PRACTICE_MODE_MAP: Record<PracticeModeId, PracticeMode> = Object.fromEntries(
  PRACTICE_MODES.map((mode) => [mode.id, mode]),
) as Record<PracticeModeId, PracticeMode>;

const HOME_WARMUP: PromptItem[] = [
  { id: 'hw-0', target: 'asdf', display: 'asdf', sub: '左手四个基准键' },
  { id: 'hw-1', target: 'jkl;', display: 'jkl;', sub: '右手四个基准键' },
  { id: 'hw-2', target: 'aa ss', display: 'aa ss', sub: '小指与无名指轮流回位' },
  { id: 'hw-3', target: 'dd ff', display: 'dd ff', sub: '中指与食指轻轻敲' },
  { id: 'hw-4', target: 'jj kk', display: 'jj kk', sub: '右手食指与中指' },
  { id: 'hw-5', target: 'll ;;', display: 'll ;;', sub: '无名指与小指' },
  { id: 'hw-6', target: 'ask dad', display: 'ask dad', sub: '试着连贯地敲出来' },
  { id: 'hw-7', target: 'a lad', display: 'a lad', sub: '空格用大拇指' },
  { id: 'hw-8', target: 'fall', display: 'fall', sub: '注意左右手食指' },
  { id: 'hw-9', target: 'salad', display: 'salad', sub: '最后一关，保持节奏' },
];

const LETTER_RAIN: Record<GradeBand, string[]> = {
  lower: [
    'a', 's', 'd', 'f', 'j', 'k', 'l', ';', 'a', 's', 'd', 'f', 'j', 'k', 'e', 'r', 'u', 'i', 'ty', 'fr',
  ],
  middle: [
    'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';',
    'z', 'x', 'c', 'v', 'b', 'n', 'm', 'ju', 'dk', 'sl',
  ],
  upper: [
    'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';',
    'z', 'x', 'c', 'v', 'b', 'n', 'm', 'qu', 'ry', 'vm', 'bl', 'px',
  ],
};

interface WordEntry {
  word: string;
  meaning: string;
}

const WORDS: Record<GradeBand, WordEntry[]> = {
  lower: [
    { word: 'cat', meaning: '小猫' },
    { word: 'dog', meaning: '小狗' },
    { word: 'sun', meaning: '太阳' },
    { word: 'book', meaning: '书' },
    { word: 'star', meaning: '星星' },
    { word: 'fish', meaning: '小鱼' },
    { word: 'milk', meaning: '牛奶' },
    { word: 'bird', meaning: '小鸟' },
    { word: 'moon', meaning: '月亮' },
    { word: 'tree', meaning: '大树' },
    { word: 'jump', meaning: '跳跃' },
    { word: 'play', meaning: '玩耍' },
    { word: 'happy', meaning: '快乐的' },
    { word: 'school', meaning: '学校' },
    { word: 'friend', meaning: '朋友' },
  ],
  middle: [
    { word: 'planet', meaning: '行星' },
    { word: 'garden', meaning: '花园' },
    { word: 'bright', meaning: '明亮的' },
    { word: 'whisper', meaning: '悄悄话' },
    { word: 'keyboard', meaning: '键盘' },
    { word: 'journey', meaning: '旅程' },
    { word: 'rainbow', meaning: '彩虹' },
    { word: 'curious', meaning: '好奇的' },
    { word: 'explore', meaning: '探索' },
    { word: 'morning', meaning: '早晨' },
    { word: 'teacher', meaning: '老师' },
    { word: 'practice', meaning: '练习' },
    { word: 'wonder', meaning: '奇妙' },
    { word: 'courage', meaning: '勇气' },
    { word: 'dream', meaning: '梦想' },
  ],
  upper: [
    { word: 'adventure', meaning: '冒险' },
    { word: 'constellation', meaning: '星座' },
    { word: 'imagination', meaning: '想象力' },
    { word: 'discover', meaning: '发现' },
    { word: 'knowledge', meaning: '知识' },
    { word: 'challenge', meaning: '挑战' },
    { word: 'excellent', meaning: '优秀的' },
    { word: 'harmony', meaning: '和谐' },
    { word: 'mystery', meaning: '奥秘' },
    { word: 'telescope', meaning: '望远镜' },
    { word: 'vocabulary', meaning: '词汇' },
    { word: 'celebrate', meaning: '庆祝' },
    { word: 'inspire', meaning: '启发' },
    { word: 'curiosity', meaning: '好奇心' },
    { word: 'journey', meaning: '旅程' },
  ],
};

interface PinyinEntry {
  hanzi: string;
  pinyin: string;
}

const PINYIN: Record<GradeBand, PinyinEntry[]> = {
  lower: [
    { hanzi: '春天', pinyin: 'chun tian' },
    { hanzi: '小鸟', pinyin: 'xiao niao' },
    { hanzi: '太阳', pinyin: 'tai yang' },
    { hanzi: '朋友', pinyin: 'peng you' },
    { hanzi: '星星', pinyin: 'xing xing' },
    { hanzi: '花朵', pinyin: 'hua duo' },
    { hanzi: '快乐', pinyin: 'kuai le' },
    { hanzi: '读书', pinyin: 'du shu' },
    { hanzi: '勇敢', pinyin: 'yong gan' },
  ],
  middle: [
    { hanzi: '探索', pinyin: 'tan suo' },
    { hanzi: '彩虹', pinyin: 'cai hong' },
    { hanzi: '认真', pinyin: 'ren zhen' },
    { hanzi: '键盘', pinyin: 'jian pan' },
    { hanzi: '想象', pinyin: 'xiang xiang' },
    { hanzi: '坚持', pinyin: 'jian chi' },
    { hanzi: '合作', pinyin: 'he zuo' },
    { hanzi: '奇妙', pinyin: 'qi miao' },
    { hanzi: '进步', pinyin: 'jin bu' },
  ],
  upper: [
    { hanzi: '奇思妙想', pinyin: 'qi si miao xiang' },
    { hanzi: '一丝不苟', pinyin: 'yi si bu gou' },
    { hanzi: '专心致志', pinyin: 'zhuan xin zhi zhi' },
    { hanzi: '星光灿烂', pinyin: 'xing guang can lan' },
    { hanzi: '循序渐进', pinyin: 'xu xu jian jin' },
    { hanzi: '持之以恒', pinyin: 'chi zhi yi heng' },
    { hanzi: '熟能生巧', pinyin: 'shu neng sheng qiao' },
    { hanzi: '学以致用', pinyin: 'xue yi zhi yong' },
    { hanzi: '未来可期', pinyin: 'wei lai ke qi' },
  ],
};

const BLIND_TEXTS: Record<GradeBand, string[]> = {
  lower: [
    'i can type',
    'a cat can run',
    'we love to read',
    'look at the star',
    'my book is fun',
    'play in the sun',
    'good job',
    'keep going',
    'type with care',
    'smile and try',
  ],
  middle: [
    'type with happy hands',
    'look up and smile',
    'practice makes progress',
    'small keys big ideas',
    'slow down and stay calm',
    'keep your eyes on the screen',
    'every letter is a small step',
    'nice work today',
    'learn explore and grow',
    'your fingers can remember',
  ],
  upper: [
    'small steps make big progress',
    'accuracy comes before speed',
    'kind words are bright stars',
    'good practice builds quiet confidence',
    'keep your eyes on the screen',
    'every journey begins with one step',
    'curiosity opens every door',
    'calm hands make clean words',
    'learn explore and grow',
    'your fingers remember the way',
  ],
};

function withIds(prefix: string, values: string[], sub?: string): PromptItem[] {
  return values.map((value, index) => ({
    id: `${prefix}-${index}`,
    target: value,
    display: value,
    sub,
  }));
}

export function buildPromptQueue(
  mode: PracticeModeId,
  gradeBand: GradeBand,
  weakKeys: string[] = [],
  seed = Date.now(),
): PromptItem[] {
  const rng = seededRandom(seed);

  if (mode === 'home-warmup') {
    return HOME_WARMUP.map((item) => ({ ...item }));
  }

  if (mode === 'letter-rain') {
    const source = shuffle(LETTER_RAIN[gradeBand], rng).slice(0, 18);
    return source.map((letter, index) => ({
      id: `rain-${index}`,
      target: letter,
      display: letter,
      sub: letter.length === 1 ? '看准字母，轻轻敲一下' : '两个字母，保持节奏',
    }));
  }

  if (mode === 'word-rocket') {
    return shuffle(WORDS[gradeBand], rng)
      .slice(0, 12)
      .map((entry, index) => ({
        id: `word-${index}`,
        target: entry.word,
        display: entry.word,
        meaning: entry.meaning,
        sub: entry.meaning,
      }));
  }

  if (mode === 'pinyin-poet') {
    return shuffle(PINYIN[gradeBand], rng)
      .slice(0, 9)
      .map((entry, index) => ({
        id: `pinyin-${index}`,
        target: `${entry.pinyin} `,
        display: entry.hanzi,
        sub: entry.pinyin,
        meaning: '打完拼音后，用大拇指按空格确认',
      }));
  }

  if (mode === 'blind-castle') {
    return withIds('blind', shuffle(BLIND_TEXTS[gradeBand], rng).slice(0, 10), '眼睛看屏幕，不看键盘');
  }

  return buildSmartDrill(weakKeys, Math.floor(rng() * 1_000_000) + 1, 12);
}

export function gradeLabel(band: GradeBand): string {
  if (band === 'lower') return '1–2 年级';
  if (band === 'middle') return '3–4 年级';
  return '5–6 年级';
}

export function allWordEntries(): WordEntry[] {
  return [...WORDS.lower, ...WORDS.middle, ...WORDS.upper];
}
