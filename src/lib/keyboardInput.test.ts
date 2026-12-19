import { describe, expect, it } from 'vitest';
import { keyFromKeyboardEventLike, normalizeTypingKey } from './keyboardInput';

describe('normalizeTypingKey', () => {
  it('keeps ASCII punctuation and folds letters to lowercase', () => {
    expect(normalizeTypingKey(';')).toBe(';');
    expect(normalizeTypingKey('A')).toBe('a');
    expect(normalizeTypingKey('a')).toBe('a');
    expect(normalizeTypingKey(' ')).toBe(' ');
  });

  it('folds Chinese full-width punctuation and the ideographic space to practice keys', () => {
    expect(normalizeTypingKey('；')).toBe(';');
    expect(normalizeTypingKey('，')).toBe(',');
    expect(normalizeTypingKey('。')).toBe('.');
    expect(normalizeTypingKey('？')).toBe('?');
    expect(normalizeTypingKey('　')).toBe(' ');
  });

  it('leaves multi-character key names for the event resolver', () => {
    expect(normalizeTypingKey('Shift')).toBe('Shift');
    expect(normalizeTypingKey('')).toBe('');
  });
});

describe('keyFromKeyboardEventLike', () => {
  it('accepts a normal semicolon keydown', () => {
    expect(keyFromKeyboardEventLike({ key: ';', code: 'Semicolon' })).toBe(';');
  });

  it('accepts full-width semicolons produced by Chinese punctuation mode', () => {
    expect(keyFromKeyboardEventLike({ key: '；', code: 'Semicolon' })).toBe(';');
  });

  it('falls back to the physical key when a Chinese IME reports Process', () => {
    expect(
      keyFromKeyboardEventLike({ key: 'Process', code: 'Semicolon', isComposing: true }),
    ).toBe(';');
    expect(
      keyFromKeyboardEventLike({ key: 'Process', code: 'KeyJ', isComposing: true }),
    ).toBe('j');
    expect(keyFromKeyboardEventLike({ key: 'Unidentified', code: 'Semicolon' })).toBe(';');
  });

  it('falls back to legacy keyCode when code is unavailable', () => {
    expect(keyFromKeyboardEventLike({ key: 'Process', keyCode: 186 })).toBe(';');
    expect(keyFromKeyboardEventLike({ key: 'Unidentified', keyCode: 74 })).toBe('j');
    expect(keyFromKeyboardEventLike({ key: 'Process', keyCode: 229 })).toBeNull();
  });

  it('normalizes Caps Lock and spaces', () => {
    expect(keyFromKeyboardEventLike({ key: 'A', code: 'KeyA' })).toBe('a');
    expect(keyFromKeyboardEventLike({ key: ' ', code: 'Space' })).toBe(' ');
    expect(keyFromKeyboardEventLike({ key: '　', code: 'Space' })).toBe(' ');
  });

  it('ignores shortcuts and non-character keys', () => {
    expect(keyFromKeyboardEventLike({ key: 'a', code: 'KeyA', ctrlKey: true })).toBeNull();
    expect(keyFromKeyboardEventLike({ key: ';', code: 'Semicolon', metaKey: true })).toBeNull();
    expect(keyFromKeyboardEventLike({ key: 'Shift', code: 'ShiftLeft' })).toBeNull();
    expect(keyFromKeyboardEventLike({ key: 'Process', code: 'Unknown' })).toBeNull();
  });
});
