import { describe, expect, it } from 'vitest';
import { buildPromptQueue, PRACTICE_MODES } from './practice';
import { LESSONS, UNITS } from './lessons';

describe('practice prompt queues', () => {
  it('offers six distinct game modes', () => {
    expect(PRACTICE_MODES).toHaveLength(6);
    expect(new Set(PRACTICE_MODES.map((mode) => mode.id)).size).toBe(6);
  });

  it('builds the expected number of prompts for each mode', () => {
    for (const mode of PRACTICE_MODES) {
      const queue = buildPromptQueue(mode.id, 'middle', ['f', 'j'], 123);
      expect(queue.length, mode.id).toBe(mode.count);
      expect(queue.every((item) => item.target.length > 0)).toBe(true);
      expect(new Set(queue.map((item) => item.id)).size).toBe(queue.length);
    }
  });

  it('uses grade-appropriate lowercase word lists and spaces in pinyin prompts', () => {
    const lowerWords = buildPromptQueue('word-rocket', 'lower', [], 4);
    const upperWords = buildPromptQueue('word-rocket', 'upper', [], 4);
    expect(lowerWords.every((item) => /^[a-z]+$/.test(item.target))).toBe(true);
    expect(upperWords.every((item) => /^[a-z]+$/.test(item.target))).toBe(true);
    expect(upperWords.reduce((sum, item) => sum + item.target.length, 0)).toBeGreaterThan(
      lowerWords.reduce((sum, item) => sum + item.target.length, 0),
    );

    const pinyin = buildPromptQueue('pinyin-poet', 'lower', [], 4);
    expect(pinyin.every((item) => item.target.endsWith(' '))).toBe(true);
    expect(pinyin.every((item) => /[\u4e00-\u9fff]/.test(item.display))).toBe(true);
    expect(pinyin.every((item) => /^[a-z ]+$/.test(item.target))).toBe(true);
  });

  it('keeps blind-castle texts typeable with a normal keyboard', () => {
    for (const band of ['lower', 'middle', 'upper'] as const) {
      const queue = buildPromptQueue('blind-castle', band, [], 11);
      expect(queue).toHaveLength(10);
      expect(queue.every((item) => /^[a-z ]+$/.test(item.target))).toBe(true);
    }
  });
});

describe('curriculum integrity', () => {
  it('has ten ordered lessons grouped into five complete units', () => {
    expect(LESSONS).toHaveLength(10);
    expect(UNITS).toHaveLength(5);
    expect(LESSONS.map((lesson) => lesson.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const unit of UNITS) {
      expect(unit.lessonIds.length).toBeGreaterThan(0);
      expect(unit.lessonIds.every((id) => LESSONS.some((lesson) => lesson.id === id))).toBe(true);
    }
  });

  it('gives every lesson four teaching slides and three answered quiz questions', () => {
    for (const lesson of LESSONS) {
      expect(lesson.slides.length, lesson.id).toBe(4);
      expect(lesson.quiz.length, lesson.id).toBe(3);
      for (const question of lesson.quiz) {
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(question.options.length);
        expect(question.explain.length).toBeGreaterThan(8);
      }
    }
  });

  it('gives every lesson and practice mode its own illustration cover', () => {
    const lessonCovers = LESSONS.map((lesson) => lesson.cover);
    expect(new Set(lessonCovers).size, 'lesson covers should be unique').toBe(LESSONS.length);
    for (const lesson of LESSONS) {
      expect(lesson.cover, lesson.id).toMatch(/^lesson-[a-z-]+\.webp$/);
    }
    expect(PRACTICE_MODES.every((mode) => Boolean(mode.cover))).toBe(true);
    expect(PRACTICE_MODES.every((mode) => /\.webp$/.test(mode.cover ?? ''))).toBe(true);
  });

  it('gives every lesson a 易错提醒 slide for the secondary pitfalls panel', () => {
    for (const lesson of LESSONS) {
      const pitfalls = lesson.slides.filter((slide) => slide.kicker === '易错提醒');
      expect(pitfalls, lesson.id).toHaveLength(1);
      expect(pitfalls[0].bullets?.length ?? 0, lesson.id).toBeGreaterThan(0);
      expect(pitfalls[0].tip?.length ?? 0, lesson.id).toBeGreaterThan(5);
    }
  });

  it('covers the essential finger assignments accurately', () => {
    const home = LESSONS.find((lesson) => lesson.id === 'home-base')!;
    const homeText = JSON.stringify(home);
    for (const fact of ['左手小指 → A', '左手无名指 → S', '左手中指 → D', '左手食指 → F', '右手食指 → J', '右手中指 → K', '右手无名指 → L', '右手小指 → ;']) {
      expect(homeText).toContain(fact);
    }
    const top = JSON.stringify(LESSONS.find((lesson) => lesson.id === 'top-row'));
    expect(top).toContain('R、T → 左手食指');
    expect(top).toContain('Y、U → 右手食指');
    const bottom = JSON.stringify(LESSONS.find((lesson) => lesson.id === 'bottom-row'));
    expect(bottom).toContain('V、B → 左手食指');
    expect(bottom).toContain('N、M → 右手食指');
    const numbers = JSON.stringify(LESSONS.find((lesson) => lesson.id === 'numbers-symbols'));
    expect(numbers).toContain('4、5 → 左食指');
    expect(numbers).toContain('6、7 → 右食指');
    expect(numbers).toContain('Shift 和字母/数字，分给两只手');
  });
});
