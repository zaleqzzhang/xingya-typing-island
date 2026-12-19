import { LESSON_NARRATION_TIMINGS, getLessonNarrationTranscript } from './slideNarrations';

export const NARRATION_TRANSCRIPTS: Record<string, string> = {
  'welcome.m4a':
    '你好呀，我是星星老师。欢迎来到星芽打字岛！在这里，每一次认真敲击，都会变成一颗闪亮的小星星。准备好了吗？我们一起出发吧！',
  'teacher-greeting.m4a':
    '嗨，小朋友！我是星星老师。今天想聊点什么？是坐姿、手指分工，还是怎样打得更快更准呢？点一下话筒，说给我听吧。',
  'practice-intro.m4a':
    '准备好啦！眼睛看屏幕，手指轻轻放回基准键。不用着急，先打准，再打快。加油！',
  'feedback-great.m4a': '太棒了！你的手指越来越听话啦。',
  'feedback-try.m4a': '没关系，慢慢来。先找准键，再轻轻敲下去。',
  'quiz-correct.m4a': '答对啦！',
  'quiz-wrong.m4a': '再想一想，你可以的。',
  'result-three.m4a': '哇，三颗星！又快又准，太了不起了！',
  'result-two.m4a': '真不错！再练一次，离三颗星只差一点点。',
  'result-one.m4a': '完成就是进步！保持准确，下次一定会更好。',
};

export const NARRATION_DURATIONS: Record<string, number> = {
  'welcome.m4a': 17,
  'teacher-greeting.m4a': 14,
  'practice-intro.m4a': 9,
  'feedback-great.m4a': 5,
  'feedback-try.m4a': 6,
  'quiz-correct.m4a': 2,
  'quiz-wrong.m4a': 4,
  'result-three.m4a': 7,
  'result-two.m4a': 5,
  'result-one.m4a': 5,
};

// 整课讲解由 4 段逐页讲解拼成，文稿与时长随逐页音频一起生成。
for (const [file, timing] of Object.entries(LESSON_NARRATION_TIMINGS)) {
  NARRATION_TRANSCRIPTS[file] = getLessonNarrationTranscript(file);
  NARRATION_DURATIONS[file] = Math.round(timing.duration);
}
