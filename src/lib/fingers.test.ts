import { describe, expect, it } from 'vitest';
import { FINGER_INFO, HOME_KEYS, fingerOfBaseKey, getFingerForKey, getKeyHint, isShiftedChar } from './fingers';

describe('finger mapping', () => {
  it('maps the eight home-row keys to the correct fingers', () => {
    expect(HOME_KEYS).toEqual(['a', 's', 'd', 'f', 'j', 'k', 'l', ';']);
    expect(getFingerForKey('a').id).toBe('l-pinky');
    expect(getFingerForKey('s').id).toBe('l-ring');
    expect(getFingerForKey('d').id).toBe('l-middle');
    expect(getFingerForKey('f').id).toBe('l-index');
    expect(getFingerForKey('j').id).toBe('r-index');
    expect(getFingerForKey('k').id).toBe('r-middle');
    expect(getFingerForKey('l').id).toBe('r-ring');
    expect(getFingerForKey(';').id).toBe('r-pinky');
  });

  it('maps reach keys and rows correctly', () => {
    expect(getFingerForKey('g').id).toBe('l-index');
    expect(getFingerForKey('h').id).toBe('r-index');
    expect(getFingerForKey('q').id).toBe('l-pinky');
    expect(getFingerForKey('p').id).toBe('r-pinky');
    expect(getFingerForKey('v').id).toBe('l-index');
    expect(getFingerForKey('n').id).toBe('r-index');
    expect(getFingerForKey('1').id).toBe('l-pinky');
    expect(getFingerForKey('6').id).toBe('r-index');
    expect(getFingerForKey('0').id).toBe('r-pinky');
    expect(getFingerForKey(' ').id).toBe('thumb');
  });

  it('asks the opposite pinky to hold Shift for shifted symbols', () => {
    const exclamation = getKeyHint('!');
    expect(exclamation.baseKey).toBe('1');
    expect(exclamation.shifted).toBe(true);
    expect(exclamation.finger.id).toBe('l-pinky');
    expect(exclamation.shiftFinger?.id).toBe('r-pinky');

    const questionMark = getKeyHint('?');
    expect(questionMark.baseKey).toBe('/');
    expect(questionMark.finger.id).toBe('r-pinky');
    expect(questionMark.shiftFinger?.id).toBe('l-pinky');
    expect(questionMark.instruction).toContain('左手小指');
  });

  it('describes the home row and space instructions in child-friendly language', () => {
    expect(getKeyHint('f').instruction).toContain('左手食指');
    expect(getKeyHint('f').instruction).toContain('基准键');
    expect(getKeyHint(' ').shortInstruction).toContain('大拇指');
    expect(getKeyHint('r').instruction).toContain('回到基准键');
    expect(isShiftedChar('!')).toBe(true);
    expect(isShiftedChar('A')).toBe(true);
    expect(isShiftedChar('a')).toBe(false);
    expect(fingerOfBaseKey('j').label).toBe(FINGER_INFO['r-index'].label);
  });
});
