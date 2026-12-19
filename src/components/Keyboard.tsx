import type { CSSProperties } from 'react';
import { FINGER_INFO, fingerOfBaseKey, getKeyHint, HOME_KEYS, type FingerId } from '../lib/fingers';

interface KeyDef {
  id: string;
  label: string;
  value: string;
  width?: number;
  finger?: FingerId;
  home?: boolean;
  muted?: boolean;
  small?: boolean;
}

const ROWS: KeyDef[][] = [
  [
    { id: '`', label: '`', value: '`', finger: 'l-pinky' },
    { id: '1', label: '1', value: '1', finger: 'l-pinky' },
    { id: '2', label: '2', value: '2', finger: 'l-ring' },
    { id: '3', label: '3', value: '3', finger: 'l-middle' },
    { id: '4', label: '4', value: '4', finger: 'l-index' },
    { id: '5', label: '5', value: '5', finger: 'l-index' },
    { id: '6', label: '6', value: '6', finger: 'r-index' },
    { id: '7', label: '7', value: '7', finger: 'r-index' },
    { id: '8', label: '8', value: '8', finger: 'r-middle' },
    { id: '9', label: '9', value: '9', finger: 'r-ring' },
    { id: '0', label: '0', value: '0', finger: 'r-pinky' },
    { id: '-', label: '-', value: '-', finger: 'r-pinky' },
    { id: '=', label: '=', value: '=', finger: 'r-pinky' },
    { id: 'backspace', label: '⌫', value: 'Backspace', width: 2, finger: 'r-pinky', muted: true },
  ],
  [
    { id: 'tab', label: 'Tab', value: 'Tab', width: 1.5, finger: 'l-pinky', muted: true, small: true },
    { id: 'q', label: 'Q', value: 'q', finger: 'l-pinky' },
    { id: 'w', label: 'W', value: 'w', finger: 'l-ring' },
    { id: 'e', label: 'E', value: 'e', finger: 'l-middle' },
    { id: 'r', label: 'R', value: 'r', finger: 'l-index' },
    { id: 't', label: 'T', value: 't', finger: 'l-index' },
    { id: 'y', label: 'Y', value: 'y', finger: 'r-index' },
    { id: 'u', label: 'U', value: 'u', finger: 'r-index' },
    { id: 'i', label: 'I', value: 'i', finger: 'r-middle' },
    { id: 'o', label: 'O', value: 'o', finger: 'r-ring' },
    { id: 'p', label: 'P', value: 'p', finger: 'r-pinky' },
    { id: '[', label: '[', value: '[', finger: 'r-pinky' },
    { id: ']', label: ']', value: ']', finger: 'r-pinky' },
    { id: '\\', label: '\\', value: '\\', width: 1.5, finger: 'r-pinky' },
  ],
  [
    { id: 'caps', label: 'Caps', value: 'CapsLock', width: 1.75, finger: 'l-pinky', muted: true, small: true },
    { id: 'a', label: 'A', value: 'a', finger: 'l-pinky', home: true },
    { id: 's', label: 'S', value: 's', finger: 'l-ring', home: true },
    { id: 'd', label: 'D', value: 'd', finger: 'l-middle', home: true },
    { id: 'f', label: 'F', value: 'f', finger: 'l-index', home: true },
    { id: 'g', label: 'G', value: 'g', finger: 'l-index' },
    { id: 'h', label: 'H', value: 'h', finger: 'r-index' },
    { id: 'j', label: 'J', value: 'j', finger: 'r-index', home: true },
    { id: 'k', label: 'K', value: 'k', finger: 'r-middle', home: true },
    { id: 'l', label: 'L', value: 'l', finger: 'r-ring', home: true },
    { id: ';', label: ';', value: ';', finger: 'r-pinky', home: true },
    { id: "'", label: "'", value: "'", finger: 'r-pinky' },
    { id: 'enter', label: 'Enter ↵', value: 'Enter', width: 2.25, finger: 'r-pinky', muted: true, small: true },
  ],
  [
    { id: 'shift-left', label: 'Shift', value: 'Shift', width: 2.25, finger: 'l-pinky', muted: true, small: true },
    { id: 'z', label: 'Z', value: 'z', finger: 'l-pinky' },
    { id: 'x', label: 'X', value: 'x', finger: 'l-ring' },
    { id: 'c', label: 'C', value: 'c', finger: 'l-middle' },
    { id: 'v', label: 'V', value: 'v', finger: 'l-index' },
    { id: 'b', label: 'B', value: 'b', finger: 'l-index' },
    { id: 'n', label: 'N', value: 'n', finger: 'r-index' },
    { id: 'm', label: 'M', value: 'm', finger: 'r-index' },
    { id: ',', label: ',', value: ',', finger: 'r-middle' },
    { id: '.', label: '.', value: '.', finger: 'r-ring' },
    { id: '/', label: '/', value: '/', finger: 'r-pinky' },
    { id: 'shift-right', label: 'Shift', value: 'Shift', width: 2.75, finger: 'r-pinky', muted: true, small: true },
  ],
  [
    { id: 'ctrl-left', label: 'Ctrl', value: 'Control', width: 1.5, finger: 'l-pinky', muted: true, small: true },
    { id: 'alt-left', label: 'Alt', value: 'Alt', width: 1.5, finger: 'thumb', muted: true, small: true },
    { id: 'space', label: '空格', value: ' ', width: 9, finger: 'thumb', home: true },
    { id: 'alt-right', label: 'Alt', value: 'Alt', width: 1.5, finger: 'thumb', muted: true, small: true },
    { id: 'ctrl-right', label: 'Ctrl', value: 'Control', width: 1.5, finger: 'r-pinky', muted: true, small: true },
  ],
];

export const FINGER_LEGEND: Array<{ finger: FingerId; keys: string; name: string }> = [
  { finger: 'l-pinky', keys: 'A Q Z', name: '左小指' },
  { finger: 'l-ring', keys: 'S W X', name: '左无名指' },
  { finger: 'l-middle', keys: 'D E C', name: '左中指' },
  { finger: 'l-index', keys: 'F G R T V B', name: '左食指' },
  { finger: 'r-index', keys: 'J H Y U N M', name: '右食指' },
  { finger: 'r-middle', keys: 'K I ,', name: '右中指' },
  { finger: 'r-ring', keys: 'L O .', name: '右无名指' },
  { finger: 'r-pinky', keys: '; P /', name: '右小指' },
];

interface KeyboardProps {
  highlightKey?: string;
  pressedKey?: string | null;
  blind?: boolean;
  revealHint?: boolean;
  compact?: boolean;
  showLegend?: boolean;
  onKeyClick?: (key: string) => void;
  className?: string;
}

export function Keyboard({
  highlightKey,
  pressedKey = null,
  blind = false,
  revealHint = false,
  compact = false,
  showLegend = false,
  onKeyClick,
  className = '',
}: KeyboardProps) {
  const hint = highlightKey ? getKeyHint(highlightKey) : null;
  const hintVisible = Boolean(hint) && (!blind || revealHint);
  const targetBase = hint ? hint.baseKey.toLowerCase() : '';
  const activeFinger = hint?.finger.id ?? null;
  const shiftSide =
    hint?.shifted && hint.shiftFinger ? (hint.shiftFinger.id === 'l-pinky' ? 'shift-left' : 'shift-right') : null;
  const pressed = pressedKey?.toLowerCase() ?? null;

  return (
    <div className={`keyboard-wrap ${compact ? 'is-compact' : ''} ${blind && !revealHint ? 'is-blind' : ''} ${className}`}>
      <div className="keyboard" role="group" aria-label="指法提示键盘">
        {ROWS.map((row, rowIndex) => (
          <div className="keyboard-row" key={rowIndex}>
            {row.map((key) => {
              const finger = key.finger ? FINGER_INFO[key.finger] : FINGER_INFO['r-index'];
              const isTarget =
                hintVisible && (key.value.toLowerCase() === targetBase || (targetBase === ' ' && key.id === 'space'));
              const isShiftTarget = Boolean(hintVisible && shiftSide === key.id);
              const isPressed =
                Boolean(pressed) &&
                ((key.value.length === 1 && key.value.toLowerCase() === pressed) ||
                  (pressed === ' ' && key.id === 'space'));
              const isHome = HOME_KEYS.includes(key.value.toLowerCase() as (typeof HOME_KEYS)[number]);
              const style = {
                '--key-color': finger.color,
                '--key-soft': finger.soft,
                gridColumn: `span ${Math.round((key.width ?? 1) * 4)}`,
              } as CSSProperties;
              const classes = [
                'key',
                key.muted ? 'key-muted' : '',
                key.small ? 'key-small' : '',
                isHome ? 'key-home' : '',
                isTarget ? 'key-target' : '',
                isShiftTarget ? 'key-shift-target' : '',
                isPressed ? 'key-pressed' : '',
                key.value === ' ' ? 'key-space' : '',
              ]
                .filter(Boolean)
                .join(' ');

              const content = (
                <>
                  <span className="key-label">{key.label}</span>
                  {isHome && <span className="key-bump" aria-hidden="true" />}
                  {isTarget && hint && (
                    <span className="key-finger-dot" aria-hidden="true">
                      {finger.shortLabel}
                    </span>
                  )}
                </>
              );

              if (onKeyClick && key.value.length === 1) {
                return (
                  <button
                    type="button"
                    key={key.id}
                    className={classes}
                    style={style}
                    tabIndex={-1}
                    aria-label={`${key.label}，${finger.label}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onKeyClick(key.value)}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div key={key.id} className={classes} style={style} aria-label={`${key.label}，${finger.label}`}>
                  {content}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {showLegend && (
        <div className="finger-legend" aria-label="手指分工图例">
          {FINGER_LEGEND.map((item) => {
            const info = FINGER_INFO[item.finger];
            return (
              <div
                key={item.finger}
                className={`legend-item ${activeFinger === item.finger ? 'is-active' : ''}`}
                style={{ '--legend-color': info.color, '--legend-soft': info.soft } as CSSProperties}
              >
                <span className="legend-dot" />
                <span className="legend-name">{item.name}</span>
                <span className="legend-keys">{item.keys}</span>
              </div>
            );
          })}
          <div
            className={`legend-item legend-thumb ${activeFinger === 'thumb' ? 'is-active' : ''}`}
            style={{ '--legend-color': FINGER_INFO.thumb.color, '--legend-soft': FINGER_INFO.thumb.soft } as CSSProperties}
          >
            <span className="legend-dot" />
            <span className="legend-name">大拇指</span>
            <span className="legend-keys">空格</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function FingerBadge({ char, size = 'normal' }: { char: string; size?: 'normal' | 'large' }) {
  const hint = getKeyHint(char);
  const finger = hint.finger;
  return (
    <div
      className={`finger-badge finger-badge-${size}`}
      style={{ '--finger-color': finger.color, '--finger-soft': finger.soft } as CSSProperties}
    >
      <span className="finger-badge-icon">
        {hint.char === ' ' ? '␣' : hint.displayKey}
      </span>
      <span className="finger-badge-copy">
        <strong>{hint.shortInstruction}</strong>
        <small>{hint.instruction}</small>
      </span>
    </div>
  );
}

export function fingerColorForChar(char: string): string {
  return fingerOfBaseKey(getKeyHint(char).baseKey).color;
}
