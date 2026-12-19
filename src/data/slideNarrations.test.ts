import { describe, expect, it } from 'vitest';
import { LESSONS } from './lessons';
import { NARRATION_DURATIONS, NARRATION_TRANSCRIPTS } from './narration';
import {
  LESSON_NARRATION_TIMINGS,
  LESSON_SLIDE_NARRATION_FILES,
  SLIDE_NARRATION_TEXTS,
  SLIDE_NARRATION_TIMINGS,
  getLessonNarrationTranscript,
  getSlideNarration,
  slideIndexAtNarrationTime,
} from './slideNarrations';

describe('slide narrations', () => {
  it('gives every knowledge card its own narration clip and script', () => {
    for (const lesson of LESSONS) {
      const files = LESSON_SLIDE_NARRATION_FILES[lesson.id];
      expect(files, lesson.id).toBeDefined();
      expect(files).toHaveLength(lesson.slides.length);
      lesson.slides.forEach((_, index) => {
        const narration = getSlideNarration(lesson.id, index);
        expect(narration.file, `${lesson.id}#${index + 1}`).toMatch(/^slide-.+-[1-4]\.m4a$/);
        expect(narration.text.length, narration.file).toBeGreaterThan(25);
        expect(narration.duration, narration.file).toBeGreaterThan(6);
      });
    }
  });

  it('composes each full-lesson narration from its four slide clips', () => {
    for (const lesson of LESSONS) {
      const timing = LESSON_NARRATION_TIMINGS[lesson.audio];
      expect(timing, lesson.audio).toBeDefined();
      const slideFiles = LESSON_SLIDE_NARRATION_FILES[lesson.id];
      expect(timing.slides).toEqual(slideFiles);
      expect(timing.starts).toHaveLength(4);
      for (let cursor = 1; cursor < timing.starts.length; cursor += 1) {
        expect(timing.starts[cursor]).toBeGreaterThan(timing.starts[cursor - 1]);
      }
      const expectedTranscript = slideFiles.map((file) => SLIDE_NARRATION_TEXTS[file]).join(' ');
      expect(NARRATION_TRANSCRIPTS[lesson.audio]).toBe(expectedTranscript);
      expect(getLessonNarrationTranscript(lesson.audio)).toBe(expectedTranscript);
      expect(NARRATION_DURATIONS[lesson.audio]).toBe(Math.round(timing.duration));
      expect(timing.starts[3]).toBeLessThan(timing.duration);
    }
  });

  it('maps the full narration time to the matching knowledge card', () => {
    const lesson = LESSONS[0];
    const timing = LESSON_NARRATION_TIMINGS[lesson.audio];
    expect(slideIndexAtNarrationTime(lesson.audio, 0)).toBe(0);
    expect(slideIndexAtNarrationTime(lesson.audio, timing.starts[1] - 0.5)).toBe(0);
    expect(slideIndexAtNarrationTime(lesson.audio, timing.starts[1] + 0.2)).toBe(1);
    expect(slideIndexAtNarrationTime(lesson.audio, timing.starts[2] + 0.2)).toBe(2);
    expect(slideIndexAtNarrationTime(lesson.audio, timing.starts[3] + 0.2)).toBe(3);
    expect(slideIndexAtNarrationTime(lesson.audio, timing.duration + 5)).toBe(3);
    expect(slideIndexAtNarrationTime('unknown.m4a', 2)).toBe(0);
  });

  it('keeps every slide clip mapped to a text and a positive duration', () => {
    for (const files of Object.values(LESSON_SLIDE_NARRATION_FILES)) {
      for (const file of files) {
        expect(SLIDE_NARRATION_TEXTS[file], file).toBeTruthy();
        expect(SLIDE_NARRATION_TIMINGS[file], file).toBeGreaterThan(6);
      }
    }
  });
});
