import timings from './slideNarrationTimings.json';

export interface SlideNarration {
  file: string;
  text: string;
  duration: number;
}

export interface LessonNarrationTiming {
  duration: number;
  starts: number[];
  slides: string[];
}

export const LESSON_SLIDE_NARRATION_FILES: Record<string, string[]> = {
  posture: ['slide-posture-1.m4a', 'slide-posture-2.m4a', 'slide-posture-3.m4a', 'slide-posture-4.m4a'],
  'keyboard-map': [
    'slide-keyboard-map-1.m4a',
    'slide-keyboard-map-2.m4a',
    'slide-keyboard-map-3.m4a',
    'slide-keyboard-map-4.m4a',
  ],
  'home-base': [
    'slide-home-base-1.m4a',
    'slide-home-base-2.m4a',
    'slide-home-base-3.m4a',
    'slide-home-base-4.m4a',
  ],
  'home-flow': [
    'slide-home-flow-1.m4a',
    'slide-home-flow-2.m4a',
    'slide-home-flow-3.m4a',
    'slide-home-flow-4.m4a',
  ],
  'top-row': ['slide-top-row-1.m4a', 'slide-top-row-2.m4a', 'slide-top-row-3.m4a', 'slide-top-row-4.m4a'],
  'bottom-row': [
    'slide-bottom-row-1.m4a',
    'slide-bottom-row-2.m4a',
    'slide-bottom-row-3.m4a',
    'slide-bottom-row-4.m4a',
  ],
  'numbers-symbols': [
    'slide-numbers-symbols-1.m4a',
    'slide-numbers-symbols-2.m4a',
    'slide-numbers-symbols-3.m4a',
    'slide-numbers-symbols-4.m4a',
  ],
  'words-sprint': [
    'slide-words-sprint-1.m4a',
    'slide-words-sprint-2.m4a',
    'slide-words-sprint-3.m4a',
    'slide-words-sprint-4.m4a',
  ],
  'pinyin-poet': [
    'slide-pinyin-poet-1.m4a',
    'slide-pinyin-poet-2.m4a',
    'slide-pinyin-poet-3.m4a',
    'slide-pinyin-poet-4.m4a',
  ],
  'blind-typing': [
    'slide-blind-typing-1.m4a',
    'slide-blind-typing-2.m4a',
    'slide-blind-typing-3.m4a',
    'slide-blind-typing-4.m4a',
  ],
};

export const SLIDE_NARRATION_TEXTS: Record<string, string> = {
  'slide-posture-1.m4a':
    '欢迎来到坐姿与手型课！先看这位小朋友：背挺直，肩膀放松，双脚稳稳放好。坐得像小松树一样直，手指才会更听话。',
  'slide-posture-2.m4a':
    '坐姿有三个一。眼睛离屏幕大约一臂远；胸口离桌沿大约一拳；双脚平放在地面，这就是一平。跟着动画里的亮点，一项一项检查吧。',
  'slide-posture-3.m4a':
    '小手要变成一座轻轻的小拱桥。掌心像握着一个看不见的小鸡蛋，手指自然弯曲，指尖轻轻落在 A S D F、J K L 分号上。',
  'slide-posture-4.m4a':
    '看看这两个坐姿：左边坐得直直的是小松树，右边趴在桌子上的是小懒虫。坐直了，眼睛看得清，肩膀也不酸。我们都要做小松树哦。',
  'slide-keyboard-map-1.m4a':
    '键盘其实是一张有规律的地图。上面是数字排，往下是上排，中间是基准排，最下面是下排。记住这四条小路，找键就容易多啦。',
  'slide-keyboard-map-2.m4a':
    '现在把左右食指放到 F 和 J 上，摸一摸，你会摸到两条小凸起。它们就像键盘上的小路灯，闭上眼睛也能找到基准键。',
  'slide-keyboard-map-3.m4a':
    '以 G 和 H 的中间为界，左手负责左半边，右手负责右半边。两个大拇指一起管空格键。哪边归哪只手，看动画就明白啦。',
  'slide-keyboard-map-4.m4a':
    '认识键盘，不用死记硬背。先把左手四指放在 A S D F，右手四指放在 J K L 分号，再用手指去感受每个键的距离。',
  'slide-home-base-1.m4a':
    '欢迎来到基准键大本营！A S D F 是左手四根手指的小家，J K L 分号是右手四根手指的小家。八根手指，八个温暖的小家。',
  'slide-home-base-2.m4a':
    '一根手指，一个家。左手从左到右：小指 A，无名指 S，中指 D，食指 F。右手从左到右：食指 J，中指 K，无名指 L，小指分号。',
  'slide-home-base-3.m4a':
    '把八根手指轻轻搭在基准键上，手掌中间留出一个小拱门。指尖像小锤子一样轻轻弹一下，敲完马上回到自己的家。',
  'slide-home-base-4.m4a':
    '小指和无名指最会偷懒。看，A、S、L 和分号亮起来了，这些键要请它们自己来敲，别总是让食指帮忙哦。',
  'slide-home-flow-1.m4a':
    'G 和 H 住在 F 和 J 的中间。看，左手食指从 F 向右伸，敲一下 G，再回到 F；右手食指从 J 向左伸，敲一下 H，再回到 J。',
  'slide-home-flow-2.m4a':
    '敲完键，手指要去哪里呢？答案是回家！基准键像一块小磁铁，敲完别的键，手指就被吸回 F 和 J，下一次出发就不会迷路。',
  'slide-home-flow-3.m4a':
    '跟着节拍，慢动作练一次。第一步，从基准键出发；第二步，轻轻敲一下目标键；第三步，马上回到 F 和 J。敲，回；敲，回。',
  'slide-home-flow-4.m4a':
    '敲完 G，如果手指停在 G 上，下一次敲 F 就会慢半拍。看，动画里提醒我们：别停在别人的家。敲完马上回位，才是真本事。',
  'slide-top-row-1.m4a':
    '云朵列车开进上排站啦！上排字母从左到右是 Q W E R T Y U I O P。左手负责 Q W E R T，右手负责 Y U I O P。',
  'slide-top-row-2.m4a':
    '每一根手指只管自己那一列。Q 对 A，W 对 S，E 对 D；食指最灵活，左手食指管 R 和 T，右手食指管 Y 和 U。',
  'slide-top-row-3.m4a':
    '敲上排键，手掌不要整个抬起来。看，左手食指从 F 向上伸到 R，敲一下回到 F；右手食指从 J 向上伸到 U，敲一下回到 J。',
  'slide-top-row-4.m4a':
    '上排离基准键最远，敲完更要记得回家。像弹簧一样，敲一下，马上缩回 F 和 J。向上伸，敲一下，马上回位，你学会了吗？',
  'slide-bottom-row-1.m4a':
    '小潜艇下潜啦！下排字母是 Z X C V B N M，旁边还有逗号、句号和斜杠。左手管左边，右手管右边，一起向下探一探。',
  'slide-bottom-row-2.m4a':
    '下排也有自己的分工：左小指管 Z，左无名指管 X，左中指管 C，左食指管 V 和 B，右食指管 N 和 M。',
  'slide-bottom-row-3.m4a':
    '向下伸的时候，手腕要保持稳定，别跟着往下塌。看，左手食指从 F 向下敲 V，再回 F；右手食指从 J 向下敲 N，再回 J。',
  'slide-bottom-row-4.m4a':
    '敲到下排的字母珍珠以后，千万别停在那里。马上回到 F 和 J 的家，手背像小拱桥一样稳稳的，下一次出发才会又快又准。',
  'slide-numbers-symbols-1.m4a':
    '数字魔法塔到啦！数字键 1 2 3 4 5 归左手，6 7 8 9 0 归右手。左边亮起来的时候是左手，右边亮起来的时候是右手。',
  'slide-numbers-symbols-2.m4a':
    '数字键的手指分工是：1 左小指，2 左无名指，3 左中指，4 和 5 左食指；6 和 7 右食指，8 右中指，9 右无名指，0 右小指。',
  'slide-numbers-symbols-3.m4a':
    '数字键上面还藏着符号，要请 Shift 来当魔法搭档。看：右小指按住 Shift，左小指敲 1，变成感叹号；右小指按住 Shift，左无名指敲 2，变成艾特符号；右手敲斜杠的时候，就请左小指按住 Shift，变成问号。',
  'slide-numbers-symbols-4.m4a':
    '记住，Shift 不能一只手全包。左手敲键，右手小指按 Shift；右手敲键，左手小指按 Shift。两只手合作，手指才不会打结。打完符号，记得马上松开 Shift 哦。',
  'slide-words-sprint-1.m4a':
    '小火箭的燃料，是稳稳的节奏。看，cat、dog、sun 三个单词跟着拍子，一下一下均匀地向前走。不忽快，也不忽慢。',
  'slide-words-sprint-2.m4a':
    '打完一个单词，用大拇指轻轻按一下空格。看，敲完 cat，大拇指轻点空格，再接着敲 dog。按一下就松开，不要一直压着。',
  'slide-words-sprint-3.m4a':
    '敲键盘的时候，眼睛要比手指快半步。手指正在敲当前这个字母，眼睛已经看向下一个字母了。这样手指就不用停下来找方向。',
  'slide-words-sprint-4.m4a':
    '这些小习惯会让小火箭漏油：用食指按空格，连续猛敲空格，为了快而低头找键。避开它们，用大拇指轻点一次空格，准确率才会稳稳的。',
  'slide-pinyin-poet-1.m4a':
    '汉字是怎么敲出来的呢？看，先敲出拼音 chun，输入法会列出候选字，再按一下空格，春字就跳到屏幕上啦。',
  'slide-pinyin-poet-2.m4a':
    '记住拼音输入三步口诀：第一步，想好拼音；第二步，用正确指法敲字母；第三步，看候选框，按空格或数字键选词。',
  'slide-pinyin-poet-3.m4a':
    '打拼音的时候，手指从基准键出发，眼睛要留在候选框上。看，候选词亮起来了，找到想要的词，再按空格或数字键确认。',
  'slide-pinyin-poet-4.m4a':
    '遇到小问题别着急。候选词不对，就按对应的数字键换一个；拼音打错了，就按退格键删掉，再重新敲。多读多拼，你也能像小诗人一样。',
  'slide-blind-typing-1.m4a':
    '欢迎来到盲打小城堡！真正的盲打，不是闭上眼睛乱猜。看，眼睛看着屏幕，键盘上的字母慢慢藏起来，手指靠 F 和 J 的小凸起找到路。',
  'slide-blind-typing-2.m4a':
    '盲打有三个好帮手：第一，摸一摸 F 和 J 的小凸起；第二，敲完就回位；第三，固定手指分工。有它们帮忙，不看键盘也能敲对。',
  'slide-blind-typing-3.m4a':
    '提速有一个三步法：慢、稳、快。先用很慢的速度，把每个键都敲对；再连续几次保持准确；最后每次只比刚才快一点点。',
  'slide-blind-typing-4.m4a':
    '别让假盲打骗了自己。闭着眼睛乱猜可不行；不确定的时候，轻轻摸一摸 F 和 J，确认手指在家。不省略回位，准确第一，速度自然会来。',
};

export const SLIDE_NARRATION_TIMINGS: Record<string, number> = timings.clips;

export const LESSON_NARRATION_TIMINGS: Record<string, LessonNarrationTiming> = timings.lessons;

export function getSlideNarration(lessonId: string, slideIndex: number): SlideNarration {
  const files = LESSON_SLIDE_NARRATION_FILES[lessonId] ?? [];
  const safeIndex = Math.max(0, Math.min(files.length - 1, slideIndex));
  const file = files[safeIndex] ?? '';
  return {
    file,
    text: SLIDE_NARRATION_TEXTS[file] ?? '',
    duration: SLIDE_NARRATION_TIMINGS[file] ?? 0,
  };
}

export function getLessonNarrationTranscript(lessonAudioFile: string): string {
  const timing = LESSON_NARRATION_TIMINGS[lessonAudioFile];
  if (!timing) return '';
  return timing.slides
    .map((file) => SLIDE_NARRATION_TEXTS[file] ?? '')
    .filter(Boolean)
    .join(' ');
}

/**
 * Map the full-lesson narration time to the knowledge card being explained.
 * A tiny lead lets the card switch just before each segment starts speaking.
 */
export function slideIndexAtNarrationTime(lessonAudioFile: string, time: number): number {
  const timing = LESSON_NARRATION_TIMINGS[lessonAudioFile];
  if (!timing || timing.starts.length === 0) return 0;
  let index = 0;
  for (let cursor = 0; cursor < timing.starts.length; cursor += 1) {
    if (time + 0.08 >= timing.starts[cursor]) index = cursor;
    else break;
  }
  return Math.max(0, Math.min(timing.slides.length - 1, index));
}
