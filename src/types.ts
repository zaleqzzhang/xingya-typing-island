export type GradeBand = 'lower' | 'middle' | 'upper';

export type PracticeModeId =
  | 'home-warmup'
  | 'letter-rain'
  | 'word-rocket'
  | 'pinyin-poet'
  | 'blind-castle'
  | 'smart-drill';

export interface LessonSlide {
  kicker: string;
  title: string;
  body: string;
  bullets?: string[];
  tip?: string;
  focusKeys?: string[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Lesson {
  id: string;
  order: number;
  unitId: string;
  unitTitle: string;
  unitIndex: number;
  title: string;
  subtitle: string;
  description: string;
  durationMin: number;
  xp: number;
  cover: string;
  audio: string;
  mascotLine: string;
  objectives: string[];
  slides: LessonSlide[];
  quiz: QuizQuestion[];
  focusKeys: string[];
  practiceMode: PracticeModeId;
  practiceLabel: string;
}

export interface Unit {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  description: string;
  color: string;
  cover: string;
  lessonIds: string[];
}

export interface KeyStat {
  attempts: number;
  errors: number;
}

export interface PracticeSession {
  id: string;
  mode: PracticeModeId;
  modeLabel: string;
  date: string;
  durationSec: number;
  wpm: number;
  cpm: number;
  accuracy: number;
  correct: number;
  errors: number;
  completedPrompts: number;
  totalPrompts: number;
  xp: number;
  stars: number;
  weakKeys: string[];
}

export interface DailyActivity {
  seconds: number;
  xp: number;
  sessions: number;
  lessons: number;
}

export interface LlmSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  sttModel: string;
  ttsModel: string;
  ttsVoice: string;
}

export interface UserSettings {
  sound: boolean;
  narration: boolean;
  voiceRate: number;
  continuousVoice: boolean;
  llm: LlmSettings;
}

export interface UserProfile {
  name: string;
  gradeBand: GradeBand;
  createdAt: string;
}

export interface AppProgress {
  version: number;
  onboarded: boolean;
  profile: UserProfile;
  xp: number;
  stars: number;
  streak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  dailyGoalMin: number;
  completedLessons: string[];
  quizScores: Record<string, number>;
  badges: string[];
  sessions: PracticeSession[];
  keyStats: Record<string, KeyStat>;
  dailyActivity: Record<string, DailyActivity>;
  settings: UserSettings;
}

export interface PracticeMode {
  id: PracticeModeId;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  accent: string;
  soft: string;
  glyph: string;
  difficulty: 1 | 2 | 3;
  skills: string[];
  count: number;
  cover?: string;
}

export interface PromptItem {
  id: string;
  target: string;
  display: string;
  sub?: string;
  meaning?: string;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  color: string;
  test: (progress: AppProgress) => boolean;
}

export interface PracticeResult {
  session: PracticeSession;
  newBadges: BadgeDef[];
  levelBefore: number;
  levelAfter: number;
}
