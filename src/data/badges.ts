import type { BadgeDef } from '../types';

export const BADGES: BadgeDef[] = [
  {
    id: 'first-step',
    title: '启航小水手',
    description: '完成第一节打字知识课',
    emoji: '⛵',
    color: '#4A8DF8',
    test: (progress) => progress.completedLessons.length >= 1,
  },
  {
    id: 'home-hero',
    title: '基准键小达人',
    description: '学完基准键大本营的两节课',
    emoji: '🏡',
    color: '#2FB995',
    test: (progress) =>
      progress.completedLessons.includes('home-base') && progress.completedLessons.includes('home-flow'),
  },
  {
    id: 'first-flight',
    title: '第一次起飞',
    description: '完成第一次打字闯关',
    emoji: '🚀',
    color: '#F26B5B',
    test: (progress) => progress.sessions.length >= 1,
  },
  {
    id: 'sharp-eye',
    title: '火眼金睛',
    description: '单次练习准确率达到 95%',
    emoji: '🎯',
    color: '#F4A53B',
    test: (progress) => progress.sessions.some((session) => session.accuracy >= 95 && session.completedPrompts >= 5),
  },
  {
    id: 'three-star',
    title: '三星收藏家',
    description: '累计获得 9 颗练习星星',
    emoji: '🌟',
    color: '#FFB323',
    test: (progress) => progress.stars >= 9,
  },
  {
    id: 'warm-up-five',
    title: '热身小能手',
    description: '完成 5 次打字练习',
    emoji: '🔥',
    color: '#E85C62',
    test: (progress) => progress.sessions.length >= 5,
  },
  {
    id: 'keyboard-explorer',
    title: '键盘探险家',
    description: '完成 5 节打字知识课',
    emoji: '🧭',
    color: '#7B6CF6',
    test: (progress) => progress.completedLessons.length >= 5,
  },
  {
    id: 'speed-15',
    title: '小火箭驾驶员',
    description: '单次练习速度达到 15 WPM',
    emoji: '🛸',
    color: '#2FA9D6',
    test: (progress) => progress.sessions.some((session) => session.wpm >= 15 && session.accuracy >= 85),
  },
  {
    id: 'streak-three',
    title: '坚持小星星',
    description: '连续学习 3 天',
    emoji: '📅',
    color: '#F26B5B',
    test: (progress) => progress.bestStreak >= 3,
  },
  {
    id: 'island-graduate',
    title: '打字岛毕业生',
    description: '完成全部 10 节知识课',
    emoji: '🎓',
    color: '#2FB995',
    test: (progress) => progress.completedLessons.length >= 10,
  },
];

export function evaluateBadges(progress: Parameters<BadgeDef['test']>[0]): BadgeDef[] {
  return BADGES.filter((badge) => !progress.badges.includes(badge.id) && badge.test(progress));
}
