export type MagicAnimationKind =
  | 'posture'
  | 'hand-arch'
  | 'keyboard-map'
  | 'home-row'
  | 'home-flow'
  | 'reach-row'
  | 'number-row'
  | 'shift-pair'
  | 'space-rhythm'
  | 'pinyin-compose'
  | 'blind-focus'
  | 'pace-ladder'
  | 'finger-tap';

export const MAGIC_ANIMATION_KINDS: MagicAnimationKind[] = [
  'posture',
  'hand-arch',
  'keyboard-map',
  'home-row',
  'home-flow',
  'reach-row',
  'number-row',
  'shift-pair',
  'space-rhythm',
  'pinyin-compose',
  'blind-focus',
  'pace-ladder',
  'finger-tap',
];

export interface SlideAnimationSpec {
  kind: MagicAnimationKind;
  title: string;
  caption: string;
  variant?: string;
  direction?: 'up' | 'down';
}

type LessonAnimationSet = [
  SlideAnimationSpec,
  SlideAnimationSpec,
  SlideAnimationSpec,
  SlideAnimationSpec,
];

export const SLIDE_ANIMATIONS: Record<string, LessonAnimationSet> = {
  posture: [
    {
      kind: 'posture',
      variant: 'straight',
      title: '小松树坐直啦',
      caption: '背挺直、肩放松，坐得像小松树一样稳，手指才会更听话。',
    },
    {
      kind: 'posture',
      variant: 'three-ones',
      title: '坐姿“三个一”',
      caption: '一臂远、一拳宽、双脚一平——跟着亮起来的小标签逐项检查。',
    },
    {
      kind: 'hand-arch',
      title: '小拱桥手型',
      caption: '掌心像握着一个看不见的小鸡蛋，指尖轻轻落在基准键上。',
    },
    {
      kind: 'posture',
      variant: 'compare',
      title: '好坐姿 VS 小陷阱',
      caption: '坐直的小松树 ✓，趴桌歪坐 ✗——一眼看出哪种坐姿更舒服。',
    },
  ],
  'keyboard-map': [
    {
      kind: 'keyboard-map',
      variant: 'path',
      title: '键盘地图大探险',
      caption: '数字排、上排、基准排、下排——亮起来的就是键盘的四条小路。',
    },
    {
      kind: 'keyboard-map',
      variant: 'bumps',
      title: 'F 和 J 的小凸起',
      caption: '左右食指摸到小凸起，就找到基准键的家啦。',
    },
    {
      kind: 'keyboard-map',
      variant: 'zones',
      title: '左右手分地盘',
      caption: '左手管左半边，右手管右半边，两个大拇指一起管空格。',
    },
    {
      kind: 'home-row',
      variant: 'homes',
      title: '把手放回基准键',
      caption: '先摆好 A S D F / J K L ;，不用低头也能摸到自己的家。',
    },
  ],
  'home-base': [
    {
      kind: 'home-row',
      variant: 'homes',
      title: '八个温暖的小家',
      caption: 'A S D F 住左手，J K L ; 住右手，一根手指一个家。',
    },
    {
      kind: 'home-row',
      variant: 'assign',
      title: '一根手指，一个家',
      caption: '看！每根手指都有自己的专属按键，从左到右排排坐。',
    },
    {
      kind: 'home-row',
      variant: 'tap',
      title: '轻轻放，快快摸',
      caption: '指尖像小锤子一样轻轻弹一下，敲完马上留在自己的家。',
    },
    {
      kind: 'home-row',
      variant: 'pinky',
      title: '小指和无名指不偷懒',
      caption: 'A、S、L、; 交给小指和无名指自己完成，别请食指来代劳。',
    },
  ],
  'home-flow': [
    {
      kind: 'home-flow',
      variant: 'neighbors',
      title: 'G 和 H 的小邻居',
      caption: '左食指从 F 伸到 G，右食指从 J 伸到 H，敲完马上回家。',
    },
    {
      kind: 'home-flow',
      variant: 'return',
      title: '回位小魔术',
      caption: '基准键像一块小磁铁，敲完别的键，手指就被“吸”回 F 和 J。',
    },
    {
      kind: 'home-flow',
      variant: 'slow',
      title: '慢动作：敲—回',
      caption: '① 从基准键出发 ② 轻敲目标键 ③ 马上回位，跟着节拍慢慢做。',
    },
    {
      kind: 'home-flow',
      variant: 'no-steal',
      title: '别停在别人的家',
      caption: '敲完 G 还停在 G 上，下一次就会慢半拍——记得回 F！',
    },
  ],
  'top-row': [
    {
      kind: 'reach-row',
      direction: 'up',
      variant: 'intro',
      title: '云朵列车到上排',
      caption: 'Q W E R T 归左手，Y U I O P 归右手，从基准键向上出发。',
    },
    {
      kind: 'reach-row',
      direction: 'up',
      variant: 'map',
      title: '上排手指分工表',
      caption: '同一列向上伸：Q-A、W-S、E-D，食指负责 R T 和 Y U。',
    },
    {
      kind: 'reach-row',
      direction: 'up',
      variant: 'stretch',
      title: '向上伸，不抬掌',
      caption: '左食指 F→R→F，右食指 J→U→J，只动一根手指，手掌稳稳的。',
    },
    {
      kind: 'reach-row',
      direction: 'up',
      variant: 'return',
      title: '敲完就回位',
      caption: '上排离得远，敲一下马上像弹簧一样缩回基准键。',
    },
  ],
  'bottom-row': [
    {
      kind: 'reach-row',
      direction: 'down',
      variant: 'intro',
      title: '海底的字母珍珠',
      caption: 'Z X C V B N M 住在下排，从基准键向下探一探。',
    },
    {
      kind: 'reach-row',
      direction: 'down',
      variant: 'map',
      title: '下排手指分工表',
      caption: 'Z-X-C 归左小指、无名指、中指，V B 归左食指，N M 归右食指。',
    },
    {
      kind: 'reach-row',
      direction: 'down',
      variant: 'stretch',
      title: '向下探，像小潜艇',
      caption: '左食指 F→V→F，右食指 J→N→J，手腕保持稳定不塌下去。',
    },
    {
      kind: 'reach-row',
      direction: 'down',
      variant: 'return',
      title: '敲完马上回家',
      caption: '下排敲完不要停在那里，马上回到 F 和 J 的家。',
    },
  ],
  'numbers-symbols': [
    {
      kind: 'number-row',
      variant: 'homes',
      title: '数字键的座位表',
      caption: '左手管 1 2 3 4 5，右手管 6 7 8 9 0。',
    },
    {
      kind: 'number-row',
      variant: 'assign',
      title: '数字键手指分工',
      caption: '4、5 都归左食指，6、7 都归右食指，其余数字一根手指管一个。',
    },
    {
      kind: 'shift-pair',
      variant: 'cooperate',
      title: 'Shift 魔法搭档',
      caption: '一只手的小指按住 Shift，另一只手敲键，符号就变出来啦！',
    },
    {
      kind: 'shift-pair',
      variant: 'opposite',
      title: 'Shift 不能一只手全包',
      caption: '左手敲键右手按 Shift，右手敲键左手按 Shift——两只手合作才不打架。',
    },
  ],
  'words-sprint': [
    {
      kind: 'space-rhythm',
      variant: 'beat',
      title: '小火箭的节奏',
      caption: '字母像小火车的轮子一样均匀滚动，不忽快也不忽慢。',
    },
    {
      kind: 'space-rhythm',
      variant: 'space',
      title: '大拇指按空格',
      caption: '打完一个单词，用大拇指轻轻点一下空格，再回到基准键。',
    },
    {
      kind: 'space-rhythm',
      variant: 'eyes-ahead',
      title: '眼睛快半步',
      caption: '手指敲着当前字母，眼睛已经看向下一个字母啦。',
    },
    {
      kind: 'space-rhythm',
      variant: 'fuel',
      title: '别让小火箭漏油',
      caption: '不用食指按空格、不猛敲空格、不低头找键，准确率才稳。',
    },
  ],
  'pinyin-poet': [
    {
      kind: 'pinyin-compose',
      variant: 'intro',
      title: '汉字是怎么敲出来的？',
      caption: '敲出拼音 → 输入法列出候选字 → 按空格或数字键确认。',
    },
    {
      kind: 'pinyin-compose',
      variant: 'steps',
      title: '拼音输入三步口诀',
      caption: '① 想拼音 ② 敲字母 ③ 看候选按空格，汉字就跳到屏幕上。',
    },
    {
      kind: 'pinyin-compose',
      variant: 'candidate',
      title: '眼睛留在候选框',
      caption: '手指从基准键出发，眼睛盯着候选词，选好再敲下一个词。',
    },
    {
      kind: 'pinyin-compose',
      variant: 'fix',
      title: '遇到小问题别着急',
      caption: '候选不对用数字键换，拼音打错按退格删掉重新敲。',
    },
  ],
  'blind-typing': [
    {
      kind: 'blind-focus',
      variant: 'castle',
      title: '盲打小城堡的考验',
      caption: '眼睛看屏幕，手指靠基准键和触感找路，键盘上的字慢慢藏起来。',
    },
    {
      kind: 'blind-focus',
      variant: 'helpers',
      title: '盲打的三个好帮手',
      caption: 'F、J 小凸起 + 敲完回位 + 固定分工，就是盲打的秘密武器。',
    },
    {
      kind: 'pace-ladder',
      title: '慢 → 稳 → 快',
      caption: '先在慢速里敲对，再稳稳连对几次，最后只比刚才快一点点。',
    },
    {
      kind: 'blind-focus',
      variant: 'no-cheat',
      title: '不做“假盲打”',
      caption: '不闭眼乱猜、不省略回位——摸一摸 F 和 J，确认手指在家。',
    },
  ],
};

export const FALLBACK_SLIDE_ANIMATION: SlideAnimationSpec = {
  kind: 'finger-tap',
  title: '手指轻敲练习',
  caption: '看看是哪根手指来敲门，敲完记得回到基准键。',
};

export function getSlideAnimation(lessonId: string, slideIndex: number): SlideAnimationSpec {
  const set = SLIDE_ANIMATIONS[lessonId];
  if (!set) return FALLBACK_SLIDE_ANIMATION;
  const index = Math.max(0, Math.min(set.length - 1, slideIndex));
  return set[index] ?? FALLBACK_SLIDE_ANIMATION;
}
