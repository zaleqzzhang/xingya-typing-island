const FULLWIDTH_TO_ASCII: Record<string, string> = {
  '；': ';',
  '，': ',',
  '。': '.',
  '、': ',',
  '／': '/',
  '：': ':',
  '？': '?',
  '！': '!',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '（': '(',
  '）': ')',
  '【': '[',
  '】': ']',
  '－': '-',
  '＝': '=',
  '　': ' ',
};

const CODE_TO_KEY: Record<string, string> = {
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  Space: ' ',
  Digit0: '0',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  KeyA: 'a',
  KeyB: 'b',
  KeyC: 'c',
  KeyD: 'd',
  KeyE: 'e',
  KeyF: 'f',
  KeyG: 'g',
  KeyH: 'h',
  KeyI: 'i',
  KeyJ: 'j',
  KeyK: 'k',
  KeyL: 'l',
  KeyM: 'm',
  KeyN: 'n',
  KeyO: 'o',
  KeyP: 'p',
  KeyQ: 'q',
  KeyR: 'r',
  KeyS: 's',
  KeyT: 't',
  KeyU: 'u',
  KeyV: 'v',
  KeyW: 'w',
  KeyX: 'x',
  KeyY: 'y',
  KeyZ: 'z',
};

const LEGACY_KEY_CODE_TO_KEY: Record<number, string> = {
  186: ';',
  59: ';',
  222: "'",
  188: ',',
  190: '.',
  191: '/',
  220: '\\',
  219: '[',
  221: ']',
  192: '`',
  189: '-',
  187: '=',
  32: ' ',
};

function fromLegacyKeyCode(code?: number): string | null {
  if (!code) return null;
  if (LEGACY_KEY_CODE_TO_KEY[code]) return LEGACY_KEY_CODE_TO_KEY[code];
  if (code >= 48 && code <= 57) return String.fromCharCode(code);
  if (code >= 65 && code <= 90) return String.fromCharCode(code).toLowerCase();
  return null;
}

/**
 * Normalize the character produced by a keyboard event.
 *
 * Chinese IMEs often turn ";" into the full-width "；", and Caps Lock turns
 * letters into uppercase. Typing practice compares against lowercase ASCII,
 * so both are folded back to the physical key's practice character.
 */
export function normalizeTypingKey(raw: string): string {
  if (!raw) return '';
  const mapped = FULLWIDTH_TO_ASCII[raw] ?? raw;
  if (mapped.length !== 1) return mapped;
  return mapped.toLowerCase();
}

interface KeyboardEventLike {
  key: string;
  code?: string;
  keyCode?: number;
  which?: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  isComposing?: boolean;
}

/**
 * Resolve the practice character from a keydown event.
 *
 * When a Chinese IME is active, browsers may report key="Process" (or
 * key="Unidentified") even though the physical key is known through
 * event.code. Falling back to code keeps ";" (and every other key) usable
 * without asking the child to switch input methods before practicing.
 */
export function keyFromKeyboardEventLike(event: KeyboardEventLike): string | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const fromKey = normalizeTypingKey(event.key);
  if (fromKey.length === 1) return fromKey;
  if (event.code && CODE_TO_KEY[event.code]) return CODE_TO_KEY[event.code];
  return fromLegacyKeyCode(event.keyCode ?? event.which);
}
