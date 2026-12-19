import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Clapperboard,
  Eye,
  Pause,
  RotateCcw,
  Rocket,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { getSlideAnimation, type SlideAnimationSpec } from '../data/slideAnimations';
import { FINGER_INFO, fingerOfBaseKey, getKeyHint, type FingerId, type FingerInfo } from '../lib/fingers';

const FINGER_SHORT: Record<FingerId, string> = {
  'l-pinky': '小指',
  'l-ring': '无名指',
  'l-middle': '中指',
  'l-index': '食指',
  'r-index': '食指',
  'r-middle': '中指',
  'r-ring': '无名指',
  'r-pinky': '小指',
  thumb: '大拇指',
};

const HOME_ROW_KEYS = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'];
const HOME_ROW_ALL = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'];
const TOP_ROW_KEYS = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const BOTTOM_ROW_KEYS = ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'];
const NUMBER_ROW_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

const NUMBER_FINGER_LABEL: Record<string, string> = {
  '1': '小指',
  '2': '无名指',
  '3': '中指',
  '4': '食指',
  '5': '食指',
  '6': '食指',
  '7': '食指',
  '8': '中指',
  '9': '无名指',
  '0': '小指',
};

const MAP_ROWS = [
  { label: '数字排', keys: NUMBER_ROW_KEYS },
  { label: '上排', keys: TOP_ROW_KEYS },
  { label: '基准排', keys: HOME_ROW_ALL },
  { label: '下排', keys: BOTTOM_ROW_KEYS },
];

const SHIFT_EXAMPLES: Array<{ hold: FingerId; press: FingerId; key: string; symbol: string }> = [
  { hold: 'r-pinky', press: 'l-pinky', key: '1', symbol: '!' },
  { hold: 'r-pinky', press: 'l-ring', key: '2', symbol: '@' },
  { hold: 'l-pinky', press: 'r-pinky', key: '/', symbol: '?' },
];

function keyLabel(key: string): string {
  if (key === 'space') return '空格';
  if (key === ';') return ';';
  return key.toUpperCase();
}

interface MiniKeyProps {
  label: string;
  finger?: FingerInfo;
  bump?: boolean;
  dim?: boolean;
  active?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  onClick?: () => void;
}

function MiniKey({
  label,
  finger,
  bump = false,
  dim = false,
  active = false,
  className = '',
  style,
  ariaLabel,
  onClick,
}: MiniKeyProps) {
  const mergedStyle = finger
    ? ({ '--ma-key-color': finger.color, '--ma-key-soft': finger.soft, ...style } as CSSProperties)
    : style;
  const classes = ['ma-key', active ? 'is-active' : '', bump ? 'has-bump' : '', dim ? 'is-dim' : '', className]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      <span className="ma-key-label">{label}</span>
      {bump && <span className="ma-key-bump" aria-hidden="true" />}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        tabIndex={-1}
        className={classes}
        style={mergedStyle}
        onClick={onClick}
        aria-label={ariaLabel ?? `按键 ${label}`}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={classes} style={mergedStyle} aria-label={ariaLabel}>
      {content}
    </div>
  );
}

function FingerToken({
  finger,
  className = '',
  style,
}: {
  finger: FingerInfo;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={`ma-finger ${className}`}
      style={{ '--ma-finger-color': finger.color, '--ma-finger-soft': finger.soft, ...style } as CSSProperties}
    >
      <i className="ma-finger-tip" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Posture                                                          */
/* ------------------------------------------------------------------ */

function PostureFigure({
  pose,
  measurements = false,
  animated = false,
}: {
  pose: 'good' | 'bad';
  measurements?: boolean;
  animated?: boolean;
}) {
  const bad = pose === 'bad';
  return (
    <svg
      className={`ma-posture-svg ${animated ? 'is-animated' : ''} ${bad ? 'is-bad' : ''}`}
      viewBox="0 0 340 190"
      role="img"
      aria-label={bad ? '趴在桌子上的错误坐姿' : '背挺直、双脚放平的正确坐姿'}
    >
      <circle cx="52" cy="40" r="26" className="ma-posture-blob" />
      <circle cx="306" cy="146" r="18" className="ma-posture-blob is-warm" />
      <line x1="18" y1="166" x2="322" y2="166" className="ma-floor" />

      <rect x="38" y="74" width="10" height="58" rx="5" className="ma-chair" />
      <rect x="42" y="130" width="66" height="9" rx="4.5" className="ma-chair" />
      <rect x="48" y="139" width="7" height="27" rx="3.5" className="ma-chair" />
      <rect x="96" y="139" width="7" height="27" rx="3.5" className="ma-chair" />

      <rect x="176" y="112" width="144" height="10" rx="5" className="ma-desk" />
      <rect x="186" y="122" width="8" height="44" rx="4" className="ma-desk" />
      <rect x="302" y="122" width="8" height="44" rx="4" className="ma-desk" />

      <rect x="224" y="64" width="62" height="44" rx="9" className="ma-monitor" />
      <rect x="230" y="70" width="50" height="32" rx="5" className="ma-screen" />
      <circle cx="247" cy="81" r="1.9" className="ma-screen-eye" />
      <circle cx="263" cy="81" r="1.9" className="ma-screen-eye" />
      <path d="M 247 90 q 8 7 16 0" className="ma-screen-smile" />
      <rect x="249" y="108" width="12" height="5" className="ma-desk" />
      <rect x="235" y="113" width="40" height="5" rx="2.5" className="ma-desk" />

      <path d="M 108 130 L 148 131 L 154 156" className="ma-kid-leg" />
      <rect x="142" y="155" width="28" height="9" rx="4.5" className="ma-kid-shoe" />

      <g
        className="ma-kid-upper"
        transform={bad ? 'rotate(24 108 130)' : undefined}
      >
        <rect x="92" y="78" width="34" height="54" rx="16" className="ma-kid-body" />
        <circle cx="109" cy="58" r="19" className="ma-kid-face" />
        <path
          d="M 91 54 Q 94 36 112 37 Q 128 38 129 55 Q 121 46 111 47 Q 100 48 91 54 Z"
          className="ma-kid-hair"
        />
        <circle cx="104" cy="57" r="2" className="ma-kid-eye" />
        <circle cx="115" cy="57" r="2" className="ma-kid-eye" />
        {bad ? (
          <path d="M 103 67 L 115 66" className="ma-kid-mouth" />
        ) : (
          <path d="M 104 65 Q 110 70 116 65" className="ma-kid-mouth" />
        )}
        {!bad && <path d="M 99 82 Q 95 104 99 128" className="ma-spine" />}
      </g>

      {bad ? (
        <>
          <path d="M 128 106 Q 154 116 182 116" className="ma-kid-arm" />
          <circle cx="185" cy="116" r="6" className="ma-kid-hand" />
          <path d="M 102 86 Q 118 98 126 124" className="ma-spine is-bad" />
        </>
      ) : (
        <>
          <path d="M 122 96 Q 148 112 182 116" className="ma-kid-arm" />
          <circle cx="185" cy="116" r="6" className="ma-kid-hand" />
        </>
      )}

      {measurements && !bad && (
        <>
          <g className="ma-measure ma-measure-arm">
            <line x1="130" y1="58" x2="222" y2="74" className="ma-measure-line" />
            <circle cx="130" cy="58" r="3.5" className="ma-measure-dot" />
            <circle cx="222" cy="74" r="3.5" className="ma-measure-dot" />
            <rect x="170" y="30" width="52" height="22" rx="11" className="ma-measure-pill" />
            <text x="196" y="45" className="ma-measure-text">
              一臂
            </text>
          </g>
          <g className="ma-measure ma-measure-fist">
            <circle cx="154" cy="92" r="11" className="ma-measure-fist-circle" />
            <text x="154" y="96" className="ma-measure-fist-text">
              拳
            </text>
            <text x="154" y="74" className="ma-measure-caption">
              一拳
            </text>
          </g>
          <g className="ma-measure ma-measure-flat">
            <line x1="128" y1="170" x2="184" y2="170" className="ma-measure-line" />
            <circle cx="128" cy="170" r="3.5" className="ma-measure-dot" />
            <circle cx="184" cy="170" r="3.5" className="ma-measure-dot" />
            <text x="156" y="186" className="ma-measure-caption">
              一平
            </text>
          </g>
        </>
      )}

      {animated && !bad && (
        <g className="ma-posture-ok">
          <circle cx="298" cy="38" r="17" className="ma-posture-ok-circle" />
          <path d="M 290 38 l 6 6 l 11 -12" className="ma-posture-ok-check" />
        </g>
      )}
    </svg>
  );
}

function PostureScene({ variant = 'straight' }: { variant?: string }) {
  if (variant === 'compare') {
    return (
      <div className="ma-posture-compare">
        <div className="ma-posture-card is-good">
          <PostureFigure pose="good" />
          <span className="ma-posture-verdict is-good">
            <Check size={13} strokeWidth={3} /> 坐直小松树
          </span>
        </div>
        <div className="ma-posture-card is-bad">
          <PostureFigure pose="bad" />
          <span className="ma-posture-verdict is-bad">
            <X size={13} strokeWidth={3} /> 趴桌小懒虫
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className={`ma-posture ${variant === 'three-ones' ? 'is-three' : 'is-straight'}`}>
      <PostureFigure
        pose="good"
        measurements={variant === 'three-ones'}
        animated={variant === 'straight'}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Hand arch                                                        */
/* ------------------------------------------------------------------ */

const LEFT_HAND_FINGERS: Array<{ id: FingerId; cx: number; top: number; width: number; height: number }> = [
  { id: 'l-pinky', cx: 42, top: 52, width: 14, height: 40 },
  { id: 'l-ring', cx: 74, top: 38, width: 18, height: 54 },
  { id: 'l-middle', cx: 106, top: 32, width: 20, height: 60 },
  { id: 'l-index', cx: 138, top: 40, width: 20, height: 52 },
];

const RIGHT_HAND_FINGERS: Array<{ id: FingerId; cx: number; top: number; width: number; height: number }> = [
  { id: 'r-index', cx: 202, top: 40, width: 20, height: 52 },
  { id: 'r-middle', cx: 234, top: 32, width: 20, height: 60 },
  { id: 'r-ring', cx: 266, top: 38, width: 18, height: 54 },
  { id: 'r-pinky', cx: 298, top: 52, width: 14, height: 40 },
];

const HAND_HOME_KEYS = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'];

function HandArchScene({ demoKey }: { demoKey?: string }) {
  const fingerKeyForDemo = demoKey && demoKey !== 'space' ? demoKey : '';
  const fingers = [...LEFT_HAND_FINGERS, ...RIGHT_HAND_FINGERS];
  return (
    <div className="ma-hand">
      <svg className="ma-hand-svg" viewBox="0 0 340 190" role="img" aria-label="双手自然弯曲成小拱桥，掌心像握着小鸡蛋">
        <path d="M 48 104 Q 92 72 136 104" className="ma-hand-arch-line" />
        <path d="M 204 104 Q 248 72 292 104" className="ma-hand-arch-line" />

        {fingers.map((finger, index) => {
          const info = FINGER_INFO[finger.id];
          const homeKey = HAND_HOME_KEYS[index];
          const isDemo = fingerKeyForDemo === homeKey;
          return (
            <g
              key={finger.id}
              className={`ma-hand-finger ${isDemo ? 'is-demo' : ''}`}
              style={{ '--delay': `${(index % 4) * 0.16}s` } as CSSProperties}
            >
              <rect
                x={finger.cx - finger.width / 2}
                y={finger.top}
                width={finger.width}
                height={finger.height}
                rx={finger.width / 2}
                fill={info.soft}
                stroke={info.color}
                strokeWidth="2.2"
              />
              <circle cx={finger.cx} cy={finger.top + 8} r={finger.width / 2 - 3.4} fill={info.color} />
            </g>
          );
        })}

        <rect x="34" y="84" width="112" height="54" rx="26" className="ma-hand-palm" />
        <rect x="194" y="84" width="112" height="54" rx="26" className="ma-hand-palm" />

        <path d="M 140 108 Q 154 116 160 130" className="ma-hand-thumb is-left" />
        <path d="M 200 108 Q 186 116 180 130" className="ma-hand-thumb is-right" />

        <ellipse cx="90" cy="112" rx="31" ry="17" className="ma-egg" />
        <ellipse cx="250" cy="112" rx="31" ry="17" className="ma-egg" />

        <g className="ma-hand-bubble">
          <rect x="112" y="6" width="116" height="22" rx="11" />
          <text x="170" y="21">
            看不见的小鸡蛋
          </text>
        </g>

        {HAND_HOME_KEYS.map((key, index) => {
          const info = fingerOfBaseKey(key);
          const x = 27 + (index < 4 ? index * 32 : 160 + (index - 4) * 32);
          return (
            <g key={key} className={`ma-hand-key ${fingerKeyForDemo === key ? 'is-demo' : ''}`}>
              <rect
                x={x}
                y={146}
                width={30}
                height={28}
                rx="7"
                fill={info.soft}
                stroke={info.color}
                strokeOpacity="0.42"
                strokeWidth="1.6"
              />
              <text x={x + 15} y={165}>
                {keyLabel(key)}
              </text>
              {(key === 'f' || key === 'j') && <rect x={x + 10} y={167} width="10" height="2.4" rx="1.2" fill={info.color} />}
            </g>
          );
        })}

        <g className="ma-hand-space">
          <rect x="140" y="178" width="60" height="11" rx="5.5" />
          <text x="170" y="186.5">
            空格
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Keyboard map                                                     */
/* ------------------------------------------------------------------ */

function KeyboardMapScene({
  variant = 'path',
  demoKey,
  onSelectKey,
}: {
  variant?: string;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}) {
  return (
    <div className={`ma-map ma-map-${variant}`}>
      {variant === 'path' && (
        <div className="ma-map-rowlabels" aria-hidden="true">
          {MAP_ROWS.map((row, index) => (
            <span key={row.label} className={`ma-rowlabel ma-rowlabel-${index}`}>
              {row.label}
            </span>
          ))}
        </div>
      )}
      {variant === 'zones' && (
        <div className="ma-map-zones" aria-hidden="true">
          <span className="is-left">左手</span>
          <span className="is-right">右手</span>
        </div>
      )}
      {variant === 'bumps' && (
        <div className="ma-map-bumps-tags" aria-hidden="true">
          <span className="is-left">F · 左食指</span>
          <span className="is-right">J · 右食指</span>
        </div>
      )}

      <div className="ma-map-grid">
        {MAP_ROWS.map((row, rowIndex) =>
          row.keys.map((key, colIndex) => {
            const finger = fingerOfBaseKey(key);
            const side = colIndex < 5 ? 'left' : 'right';
            const isBump = key === 'f' || key === 'j';
            const focus = variant === 'bumps' && isBump;
            return (
              <MiniKey
                key={`${rowIndex}-${key}`}
                label={keyLabel(key)}
                finger={finger}
                bump={isBump}
                dim={variant === 'bumps' && !isBump}
                active={demoKey === key}
                className={`ma-map-cell is-${side} ${focus ? 'is-bump-focus' : ''}`}
                style={{ '--row': rowIndex, '--col': colIndex } as CSSProperties}
                onClick={onSelectKey ? () => onSelectKey(key) : undefined}
              />
            );
          }),
        )}
      </div>

      {variant === 'zones' && (
        <div className="ma-map-spacebar">
          <FingerToken finger={FINGER_INFO.thumb} />
          <span>空格 · 两个大拇指都可以</span>
        </div>
      )}
      {variant === 'path' && (
        <div className="ma-map-hint">
          <Sparkles size={12} /> 找到基准排，其它键都从那里出发
        </div>
      )}
      {variant === 'bumps' && (
        <div className="ma-map-hint">
          <Sparkles size={12} /> 摸到小凸起，闭上眼睛也能找到家
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Home row                                                         */
/* ------------------------------------------------------------------ */

function HomeRowScene({
  variant = 'homes',
  demoKey,
  onSelectKey,
}: {
  variant?: string;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}) {
  return (
    <div className={`ma-home ma-home-${variant}`}>
      <div className="ma-home-row">
        {HOME_ROW_KEYS.map((key, index) => {
          const finger = fingerOfBaseKey(key);
          const isLazy = key === 'a' || key === 's' || key === 'l' || key === ';';
          return (
            <div
              key={key}
              className={`ma-home-cell ${variant === 'pinky' && isLazy ? 'is-lazy' : ''} ${
                demoKey === key ? 'is-demo' : ''
              }`}
              style={
                {
                  '--i': index,
                  '--finger-color': finger.color,
                  '--finger-soft': finger.soft,
                } as CSSProperties
              }
            >
              <span className="ma-home-name">{FINGER_SHORT[finger.id]}</span>
              <FingerToken finger={finger} className="ma-home-token" />
              <MiniKey
                label={keyLabel(key)}
                finger={finger}
                bump={key === 'f' || key === 'j'}
                className="ma-home-key"
                onClick={onSelectKey ? () => onSelectKey(key) : undefined}
              />
              <span className="ma-home-ripple" aria-hidden="true" />
            </div>
          );
        })}
      </div>
      {variant === 'homes' && (
        <div className="ma-home-zones" aria-hidden="true">
          <span className="is-left">左手 · A S D F</span>
          <span className="is-right">右手 · J K L ;</span>
        </div>
      )}
      {variant === 'assign' && (
        <div className="ma-home-note">
          <Sparkles size={12} /> 一根手指，一个家，从左到右排排坐
        </div>
      )}
      {variant === 'tap' && (
        <div className="ma-home-note">
          <Sparkles size={12} /> 指尖像小锤子，轻轻弹一下就有弹性
        </div>
      )}
      {variant === 'pinky' && (
        <div className="ma-home-note is-warn">
          <Sparkles size={12} /> 小指和无名指自己来，不请食指代劳！
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Home flow                                                        */
/* ------------------------------------------------------------------ */

function HomeFlowScene({
  variant = 'neighbors',
  demoKey,
  onSelectKey,
}: {
  variant?: string;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}) {
  const keys = ['f', 'g', 'h', 'j'];
  return (
    <div className={`ma-flow ma-flow-${variant}`}>
      <div className="ma-flow-board">
        {keys.map((key, index) => {
          const finger = fingerOfBaseKey(key);
          const isHome = key === 'f' || key === 'j';
          return (
            <MiniKey
              key={key}
              label={keyLabel(key)}
              finger={finger}
              bump={isHome}
              active={demoKey === key}
              className={`ma-flow-key ma-flow-key-${index} ${isHome ? 'is-home' : 'is-target'}`}
              onClick={onSelectKey ? () => onSelectKey(key) : undefined}
            />
          );
        })}
        <FingerToken finger={FINGER_INFO['l-index']} className="ma-flow-token ma-flow-token-left" />
        <FingerToken finger={FINGER_INFO['r-index']} className="ma-flow-token ma-flow-token-right" />
        <span className="ma-flow-ripple ma-flow-ripple-g" aria-hidden="true" />
        <span className="ma-flow-ripple ma-flow-ripple-h" aria-hidden="true" />
        {variant === 'no-steal' && (
          <>
            <span className="ma-flow-warn ma-flow-warn-g">别停在这里！</span>
            <span className="ma-flow-warn ma-flow-warn-h">别停在这里！</span>
            <span className="ma-flow-ok ma-flow-ok-f">回家 ✓</span>
            <span className="ma-flow-ok ma-flow-ok-j">回家 ✓</span>
          </>
        )}
      </div>
      <div className="ma-flow-footer">
        {variant === 'slow' ? (
          <div className="ma-flow-steps">
            <span className="ma-flow-step-0">① 出发</span>
            <span className="ma-flow-step-1">② 轻敲</span>
            <span className="ma-flow-step-2">③ 回家</span>
          </div>
        ) : variant === 'return' ? (
          <div className="ma-flow-magnet">
            <Sparkles size={12} /> 基准键 = 小磁铁，敲完自动吸回来
          </div>
        ) : variant === 'no-steal' ? (
          <div className="ma-flow-magnet is-warn">敲完 G、H 别停在那里，回 F、J 才是真本事</div>
        ) : (
          <div className="ma-flow-legend">
            <span className="is-left">
              <i /> 左食指：F ↔ G
            </span>
            <span className="is-right">
              <i /> 右食指：J ↔ H
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Reach row (top / bottom)                                         */
/* ------------------------------------------------------------------ */

function ReachRowScene({
  direction = 'up',
  variant = 'intro',
  demoKey,
  onSelectKey,
}: {
  direction?: 'up' | 'down';
  variant?: string;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}) {
  const targetKeys = direction === 'up' ? TOP_ROW_KEYS : BOTTOM_ROW_KEYS;
  const isStretch = variant === 'stretch' || variant === 'return';
  const leftExample = direction === 'up' ? 'r' : 'v';
  const rightExample = direction === 'up' ? 'u' : 'n';

  const renderKey = (key: string, col: number, row: 'target' | 'home') => {
    const finger = fingerOfBaseKey(key);
    const isHome = row === 'home';
    const classes = [
      'ma-reach-key',
      isHome ? 'is-home-key' : 'is-target-key',
      key === leftExample ? 'is-example-left' : '',
      key === rightExample ? 'is-example-right' : '',
      isStretch && key === 'f' ? 'is-anchor-f' : '',
      isStretch && key === 'j' ? 'is-anchor-j' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <MiniKey
        key={key}
        label={keyLabel(key)}
        finger={finger}
        bump={key === 'f' || key === 'j'}
        active={demoKey === key}
        className={classes}
        style={{ '--col': col } as CSSProperties}
        onClick={onSelectKey ? () => onSelectKey(key) : undefined}
      />
    );
  };

  const targetRow = (
    <div className="ma-reach-row is-target" key="target">
      {targetKeys.map((key, col) => renderKey(key, col, 'target'))}
    </div>
  );
  const homeRow = (
    <div className="ma-reach-row is-home" key="home">
      {HOME_ROW_ALL.map((key, col) => renderKey(key, col, 'home'))}
    </div>
  );

  return (
    <div className={`ma-reach ma-reach-${direction} ma-reach-${variant}`}>
      {variant === 'intro' && (
        <div className="ma-reach-zones" aria-hidden="true">
          <span className="is-left">
            {direction === 'up' ? '左手 · Q W E R T' : '左手 · Z X C V B'}
          </span>
          <span className="is-right">
            {direction === 'up' ? '右手 · Y U I O P' : '右手 · N M , . /'}
          </span>
        </div>
      )}
      {variant === 'map' && (
        <div className="ma-reach-legend" aria-hidden="true">
          {(['l-pinky', 'l-ring', 'l-middle', 'l-index', 'r-index', 'r-middle', 'r-ring', 'r-pinky'] as FingerId[]).map(
            (id) => (
              <span key={id}>
                <i style={{ background: FINGER_INFO[id].color }} />
                {FINGER_SHORT[id]}
              </span>
            ),
          )}
        </div>
      )}

      <div className="ma-reach-board">
        {direction === 'up' ? (
          <>
            {targetRow}
            {homeRow}
          </>
        ) : (
          <>
            {homeRow}
            {targetRow}
          </>
        )}

        {isStretch && (
          <>
            <FingerToken finger={FINGER_INFO['l-index']} className="ma-reach-token ma-reach-token-left" />
            <FingerToken finger={FINGER_INFO['r-index']} className="ma-reach-token ma-reach-token-right" />
            <span className="ma-reach-ripple ma-reach-ripple-left" aria-hidden="true" />
            <span className="ma-reach-ripple ma-reach-ripple-right" aria-hidden="true" />
            {variant === 'return' && (
              <>
                <span className="ma-reach-ok ma-reach-ok-left">回家 ✓</span>
                <span className="ma-reach-ok ma-reach-ok-right">回家 ✓</span>
              </>
            )}
          </>
        )}
      </div>

      {variant === 'intro' && (
        <div className="ma-reach-note">
          {direction === 'up' ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
          {direction === 'up' ? '从基准键向上伸，敲完就回家' : '从基准键向下探，敲完就回家'}
        </div>
      )}
      {variant === 'map' && (
        <div className="ma-reach-note">
          <Sparkles size={13} />{' '}
          {direction === 'up' ? '同一列，向上伸，每根手指只去自己的地盘' : '向下探，每根手指只去自己的地盘'}
        </div>
      )}
      {isStretch && (
        <div className="ma-reach-steps">
          <span className="ma-reach-step-0">① 基准键出发</span>
          <span className="ma-reach-step-1">② 轻敲目标键</span>
          <span className="ma-reach-step-2">③ 马上回位</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Number row                                                       */
/* ------------------------------------------------------------------ */

function NumberRowScene({
  variant = 'homes',
  demoKey,
  onSelectKey,
}: {
  variant?: string;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}) {
  return (
    <div className={`ma-numbers ma-numbers-${variant}`}>
      {variant === 'homes' && (
        <div className="ma-numbers-zones" aria-hidden="true">
          <span className="is-left">左手 · 1 2 3 4 5</span>
          <span className="is-right">右手 · 6 7 8 9 0</span>
        </div>
      )}
      <div className="ma-numbers-row">
        {NUMBER_ROW_KEYS.map((key, index) => {
          const finger = fingerOfBaseKey(key);
          const side = index < 5 ? 'left' : 'right';
          return (
            <div
              key={key}
              className={`ma-numbers-cell is-${side} ${demoKey === key ? 'is-demo' : ''}`}
              style={
                {
                  '--i': index,
                  '--finger-color': finger.color,
                  '--finger-soft': finger.soft,
                } as CSSProperties
              }
            >
              <FingerToken finger={finger} className="ma-numbers-token" />
              <MiniKey
                label={key}
                finger={finger}
                className="ma-numbers-key"
                onClick={onSelectKey ? () => onSelectKey(key) : undefined}
              />
              {variant === 'assign' && <span className="ma-numbers-name">{NUMBER_FINGER_LABEL[key]}</span>}
              <span className="ma-numbers-ripple" aria-hidden="true" />
            </div>
          );
        })}
      </div>
      {variant === 'homes' ? (
        <div className="ma-numbers-note">
          <Sparkles size={12} /> 哪边归哪只手：1–5 左手，6–0 右手
        </div>
      ) : (
        <div className="ma-numbers-note">
          <span className="is-left">4、5 都归左食指</span>
          <span className="is-right">6、7 都归右食指</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Shift pair                                                       */
/* ------------------------------------------------------------------ */

function ShiftPairScene({ variant = 'cooperate' }: { variant?: string }) {
  if (variant === 'opposite') {
    return (
      <div className="ma-shift ma-shift-opposite">
        <div className="ma-shift-verdict is-good">
          <span className="ma-shift-badge">
            <Check size={13} strokeWidth={3} /> 两只手合作
          </span>
          <div className="ma-shift-formula">
            <span className="ma-shift-chip is-hold">
              <FingerToken finger={FINGER_INFO['r-pinky']} />
              <span>
                <em>右小指</em>
                <b>按住 Shift</b>
              </span>
            </span>
            <span className="ma-shift-plus">+</span>
            <span className="ma-shift-chip is-tap">
              <FingerToken finger={FINGER_INFO['l-pinky']} />
              <span>
                <em>左小指</em>
                <b>敲 1</b>
              </span>
            </span>
            <span className="ma-shift-eq">=</span>
            <span className="ma-shift-symbol">!</span>
          </div>
        </div>
        <div className="ma-shift-verdict is-bad">
          <span className="ma-shift-badge">
            <X size={13} strokeWidth={3} /> 一只手全包
          </span>
          <div className="ma-shift-formula is-tangle">
            <span className="ma-shift-chip is-hold">
              <FingerToken finger={FINGER_INFO['l-pinky']} />
              <span>
                <em>左小指</em>
                <b>又按 Shift…</b>
              </span>
            </span>
            <span className="ma-shift-plus">+</span>
            <span className="ma-shift-chip is-tap">
              <FingerToken finger={FINGER_INFO['l-pinky']} />
              <span>
                <em>还是左小指</em>
                <b>…又敲 1</b>
              </span>
            </span>
            <span className="ma-shift-eq">=</span>
            <span className="ma-shift-symbol is-bad">✗</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ma-shift ma-shift-cooperate">
      <div className="ma-shift-rule">
        <Sparkles size={12} /> 一只手的小指按 Shift，另一只手敲键
      </div>
      <div className="ma-shift-list">
        {SHIFT_EXAMPLES.map((example, index) => (
          <div
            key={`${example.key}-${example.hold}`}
            className={`ma-shift-card ma-shift-card-${index + 1}`}
            style={{ '--i': index } as CSSProperties}
          >
            <span className="ma-shift-chip is-hold">
              <FingerToken finger={FINGER_INFO[example.hold]} />
              <span>
                <em>{FINGER_INFO[example.hold].shortLabel}</em>
                <b>按住 Shift</b>
              </span>
            </span>
            <span className="ma-shift-plus">+</span>
            <span className="ma-shift-chip is-tap">
              <FingerToken finger={FINGER_INFO[example.press]} />
              <span>
                <em>{FINGER_INFO[example.press].shortLabel}</em>
                <b>敲 {example.key}</b>
              </span>
            </span>
            <span className="ma-shift-eq">=</span>
            <span className={`ma-shift-symbol ma-shift-symbol-${index + 1}`}>{example.symbol}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Space & rhythm                                                   */
/* ------------------------------------------------------------------ */

function SpaceRhythmScene({ variant = 'beat' }: { variant?: string }) {
  if (variant === 'space') {
    return (
      <div className="ma-rhythm ma-rhythm-space">
        <div className="ma-rhythm-typing">
          <div className="ma-rhythm-word">
            {['c', 'a', 't'].map((letter, index) => (
              <span key={letter} className={`ma-type-letter ma-seq-${index + 1}`}>
                {letter}
              </span>
            ))}
          </div>
          <span className="ma-space-gap ma-seq-4" aria-hidden="true" />
          <div className="ma-rhythm-word">
            {['d', 'o', 'g'].map((letter, index) => (
              <span key={letter} className={`ma-type-letter ma-seq-${index + 5}`}>
                {letter}
              </span>
            ))}
          </div>
        </div>
        <div className="ma-spacebar-wrap">
          <MiniKey label="空格" finger={FINGER_INFO.thumb} className="ma-spacebar-key" />
          <FingerToken finger={FINGER_INFO.thumb} className="ma-space-thumb" />
          <span className="ma-space-ripple" aria-hidden="true" />
        </div>
        <div className="ma-rhythm-note">
          <Sparkles size={12} /> 打完一个单词，大拇指轻点一下空格，再回到基准键
        </div>
      </div>
    );
  }

  if (variant === 'eyes-ahead') {
    const letters = ['k', 'e', 'y', 'b', 'o', 'a', 'r', 'd'];
    return (
      <div className="ma-rhythm ma-rhythm-eyes">
        <div className="ma-eyes-word">
          {letters.map((letter, index) => (
            <span key={`${letter}-${index}`} className="ma-eyes-tile">
              {letter}
            </span>
          ))}
          <span className="ma-eyes-finger" aria-hidden="true">
            <FingerToken finger={FINGER_INFO['r-index']} />
            <em>手指</em>
          </span>
          <span className="ma-eyes-eye" aria-hidden="true">
            <Eye size={16} />
            <em>眼睛</em>
          </span>
        </div>
        <div className="ma-rhythm-note">
          <Sparkles size={12} /> 手指敲当前字母，眼睛已经看向下一个字母
        </div>
      </div>
    );
  }

  if (variant === 'fuel') {
    return (
      <div className="ma-rhythm ma-rhythm-fuel">
        <div className="ma-fuel-list">
          <span className="ma-fuel-row is-bad ma-fuel-row-1">
            <X size={13} strokeWidth={3} /> 用食指去按空格
          </span>
          <span className="ma-fuel-row is-bad ma-fuel-row-2">
            <X size={13} strokeWidth={3} /> 连续猛敲空格
          </span>
          <span className="ma-fuel-row is-bad ma-fuel-row-3">
            <X size={13} strokeWidth={3} /> 为了快而低头找键
          </span>
          <span className="ma-fuel-row is-good ma-fuel-row-4">
            <Check size={13} strokeWidth={3} /> 大拇指轻点一次，准确率稳稳的
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="ma-rhythm ma-rhythm-beat">
      <div className="ma-rhythm-words">
        {['cat', 'dog', 'sun'].map((word, wordIndex) => (
          <div key={word} className={`ma-rhythm-word ma-rhythm-word-${wordIndex}`}>
            <div className="ma-rhythm-letters">
              {word.split('').map((letter, letterIndex) => (
                <span
                  key={`${letter}-${letterIndex}`}
                  className={`ma-rhythm-letter ma-beat-${wordIndex * 3 + letterIndex + 1}`}
                >
                  {letter}
                </span>
              ))}
            </div>
            <div className="ma-rhythm-dots" aria-hidden="true">
              {word.split('').map((letter, letterIndex) => (
                <i key={`${letter}-${letterIndex}`} className={`ma-beat-dot-${wordIndex * 3 + letterIndex + 1}`} />
              ))}
            </div>
          </div>
        ))}
        <span className="ma-rhythm-rocket" aria-hidden="true">
          <Rocket size={22} />
        </span>
      </div>
      <div className="ma-rhythm-beats" aria-hidden="true">
        {[1, 2, 3, 4].map((beat) => (
          <i key={beat} className={`ma-beat-pulse-${beat}`} />
        ))}
        <span>均匀的节奏：哒 · 哒 · 哒 · 哒</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Pinyin compose                                                  */
/* ------------------------------------------------------------------ */

function PinyinCandidates({ activeIndex, className = '' }: { activeIndex?: number; className?: string }) {
  return (
    <div className={`ma-pinyin-candidates ${className}`}>
      {[
        ['1', '春'],
        ['2', '纯'],
        ['3', '唇'],
        ['4', '蠢'],
      ].map(([num, char], index) => (
        <span key={num} className={activeIndex === index ? 'is-pick' : ''}>
          <b>{num}</b> {char}
        </span>
      ))}
    </div>
  );
}

function PinyinComposeScene({ variant = 'intro' }: { variant?: string }) {
  if (variant === 'steps') {
    return (
      <div className="ma-pinyin ma-pinyin-steps">
        <div className="ma-py-step ma-py-step-1">
          <span className="ma-py-num">1</span>
          <strong>想好拼音</strong>
          <div className="ma-py-demo">chun</div>
        </div>
        <span className="ma-py-arrow" aria-hidden="true">
          →
        </span>
        <div className="ma-py-step ma-py-step-2">
          <span className="ma-py-num">2</span>
          <strong>敲字母</strong>
          <div className="ma-py-demo">
            <i>c</i>
            <i>h</i>
            <i>u</i>
            <i>n</i>
          </div>
        </div>
        <span className="ma-py-arrow" aria-hidden="true">
          →
        </span>
        <div className="ma-py-step ma-py-step-3">
          <span className="ma-py-num">3</span>
          <strong>看候选按空格</strong>
          <div className="ma-py-demo">
            <span>1 春</span>
            <b>春</b>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'candidate') {
    return (
      <div className="ma-pinyin ma-pinyin-candidate">
        <div className="ma-pinyin-box is-focus">
          <div className="ma-pinyin-input">
            <span>c</span>
            <span>h</span>
            <span>u</span>
            <span>n</span>
            <i className="ma-pinyin-caret" />
          </div>
          <PinyinCandidates activeIndex={0} />
          <span className="ma-pinyin-eye">
            <Eye size={14} /> 眼睛看这里
          </span>
        </div>
        <div className="ma-pinyin-homerow" aria-hidden="true">
          {HOME_ROW_KEYS.map((key) => {
            const finger = fingerOfBaseKey(key);
            return <MiniKey key={key} label={keyLabel(key)} finger={finger} className="ma-pinyin-homekey" />;
          })}
        </div>
        <div className="ma-rhythm-note">
          <Sparkles size={12} /> 手指从基准键出发，眼睛留在候选框
        </div>
      </div>
    );
  }

  if (variant === 'fix') {
    return (
      <div className="ma-pinyin ma-pinyin-fix">
        <div className="ma-py-fix-row is-one">
          <span className="ma-py-fix-tag">候选不对？</span>
          <PinyinCandidates activeIndex={1} className="is-compact" />
          <span className="ma-py-fix-arrow">按数字键 2 换词</span>
        </div>
        <div className="ma-py-fix-row is-two">
          <span className="ma-py-fix-tag">拼音打错？</span>
          <div className="ma-pinyin-input is-wrong">
            <span>c</span>
            <span>h</span>
            <span>u</span>
            <span>m</span>
            <i className="ma-pinyin-caret" />
          </div>
          <MiniKey label="⌫" className="ma-py-backspace" />
          <span className="ma-py-fix-arrow">按退格删掉，再重新敲</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ma-pinyin ma-pinyin-intro">
      <div className="ma-pinyin-steps-row" aria-hidden="true">
        <span className="ma-seq-1">① 敲拼音</span>
        <span className="ma-seq-4">② 看候选</span>
        <span className="ma-seq-6">③ 按空格</span>
      </div>
      <div className="ma-pinyin-box">
        <div className="ma-pinyin-input">
          <span className="ma-seq-1">c</span>
          <span className="ma-seq-2">h</span>
          <span className="ma-seq-3">u</span>
          <span className="ma-seq-4">n</span>
          <i className="ma-pinyin-caret" />
        </div>
        <div className="ma-pinyin-candidates">
          <span className="ma-seq-5 is-pick">
            <b>1</b> 春
          </span>
          <span className="ma-seq-5">
            <b>2</b> 纯
          </span>
          <span className="ma-seq-5">
            <b>3</b> 唇
          </span>
          <span className="ma-seq-5">
            <b>4</b> 蠢
          </span>
        </div>
      </div>
      <div className="ma-pinyin-confirm">
        <MiniKey label="空格" finger={FINGER_INFO.thumb} className="ma-pinyin-spacekey ma-seq-6" />
        <ArrowRight size={14} className="ma-pinyin-arrow ma-seq-6" />
        <span className="ma-pinyin-output ma-seq-7">春</span>
        <span className="ma-pinyin-output is-check ma-seq-8">
          <Check size={15} strokeWidth={3} />
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. Blind focus                                                     */
/* ------------------------------------------------------------------ */

function BlindFocusScene({ variant = 'castle' }: { variant?: string }) {
  if (variant === 'helpers') {
    return (
      <div className="ma-blind ma-blind-helpers">
        <div className="ma-helper-row ma-helper-1">
          <span className="ma-helper-num">1</span>
          <div className="ma-helper-visual is-keys">
            <MiniKey label="F" finger={FINGER_INFO['l-index']} bump className="is-anchor" />
            <MiniKey label="J" finger={FINGER_INFO['r-index']} bump className="is-anchor" />
          </div>
          <p>
            <strong>摸 F、J 小凸起</strong>
            <small>随时确认基准位置</small>
          </p>
        </div>
        <div className="ma-helper-row ma-helper-2">
          <span className="ma-helper-num">2</span>
          <div className="ma-helper-visual is-flow">
            <span className="is-home">F</span>
            <ArrowRight size={12} />
            <span className="is-target">G</span>
            <ArrowRight size={12} />
            <span className="is-home">F</span>
          </div>
          <p>
            <strong>敲完就回位</strong>
            <small>每次出发的起点都一样</small>
          </p>
        </div>
        <div className="ma-helper-row ma-helper-3">
          <span className="ma-helper-num">3</span>
          <div className="ma-helper-visual is-dots" aria-hidden="true">
            {(['l-pinky', 'l-ring', 'l-middle', 'l-index', 'r-index', 'r-middle', 'r-ring', 'r-pinky'] as FingerId[]).map(
              (id) => (
                <i key={id} style={{ background: FINGER_INFO[id].color }} />
              ),
            )}
          </div>
          <p>
            <strong>固定手指分工</strong>
            <small>每根手指只做自己的事</small>
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'no-cheat') {
    return (
      <div className="ma-blind ma-blind-nocheat">
        <div className="ma-blind-keys is-covered">
          {HOME_ROW_KEYS.map((key) => {
            const finger = fingerOfBaseKey(key);
            const isAnchor = key === 'f' || key === 'j';
            return (
              <MiniKey
                key={key}
                label={keyLabel(key)}
                finger={finger}
                bump={isAnchor}
                className={`ma-blind-key ${isAnchor ? 'is-anchor' : ''}`}
              />
            );
          })}
        </div>
        <div className="ma-nocheat-rows">
          <span className="ma-nocheat-bad">
            <X size={13} strokeWidth={3} /> 闭眼乱猜
          </span>
          <span className="ma-nocheat-good">
            <Check size={13} strokeWidth={3} /> 摸一摸 F、J，确认手指在家
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="ma-blind ma-blind-castle">
      <div className="ma-blind-screen">
        <span className="ma-blind-screen-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <div className="ma-blind-text">
          {['h', 'e', 'l', 'l', 'o'].map((letter, index) => (
            <span key={`${letter}-${index}`} className={`ma-seq-${index + 2}`}>
              {letter}
            </span>
          ))}
          <i className="ma-blind-caret" />
        </div>
        <span className="ma-blind-eye">
          <Eye size={13} /> 眼睛看屏幕
        </span>
      </div>
      <div className="ma-blind-keys">
        {HOME_ROW_KEYS.map((key) => {
          const finger = fingerOfBaseKey(key);
          const isAnchor = key === 'f' || key === 'j';
          return (
            <MiniKey
              key={key}
              label={keyLabel(key)}
              finger={finger}
              bump={isAnchor}
              className={`ma-blind-key ${isAnchor ? 'is-anchor' : ''}`}
            />
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 12. Pace ladder                                                     */
/* ------------------------------------------------------------------ */

function PaceLadderScene() {
  return (
    <div className="ma-pace">
      <div className="ma-pace-steps">
        <div className="ma-pace-step ma-pace-step-1">
          <span className="ma-pace-num">1</span>
          <strong>慢</strong>
          <small>每个键都敲对</small>
        </div>
        <div className="ma-pace-step ma-pace-step-2">
          <span className="ma-pace-num">2</span>
          <strong>稳</strong>
          <small>连续保持准确</small>
        </div>
        <div className="ma-pace-step ma-pace-step-3">
          <span className="ma-pace-num">3</span>
          <strong>快</strong>
          <small>每次只快一点点</small>
        </div>
        <span className="ma-pace-rocket" aria-hidden="true">
          <Rocket size={22} />
        </span>
      </div>
      <div className="ma-pace-meter">
        <span>准确率 ≥ 95%</span>
        <div className="ma-pace-bar" aria-hidden="true">
          <i />
        </div>
        <span>速度 + 一点点</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13. Finger tap fallback                                             */
/* ------------------------------------------------------------------ */

function FingerTapScene({ demoKey }: { demoKey?: string }) {
  const normalized = demoKey === 'space' ? ' ' : (demoKey ?? 'f');
  const hint = getKeyHint(normalized);
  return (
    <div className="ma-tap">
      <div className="ma-tap-target">
        <FingerToken finger={hint.finger} className="ma-tap-token" />
        <MiniKey label={keyLabel(hint.baseKey)} finger={hint.finger} className="ma-tap-key" />
        <span className="ma-tap-ripple" aria-hidden="true" />
      </div>
      <p className="ma-tap-note">{hint.instruction}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wrapper                                                             */
/* ------------------------------------------------------------------ */

function Scene({
  spec,
  demoKey,
  onSelectKey,
}: {
  spec: SlideAnimationSpec;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
}): ReactNode {
  switch (spec.kind) {
    case 'posture':
      return <PostureScene variant={spec.variant} />;
    case 'hand-arch':
      return <HandArchScene demoKey={demoKey} />;
    case 'keyboard-map':
      return <KeyboardMapScene variant={spec.variant} demoKey={demoKey} onSelectKey={onSelectKey} />;
    case 'home-row':
      return <HomeRowScene variant={spec.variant} demoKey={demoKey} onSelectKey={onSelectKey} />;
    case 'home-flow':
      return <HomeFlowScene variant={spec.variant} demoKey={demoKey} onSelectKey={onSelectKey} />;
    case 'reach-row':
      return (
        <ReachRowScene
          direction={spec.direction ?? 'up'}
          variant={spec.variant}
          demoKey={demoKey}
          onSelectKey={onSelectKey}
        />
      );
    case 'number-row':
      return <NumberRowScene variant={spec.variant} demoKey={demoKey} onSelectKey={onSelectKey} />;
    case 'shift-pair':
      return <ShiftPairScene variant={spec.variant} />;
    case 'space-rhythm':
      return <SpaceRhythmScene variant={spec.variant} />;
    case 'pinyin-compose':
      return <PinyinComposeScene variant={spec.variant} />;
    case 'blind-focus':
      return <BlindFocusScene variant={spec.variant} />;
    case 'pace-ladder':
      return <PaceLadderScene />;
    default:
      return <FingerTapScene demoKey={demoKey} />;
  }
}

interface MagicAnimationProps {
  lessonId: string;
  slideIndex: number;
  demoKey?: string;
  onSelectKey?: (key: string) => void;
  size?: 'panel' | 'theater';
  narrationPlaying?: boolean;
  narrationProgress?: number;
  onToggleNarration?: () => void;
  onReplay?: () => void;
  replayToken?: number;
}

export function MagicAnimation({
  lessonId,
  slideIndex,
  demoKey,
  onSelectKey,
  size = 'panel',
  narrationPlaying = false,
  narrationProgress = 0,
  onToggleNarration,
  onReplay,
  replayToken = 0,
}: MagicAnimationProps) {
  const spec = getSlideAnimation(lessonId, slideIndex);
  const [replayTick, setReplayTick] = useState(0);
  const handleReplay = () => {
    setReplayTick((tick) => tick + 1);
    onReplay?.();
  };

  return (
    <section className={`magic-anim magic-anim-${size}`} aria-label={`知识动画：${spec.title}`}>
      <div className="magic-anim-head">
        <span className="magic-anim-tag">
          <Clapperboard size={13} /> 知识动画
        </span>
        <strong className="magic-anim-title">{spec.title}</strong>
        {onToggleNarration && (
          <button
            type="button"
            className={`magic-anim-listen ${narrationPlaying ? 'is-playing' : ''}`}
            onClick={onToggleNarration}
            aria-label={narrationPlaying ? '暂停本页讲解' : '听本页讲解'}
            aria-pressed={narrationPlaying}
            title={narrationPlaying ? '暂停本页讲解' : '听本页讲解'}
          >
            {narrationPlaying ? <Pause size={12} fill="currentColor" /> : <Volume2 size={12} />}
            <span className="magic-anim-listen-text">{narrationPlaying ? '暂停讲解' : '听本页讲解'}</span>
          </button>
        )}
        <button
          type="button"
          className="magic-anim-replay"
          onClick={handleReplay}
          aria-label="重播这段知识动画和讲解"
        >
          <RotateCcw size={12} /> 重播
        </button>
      </div>
      <div
        className={`magic-anim-stage magic-anim-scene-${spec.kind}`}
        key={`${lessonId}-${slideIndex}-${replayTick}-${replayToken}`}
      >
        <Scene spec={spec} demoKey={demoKey} onSelectKey={onSelectKey} />
        {narrationPlaying && (
          <span className="magic-anim-progress" aria-hidden="true">
            <i style={{ width: `${Math.round(Math.max(0, Math.min(1, narrationProgress)) * 100)}%` }} />
          </span>
        )}
      </div>
      <p className="magic-anim-caption">
        <Sparkles size={12} /> {spec.caption}
      </p>
    </section>
  );
}
