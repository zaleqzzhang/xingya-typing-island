export type FingerId =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky'
  | 'thumb';

export interface FingerInfo {
  id: FingerId;
  label: string;
  shortLabel: string;
  hand: 'left' | 'right' | 'both';
  color: string;
  soft: string;
  keys: string[];
}

export const HOME_KEYS = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'] as const;

export const FINGER_INFO: Record<FingerId, FingerInfo> = {
  'l-pinky': {
    id: 'l-pinky',
    label: '左手小指',
    shortLabel: '左小指',
    hand: 'left',
    color: '#F26B5B',
    soft: '#FFE6E1',
    keys: ['1', 'q', 'a', 'z'],
  },
  'l-ring': {
    id: 'l-ring',
    label: '左手无名指',
    shortLabel: '左无名指',
    hand: 'left',
    color: '#F4A53B',
    soft: '#FFF0D9',
    keys: ['2', 'w', 's', 'x'],
  },
  'l-middle': {
    id: 'l-middle',
    label: '左手中指',
    shortLabel: '左中指',
    hand: 'left',
    color: '#2FB995',
    soft: '#DDF7F0',
    keys: ['3', 'e', 'd', 'c'],
  },
  'l-index': {
    id: 'l-index',
    label: '左手食指',
    shortLabel: '左食指',
    hand: 'left',
    color: '#4A8DF8',
    soft: '#E3EEFF',
    keys: ['4', '5', 'r', 't', 'f', 'g', 'v', 'b'],
  },
  'r-index': {
    id: 'r-index',
    label: '右手食指',
    shortLabel: '右食指',
    hand: 'right',
    color: '#7B6CF6',
    soft: '#ECE9FF',
    keys: ['6', '7', 'y', 'u', 'h', 'j', 'n', 'm'],
  },
  'r-middle': {
    id: 'r-middle',
    label: '右手中指',
    shortLabel: '右中指',
    hand: 'right',
    color: '#A763E8',
    soft: '#F1E5FF',
    keys: ['8', 'i', 'k', ','],
  },
  'r-ring': {
    id: 'r-ring',
    label: '右手无名指',
    shortLabel: '右无名指',
    hand: 'right',
    color: '#E86A9B',
    soft: '#FFE5EF',
    keys: ['9', 'o', 'l', '.'],
  },
  'r-pinky': {
    id: 'r-pinky',
    label: '右手小指',
    shortLabel: '右小指',
    hand: 'right',
    color: '#E85C62',
    soft: '#FFE5E7',
    keys: ['0', '-', '=', 'p', '[', ']', '\\', ';', "'", '/', 'Enter', 'Shift'],
  },
  thumb: {
    id: 'thumb',
    label: '大拇指',
    shortLabel: '大拇指',
    hand: 'both',
    color: '#2FA9D6',
    soft: '#DDF4FD',
    keys: ['Space'],
  },
};

const KEY_FINGER: Record<string, FingerId> = {
  '`': 'l-pinky',
  '1': 'l-pinky',
  '2': 'l-ring',
  '3': 'l-middle',
  '4': 'l-index',
  '5': 'l-index',
  '6': 'r-index',
  '7': 'r-index',
  '8': 'r-middle',
  '9': 'r-ring',
  '0': 'r-pinky',
  '-': 'r-pinky',
  '=': 'r-pinky',
  q: 'l-pinky',
  w: 'l-ring',
  e: 'l-middle',
  r: 'l-index',
  t: 'l-index',
  y: 'r-index',
  u: 'r-index',
  i: 'r-middle',
  o: 'r-ring',
  p: 'r-pinky',
  '[': 'r-pinky',
  ']': 'r-pinky',
  '\\': 'r-pinky',
  a: 'l-pinky',
  s: 'l-ring',
  d: 'l-middle',
  f: 'l-index',
  g: 'l-index',
  h: 'r-index',
  j: 'r-index',
  k: 'r-middle',
  l: 'r-ring',
  ';': 'r-pinky',
  "'": 'r-pinky',
  z: 'l-pinky',
  x: 'l-ring',
  c: 'l-middle',
  v: 'l-index',
  b: 'l-index',
  n: 'r-index',
  m: 'r-index',
  ',': 'r-middle',
  '.': 'r-ring',
  '/': 'r-pinky',
  ' ': 'thumb',
};

export const SHIFTED_MAP: Record<string, string> = {
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
  '~': '`',
};

export interface KeyHint {
  char: string;
  baseKey: string;
  displayKey: string;
  finger: FingerInfo;
  shifted: boolean;
  shiftFinger?: FingerInfo;
  handLabel: string;
  instruction: string;
  shortInstruction: string;
}

export function getFingerForKey(key: string): FingerInfo {
  const lower = key.length === 1 ? key.toLowerCase() : key;
  const base = SHIFTED_MAP[lower] ?? lower;
  const fingerId = KEY_FINGER[base] ?? 'r-index';
  return FINGER_INFO[fingerId];
}

export function isShiftedChar(char: string): boolean {
  return Boolean(SHIFTED_MAP[char]) || (char.length === 1 && char !== char.toLowerCase() && char === char.toUpperCase());
}

export function getKeyHint(char: string): KeyHint {
  const shifted = isShiftedChar(char);
  const lower = char.toLowerCase();
  const baseKey = SHIFTED_MAP[char] ?? lower;
  const finger = getFingerForKey(baseKey);
  const displayKey = char === ' ' ? '空格' : char;
  const handLabel =
    finger.hand === 'left' ? '左手' : finger.hand === 'right' ? '右手' : '双手';
  let shiftFinger: FingerInfo | undefined;
  let instruction = '';
  let shortInstruction = '';

  if (char === ' ') {
    instruction = '用大拇指轻轻敲一下空格键，敲完马上回到基准键。';
    shortInstruction = '大拇指轻敲空格键';
  } else if (shifted) {
    shiftFinger = finger.hand === 'left' ? FINGER_INFO['r-pinky'] : FINGER_INFO['l-pinky'];
    instruction = `用${shiftFinger.label}按住 Shift，再用${finger.label}敲 ${displayKey}。`;
    shortInstruction = `${shiftFinger.shortLabel}按住 Shift，${finger.shortLabel}敲 ${displayKey}`;
  } else {
    const home = HOME_KEYS.includes(baseKey as (typeof HOME_KEYS)[number]);
    instruction = `用${finger.label}轻敲 ${displayKey}${home ? '，它就是基准键之一。' : '，敲完记得让手指回到基准键。'}`;
    shortInstruction = `${finger.label}轻敲 ${displayKey}`;
  }

  return {
    char,
    baseKey,
    displayKey,
    finger,
    shifted,
    shiftFinger,
    handLabel,
    instruction,
    shortInstruction,
  };
}

export function fingerOfBaseKey(key: string): FingerInfo {
  return FINGER_INFO[KEY_FINGER[key.toLowerCase()] ?? 'r-index'];
}
