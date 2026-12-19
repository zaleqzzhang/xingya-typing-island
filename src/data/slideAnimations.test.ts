import { describe, expect, it } from 'vitest';
import { LESSONS } from './lessons';
import {
  FALLBACK_SLIDE_ANIMATION,
  MAGIC_ANIMATION_KINDS,
  SLIDE_ANIMATIONS,
  getSlideAnimation,
} from './slideAnimations';

describe('slide animations', () => {
  it('maps every lesson slide to a knowledge animation', () => {
    for (const lesson of LESSONS) {
      const set = SLIDE_ANIMATIONS[lesson.id];
      expect(set, `missing animation set for ${lesson.id}`).toBeDefined();
      expect(set.length, `slide count mismatch for ${lesson.id}`).toBe(lesson.slides.length);
      set.forEach((spec, index) => {
        expect(MAGIC_ANIMATION_KINDS).toContain(spec.kind);
        expect(spec.title.trim().length, `${lesson.id}#${index} title`).toBeGreaterThan(0);
        expect(spec.caption.trim().length, `${lesson.id}#${index} caption`).toBeGreaterThan(8);
      });
    }
  });

  it('uses matching animation kinds for key lessons', () => {
    expect(getSlideAnimation('posture', 0).kind).toBe('posture');
    expect(getSlideAnimation('posture', 2).kind).toBe('hand-arch');
    expect(getSlideAnimation('home-flow', 1).kind).toBe('home-flow');
    expect(getSlideAnimation('numbers-symbols', 2).kind).toBe('shift-pair');
    expect(getSlideAnimation('pinyin-poet', 0).kind).toBe('pinyin-compose');
    expect(getSlideAnimation('blind-typing', 2).kind).toBe('pace-ladder');
  });

  it('marks top and bottom reach animations with the right direction', () => {
    for (const lessonId of ['top-row', 'bottom-row']) {
      const specs = SLIDE_ANIMATIONS[lessonId];
      expect(specs.every((spec) => spec.kind === 'reach-row')).toBe(true);
      expect(new Set(specs.map((spec) => spec.direction))).toEqual(
        new Set([lessonId === 'top-row' ? 'up' : 'down']),
      );
    }
  });

  it('falls back gracefully for unknown lessons or out-of-range slides', () => {
    expect(getSlideAnimation('unknown-lesson', 0)).toBe(FALLBACK_SLIDE_ANIMATION);
    expect(getSlideAnimation('posture', -3)).toEqual(SLIDE_ANIMATIONS.posture[0]);
    expect(getSlideAnimation('posture', 99)).toEqual(SLIDE_ANIMATIONS.posture[3]);
  });
});
