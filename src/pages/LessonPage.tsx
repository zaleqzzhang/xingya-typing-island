import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Gamepad2,
  Lightbulb,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useApp, type LessonCompletionResult } from '../context/AppContext';
import { LESSON_MAP, LESSONS } from '../data/lessons';
import { PRACTICE_MODE_MAP } from '../data/practice';
import { NARRATION_DURATIONS, NARRATION_TRANSCRIPTS } from '../data/narration';
import { getSlideNarration, slideIndexAtNarrationTime } from '../data/slideNarrations';
import { assetUrl, playNarration, playSound, stopNarration } from '../lib/audio';
import { SHIFTED_MAP, fingerOfBaseKey } from '../lib/fingers';
import { keyFromKeyboardEventLike } from '../lib/keyboardInput';
import { Confetti } from '../components/Confetti';
import { FingerBadge, Keyboard } from '../components/Keyboard';
import { MagicAnimation } from '../components/MagicAnimation';
import { NarrationButton } from '../components/NarrationButton';
import { Stars } from '../components/Stars';

type Stage = 'slides' | 'quiz' | 'complete';

export function LessonPage({ lessonId }: { lessonId: string }) {
  const { progress, completeLesson } = useApp();
  const lesson = LESSON_MAP[lessonId];
  const [stage, setStage] = useState<Stage>('slides');
  const [slideIndex, setSlideIndex] = useState(0);
  const [demoKey, setDemoKey] = useState(lesson?.focusKeys[0] ?? 'f');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [completionResult, setCompletionResult] = useState<LessonCompletionResult | null>(null);
  const [completionScore, setCompletionScore] = useState(0);
  const [assistantExpanded, setAssistantExpanded] = useState(false);
  const [slideNarrationPlaying, setSlideNarrationPlaying] = useState(false);
  const [slideNarrationProgress, setSlideNarrationProgress] = useState(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [fullNarrationPlaying, setFullNarrationPlaying] = useState(false);
  const [replayToken, setReplayToken] = useState(0);
  const slideIndexRef = useRef(0);
  const fullNarrationRef = useRef(false);
  const stageRef = useRef<Stage>('slides');

  useEffect(() => {
    setStage('slides');
    stageRef.current = 'slides';
    setSlideIndex(0);
    slideIndexRef.current = 0;
    fullNarrationRef.current = false;
    setSlideNarrationPlaying(false);
    setSlideNarrationProgress(0);
    setFullNarrationPlaying(false);
    setReplayToken(0);
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setCorrectCount(0);
    setCompletionResult(null);
    setCompletionScore(0);
    setAssistantExpanded(false);
    if (!lesson) return;
    setDemoKey(lesson.slides[0]?.focusKeys?.[0] ?? lesson.focusKeys[0] ?? 'f');
    let timer = 0;
    if (progress.settings.narration) {
      const firstNarration = getSlideNarration(lesson.id, 0);
      timer = window.setTimeout(() => {
        if (slideIndexRef.current !== 0 || fullNarrationRef.current) return;
        setSlideNarrationPlaying(true);
        setSlideNarrationProgress(0);
        playNarration(firstNarration.file, {
          onStart: () => setSlideNarrationPlaying(true),
          onTimeUpdate: (currentTime) => {
            if (firstNarration.duration > 0) {
              setSlideNarrationProgress(Math.max(0, Math.min(1, currentTime / firstNarration.duration)));
            }
          },
          onEnd: () => {
            setSlideNarrationPlaying(false);
            setSlideNarrationProgress(0);
          },
          onError: () => {
            setSlideNarrationPlaying(false);
            setSlideNarrationProgress(0);
          },
        });
      }, 420);
    }
    return () => {
      window.clearTimeout(timer);
      stopNarration();
    };
    // Only reset when the lesson changes. Narration preference is read at entry time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  useEffect(() => {
    if (!assistantExpanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAssistantExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [assistantExpanded]);

  useEffect(() => {
    if (!lesson || stage !== 'slides') {
      setPressedKey(null);
      return;
    }
    const isEditableTarget = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      return Boolean(
        element && (['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) || element.isContentEditable),
      );
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      const raw = keyFromKeyboardEventLike(event);
      if (!raw) return;
      const key = SHIFTED_MAP[raw] ?? raw;
      event.preventDefault();
      setPressedKey(key);
      setDemoKey(key === ' ' ? 'space' : key);
      playSound('click', progress.settings.sound);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const raw = keyFromKeyboardEventLike(event);
      if (!raw) return;
      const key = SHIFTED_MAP[raw] ?? raw;
      setPressedKey((current) => (current === key ? null : current));
    };
    const onBlur = () => setPressedKey(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [lesson, stage, progress.settings.sound]);

  const nextLesson = useMemo(() => {
    if (!lesson) return undefined;
    return LESSONS.find((item) => item.order === lesson.order + 1);
  }, [lesson]);

  if (!lesson) {
    return (
      <div className="empty-state page-enter">
        <span className="empty-state-emoji">🧭</span>
        <h1>没有找到这节课</h1>
        <p>它可能藏在另一座岛上，先回打字课堂看看吧。</p>
        <a className="btn btn-primary" href="#/academy">
          <ArrowLeft size={17} /> 返回打字课堂
        </a>
      </div>
    );
  }

  const currentSlide = lesson.slides[slideIndex];
  const currentQuestion = lesson.quiz[questionIndex];
  const isLastSlide = slideIndex === lesson.slides.length - 1;
  const isLastQuestion = questionIndex === lesson.quiz.length - 1;
  const demoChar = demoKey === 'space' ? ' ' : demoKey;
  const transcript = NARRATION_TRANSCRIPTS[lesson.audio] ?? lesson.mascotLine;
  const practiceMode = PRACTICE_MODE_MAP[lesson.practiceMode];

  const startSlideNarration = (index: number) => {
    const narration = getSlideNarration(lesson.id, index);
    if (!narration.file) return;
    setSlideNarrationPlaying(true);
    setSlideNarrationProgress(0);
    playNarration(narration.file, {
      onStart: () => setSlideNarrationPlaying(true),
      onTimeUpdate: (currentTime) => {
        if (narration.duration > 0) {
          setSlideNarrationProgress(Math.max(0, Math.min(1, currentTime / narration.duration)));
        }
      },
      onEnd: () => {
        setSlideNarrationPlaying(false);
        setSlideNarrationProgress(0);
      },
      onError: () => {
        setSlideNarrationPlaying(false);
        setSlideNarrationProgress(0);
      },
    });
  };

  const goToSlide = (
    index: number,
    options: { keepAudio?: boolean; fromFullNarration?: boolean } = {},
  ) => {
    if (!options.keepAudio) stopNarration();
    if (!options.keepAudio) setSlideNarrationProgress(0);
    const nextIndex = Math.max(0, Math.min(lesson.slides.length - 1, index));
    slideIndexRef.current = nextIndex;
    setSlideIndex(nextIndex);
    setDemoKey(lesson.slides[nextIndex]?.focusKeys?.[0] ?? lesson.focusKeys[0] ?? 'f');
    if (!options.keepAudio) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (!options.fromFullNarration && progress.settings.narration) {
        startSlideNarration(nextIndex);
      }
    }
  };

  const toggleSlideNarration = () => {
    if (slideNarrationPlaying) {
      stopNarration();
      setSlideNarrationPlaying(false);
      setSlideNarrationProgress(0);
      return;
    }
    setReplayToken((token) => token + 1);
    startSlideNarration(slideIndexRef.current);
  };

  const replaySlide = () => {
    if (!progress.settings.narration && !slideNarrationPlaying) return;
    setReplayToken((token) => token + 1);
    startSlideNarration(slideIndexRef.current);
  };

  const handleOnScreenKeyClick = (key: string) => {
    const base = key === ' ' ? ' ' : key.toLowerCase();
    setDemoKey(base === ' ' ? 'space' : base);
    setPressedKey(base);
    window.setTimeout(() => {
      setPressedKey((current) => (current === base ? null : current));
    }, 160);
    playSound('click', progress.settings.sound);
  };

  const handleFullNarrationPlaying = (playing: boolean) => {
    fullNarrationRef.current = playing;
    setFullNarrationPlaying(playing);
    if (playing) {
      setSlideNarrationPlaying(false);
      setSlideNarrationProgress(0);
    }
  };

  const handleFullNarrationTime = (currentTime: number) => {
    if (!fullNarrationRef.current || stageRef.current !== 'slides') return;
    const targetIndex = slideIndexAtNarrationTime(lesson.audio, currentTime);
    if (targetIndex !== slideIndexRef.current) {
      goToSlide(targetIndex, { keepAudio: true, fromFullNarration: true });
    }
  };

  const startQuiz = () => {
    stopNarration();
    fullNarrationRef.current = false;
    setFullNarrationPlaying(false);
    setSlideNarrationPlaying(false);
    setSlideNarrationProgress(0);
    setAssistantExpanded(false);
    setStage('quiz');
    stageRef.current = 'quiz';
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setCorrectCount(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const chooseAnswer = (optionIndex: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(optionIndex);
    const isCorrect = optionIndex === currentQuestion.answer;
    if (isCorrect) setCorrectCount((count) => count + 1);
    playSound(isCorrect ? 'correct' : 'wrong', progress.settings.sound);
    if (progress.settings.narration) {
      playNarration(isCorrect ? 'quiz-correct.m4a' : 'quiz-wrong.m4a');
    }
  };

  const nextQuestion = () => {
    stopNarration();
    if (!isLastQuestion) {
      setQuestionIndex((index) => index + 1);
      setSelectedAnswer(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const score = Math.round((correctCount / lesson.quiz.length) * 100);
    const result = completeLesson(lesson.id, score);
    setCompletionScore(score);
    setCompletionResult(result);
    setStage('complete');
    stageRef.current = 'complete';
    playSound('complete', progress.settings.sound);
    if (result.firstTime) {
      window.setTimeout(() => {
        if (progress.settings.narration) {
          playNarration(score === 100 ? 'feedback-great.m4a' : 'result-two.m4a');
        }
      }, 320);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const retryQuiz = () => {
    stopNarration();
    setStage('quiz');
    stageRef.current = 'quiz';
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setCorrectCount(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (stage === 'complete') {
    const quizStars = completionScore === 100 ? 3 : completionScore >= 67 ? 2 : 1;
    const nextTarget = nextLesson ? `#/academy/${nextLesson.id}` : '#/practice';
    return (
      <div className="lesson-complete page-enter">
        <Confetti count={48} />
        <div className="lesson-complete-card">
          <div className="lesson-complete-art">
            <img src={assetUrl('media/celebration.webp')} alt="星芽开心地庆祝" />
            <div className="complete-stars">
              <Stars count={quizStars} size={34} />
            </div>
          </div>
          <span className="page-kicker">
            <Sparkles size={15} /> {completionResult?.firstTime ? 'NEW LESSON COMPLETE' : 'REVIEW COMPLETE'}
          </span>
          <h1>{completionResult?.firstTime ? '太棒了，又点亮一颗新星星！' : '复习完成，记忆更牢固啦！'}</h1>
          <p className="complete-subtitle">
            《{lesson.title}》{completionResult?.firstTime ? '已经收进你的知识宝库。' : '你又认真巩固了一遍。'}
            小问答答对 {Math.round((completionScore / 100) * lesson.quiz.length)} / {lesson.quiz.length} 题。
          </p>

          <div className="complete-reward-row">
            <div>
              <span className="reward-icon coral">
                <Zap size={20} fill="currentColor" />
              </span>
              <strong>{completionResult?.xpGained ? `+${completionResult.xpGained} XP` : '已复习'}</strong>
              <small>学习经验</small>
            </div>
            <div>
              <span className="reward-icon amber">
                <Star size={20} fill="currentColor" />
              </span>
              <strong>{completionResult?.starsGained ? `+${completionResult.starsGained} 颗星` : '保持热爱'}</strong>
              <small>知识星星</small>
            </div>
            <div>
              <span className="reward-icon mint">
                <Target size={20} />
              </span>
              <strong>{completionScore} 分</strong>
              <small>问答得分</small>
            </div>
          </div>

          {completionResult && completionResult.newBadges.length > 0 && (
            <div className="new-badges-panel">
              <span>🎉 解锁新徽章</span>
              <div>
                {completionResult.newBadges.map((badge) => (
                  <div className="new-badge-item" key={badge.id} style={{ '--badge-color': badge.color } as CSSProperties}>
                    <i>{badge.emoji}</i>
                    <span>
                      <strong>{badge.title}</strong>
                      <small>{badge.description}</small>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="complete-actions">
            <a className="btn btn-primary btn-lg" href={`#/practice/${practiceMode.id}`}>
              <Gamepad2 size={18} />
              {lesson.practiceLabel}
            </a>
            {nextLesson ? (
              <a className="btn btn-white btn-lg" href={nextTarget}>
                下一课：{nextLesson.title}
                <ArrowRight size={18} />
              </a>
            ) : (
              <a className="btn btn-white btn-lg" href="#/practice">
                去闯关练习
                <ArrowRight size={18} />
              </a>
            )}
          </div>
          <div className="complete-secondary-actions">
            <button type="button" className="text-btn" onClick={retryQuiz}>
              <RotateCcw size={15} /> 再做一次小问答
            </button>
            <a className="text-btn" href="#/academy">
              <BookOpen size={15} /> 返回打字课堂
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lesson-page page-enter">
      <nav className="breadcrumbs" aria-label="面包屑">
        <a href="#/academy">打字课堂</a>
        <ChevronRight size={14} />
        <span>{lesson.unitTitle}</span>
        <ChevronRight size={14} />
        <strong>{lesson.title}</strong>
      </nav>

      <section className="lesson-hero">
        <div className="lesson-hero-copy">
          <span className="page-kicker">
            <BookOpen size={15} /> 第 {lesson.order} 课 · {lesson.unitTitle}
          </span>
          <h1>{lesson.title}</h1>
          <p className="lesson-hero-subtitle">{lesson.subtitle}</p>
          <p className="lesson-hero-desc">{lesson.description}</p>
          <div className="lesson-meta-row">
            <span>
              <Clock3 size={15} /> 约 {lesson.durationMin} 分钟
            </span>
            <span>
              <Zap size={15} /> 首次完成 +{lesson.xp} XP
            </span>
            <span>
              <Star size={15} /> +2 颗知识星
            </span>
            {progress.completedLessons.includes(lesson.id) && (
              <span className="done-meta">
                <CheckCircle2 size={15} /> 已学完
              </span>
            )}
          </div>
          <div className="lesson-objectives-list">
            {lesson.objectives.map((objective) => (
              <span key={objective}>
                <Check size={14} strokeWidth={3} /> {objective}
              </span>
            ))}
          </div>
        </div>
        <div className="lesson-hero-art">
          <img src={assetUrl(`media/${lesson.cover}`)} alt={`${lesson.title}课程插图`} />
          <div className="lesson-audio-card">
            <span className="lesson-audio-icon">
              <Play size={16} fill="currentColor" />
            </span>
            <div>
              <strong>星星老师原声讲解</strong>
              <small>
                {NARRATION_DURATIONS[lesson.audio] ?? Math.round(transcript.length / 4.2)} 秒 · 完整讲解 · 自动翻页
              </small>
            </div>
            <NarrationButton
              file={lesson.audio}
              text={transcript}
              label="听整课讲解"
              playingLabel="正在连播"
              variant="solid"
              rate={progress.settings.voiceRate}
              playing={fullNarrationPlaying}
              onPlayingChange={handleFullNarrationPlaying}
              onTimeUpdate={handleFullNarrationTime}
            />
          </div>
        </div>
      </section>

      {stage === 'slides' && (
        <>
          <section className="lesson-flow-bar" aria-label="课程环节">
            <div className="lesson-step-tabs">
              {lesson.slides.map((slide, index) => (
                <button
                  key={slide.kicker}
                  type="button"
                  className={`step-tab ${index === slideIndex ? 'is-current' : ''} ${index < slideIndex ? 'is-passed' : ''}`}
                  onClick={() => goToSlide(index)}
                >
                  <span>{index < slideIndex ? <Check size={14} strokeWidth={3} /> : index + 1}</span>
                  <small>{slide.kicker}</small>
                </button>
              ))}
              <div className="step-tab step-tab-quiz">
                <span>?</span>
                <small>小问答</small>
              </div>
            </div>

            <div className="lesson-progress-line">
              <span style={{ width: `${((slideIndex + 1) / (lesson.slides.length + 1)) * 100}%` }} />
            </div>
          </section>

          <div className="lesson-layout lesson-layout-assistant">
            <section className="magic-main-screen" aria-label="魔法小助手主屏">
              <header className="magic-main-head">
                <div className="magic-main-title">
                  <span className="section-kicker">MAGIC ASSISTANT · 主屏</span>
                  <h2>
                    <Sparkles size={20} /> 魔法小助手
                  </h2>
                  <p className="panel-subtitle">跟着动画听讲解 · 看手指 · 点键盘，边听边学</p>
                </div>
                <div className="panel-head-actions">
                  <span className="live-pill">
                    <i /> 实时提示
                  </span>
                  <button
                    type="button"
                    className="assistant-expand-btn"
                    onClick={() => setAssistantExpanded(true)}
                    aria-label="展开魔法小助手"
                    title="放大魔法小助手"
                  >
                    <Maximize2 size={15} /> 放大
                  </button>
                </div>
              </header>

              <div className="magic-main-slide">
                <div className="magic-main-slide-top">
                  <span className="slide-kicker">
                    <Sparkles size={15} /> {currentSlide.kicker}
                  </span>
                  <span className="magic-main-step-pill">
                    知识卡 {slideIndex + 1} / {lesson.slides.length}
                  </span>
                </div>
                <h3>{currentSlide.title}</h3>
                <p className="slide-body">{currentSlide.body}</p>

                {currentSlide.bullets && (
                  <ul className="slide-bullets magic-main-bullets">
                    {currentSlide.bullets.map((bullet, index) => (
                      <li key={bullet}>
                        <span className="bullet-number">{String(index + 1).padStart(2, '0')}</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {currentSlide.tip && (
                  <div className="slide-tip">
                    <span className="slide-tip-icon">
                      <Lightbulb size={19} />
                    </span>
                    <div>
                      <strong>星星老师的小提醒</strong>
                      <p>{currentSlide.tip}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="magic-main-studio">
                <div className="magic-main-col magic-main-anim">
                  <MagicAnimation
                    lessonId={lesson.id}
                    slideIndex={slideIndex}
                    demoKey={demoKey}
                    onSelectKey={setDemoKey}
                    size="theater"
                    narrationPlaying={slideNarrationPlaying}
                    narrationProgress={slideNarrationProgress}
                    onToggleNarration={toggleSlideNarration}
                    onReplay={replaySlide}
                    replayToken={replayToken}
                  />

                  <div className="magic-main-keys">
                    <div className="magic-main-keys-head">
                      <strong>指法提示键盘</strong>
                      <span className={`kb-hint ${pressedKey ? 'is-live' : ''}`}>
                        {pressedKey ? (
                          <>
                            按下 <b>{pressedKey === ' ' ? '空格' : pressedKey.toUpperCase()}</b> ·{' '}
                            {fingerOfBaseKey(pressedKey).label}
                          </>
                        ) : (
                          '点一点任意键，或用电脑键盘敲一敲'
                        )}
                      </span>
                    </div>

                    <Keyboard
                      highlightKey={demoChar}
                      pressedKey={pressedKey}
                      showLegend
                      compact
                      onKeyClick={handleOnScreenKeyClick}
                    />
                  </div>
                </div>

                <div className="magic-main-col magic-main-guide">
                  <FingerBadge char={demoChar} size="large" />

                  <div className="demo-key-picker">
                    <span>点一点，看看谁来敲：</span>
                    <div>
                      {(currentSlide.focusKeys ?? lesson.focusKeys).map((key) => {
                        const normalized = key === 'space' ? ' ' : key;
                        const finger = fingerOfBaseKey(normalized);
                        const active = demoKey === key;
                        return (
                          <button
                            type="button"
                            key={key}
                            className={`demo-key-btn ${active ? 'is-active' : ''}`}
                            style={{ '--chip-color': finger.color, '--chip-soft': finger.soft } as CSSProperties}
                            onClick={() => setDemoKey(key)}
                          >
                            {key === 'space' ? '空格' : key.toUpperCase()}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lesson-mascot-tip">
                    <img src={assetUrl('media/hero-mascot.webp')} alt="" />
                    <div>
                      <strong>星芽说</strong>
                      <p>{lesson.mascotLine}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="assistant-expand-cta"
                    onClick={() => setAssistantExpanded(true)}
                  >
                    <span className="assistant-expand-cta-icon">
                      <Maximize2 size={17} />
                    </span>
                    <span>
                      <strong>展开大屏，边听边学</strong>
                      <small>放大指法键盘，同时查看知识卡与老师原声</small>
                    </span>
                    <ArrowRight size={17} />
                  </button>
                </div>
              </div>

              <div className="lesson-stage-footer magic-main-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => goToSlide(slideIndex - 1)}
                  disabled={slideIndex === 0}
                >
                  <ArrowLeft size={17} /> 上一页
                </button>
                <span className="slide-counter">
                  {slideIndex + 1} / {lesson.slides.length}
                </span>
                {isLastSlide ? (
                  <button type="button" className="btn btn-primary btn-lg" onClick={startQuiz}>
                    去做小问答
                    <ArrowRight size={18} />
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => goToSlide(slideIndex + 1)}>
                    下一页
                    <ArrowRight size={17} />
                  </button>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {stage === 'quiz' && currentQuestion && (
        <section className="quiz-card">
          <div className="quiz-head">
            <div>
              <span className="page-kicker">
                <Target size={15} /> 知识小问答
              </span>
              <h2>看看这节课，你记住了多少？</h2>
            </div>
            <div className="quiz-progress-dots">
              {lesson.quiz.map((question, index) => (
                <span
                  key={question.id}
                  className={`${index === questionIndex ? 'is-current' : ''} ${index < questionIndex ? 'is-done' : ''}`}
                >
                  {index < questionIndex ? <Check size={13} strokeWidth={3} /> : index + 1}
                </span>
              ))}
            </div>
          </div>
          <div className="quiz-progress-line">
            <span style={{ width: `${((questionIndex + (selectedAnswer !== null ? 1 : 0)) / lesson.quiz.length) * 100}%` }} />
          </div>

          <div className="quiz-question">
            <span className="quiz-question-number">
              第 {questionIndex + 1} 题 / 共 {lesson.quiz.length} 题
            </span>
            <h3>{currentQuestion.prompt}</h3>
            <div className="quiz-options">
              {currentQuestion.options.map((option, optionIndex) => {
                const answered = selectedAnswer !== null;
                const isCorrect = optionIndex === currentQuestion.answer;
                const isSelected = selectedAnswer === optionIndex;
                const stateClass = !answered
                  ? ''
                  : isCorrect
                    ? 'is-correct'
                    : isSelected
                      ? 'is-wrong'
                      : 'is-dimmed';
                return (
                  <button
                    type="button"
                    key={option}
                    className={`quiz-option ${stateClass}`}
                    onClick={() => chooseAnswer(optionIndex)}
                    disabled={answered}
                  >
                    <span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span>
                    <span className="option-text">{option}</span>
                    <span className="option-result">
                      {answered && isCorrect && <CheckCircle2 size={21} />}
                      {answered && isSelected && !isCorrect && <X size={21} />}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedAnswer !== null && (
              <div className={`quiz-feedback ${selectedAnswer === currentQuestion.answer ? 'is-correct' : 'is-wrong'}`}>
                <span className="quiz-feedback-icon">
                  {selectedAnswer === currentQuestion.answer ? <CheckCircle2 size={24} /> : <Lightbulb size={24} />}
                </span>
                <div>
                  <strong>
                    {selectedAnswer === currentQuestion.answer ? '答对啦，真棒！' : '没关系，记住它就是进步！'}
                  </strong>
                  <p>{currentQuestion.explain}</p>
                </div>
              </div>
            )}
          </div>

          <div className="quiz-footer">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                stageRef.current = 'slides';
                setStage('slides');
              }}
            >
              <ArrowLeft size={17} /> 回去看看知识卡
            </button>
            <div className="quiz-footer-right">
              <span>已答对 {correctCount} 题</span>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={nextQuestion}
                disabled={selectedAnswer === null}
              >
                {isLastQuestion ? '完成本课' : '下一题'}
                {isLastQuestion ? <Trophy size={18} /> : <ArrowRight size={18} />}
              </button>
            </div>
          </div>
        </section>
      )}

      {stage === 'slides' &&
        assistantExpanded &&
        createPortal(
        <div
          className="magic-classroom"
          role="dialog"
          aria-modal="true"
          aria-label={`${lesson.title} · 魔法小助手大屏学习`}
        >
          <div className="magic-classroom-shell">
            <header className="magic-classroom-head">
              <div className="magic-classroom-title">
                <span className="magic-classroom-mark">
                  <Sparkles size={22} />
                </span>
                <div>
                  <span className="section-kicker">MAGIC LEARNING MODE</span>
                  <h2>魔法小助手 · 边听边学</h2>
                  <p>
                    {lesson.title} · {currentSlide.kicker}
                  </p>
                </div>
              </div>
              <div className="magic-classroom-actions">
                <span className="magic-page-pill">
                  知识卡 {slideIndex + 1}/{lesson.slides.length}
                </span>
                <NarrationButton
                  file={lesson.audio}
                  text={transcript}
                  label="听整课讲解"
                  playingLabel="正在连播"
                  variant="solid"
                  rate={progress.settings.voiceRate}
                  playing={fullNarrationPlaying}
                  onPlayingChange={handleFullNarrationPlaying}
                  onTimeUpdate={handleFullNarrationTime}
                />
                <button
                  type="button"
                  className="magic-close-btn"
                  onClick={() => setAssistantExpanded(false)}
                  aria-label="收起魔法小助手"
                >
                  <Minimize2 size={17} />
                  收起
                </button>
              </div>
            </header>

            <div className="magic-classroom-body">
              <section className="magic-lesson-pane">
                <div className="magic-pane-head">
                  <span className="magic-pane-badge">知识卡</span>
                  <span>跟着老师一页一页学</span>
                </div>
                <div className="magic-slide-content">
                  <span className="slide-kicker">
                    <Sparkles size={15} /> {currentSlide.kicker}
                  </span>
                  <h3>{currentSlide.title}</h3>
                  <p className="slide-body">{currentSlide.body}</p>

                  {currentSlide.bullets && (
                    <ul className="slide-bullets">
                      {currentSlide.bullets.map((bullet, index) => (
                        <li key={bullet}>
                          <span className="bullet-number">{String(index + 1).padStart(2, '0')}</span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {currentSlide.tip && (
                    <div className="slide-tip">
                      <span className="slide-tip-icon">
                        <Lightbulb size={19} />
                      </span>
                      <div>
                        <strong>星星老师的小提醒</strong>
                        <p>{currentSlide.tip}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="magic-lesson-nav">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => goToSlide(slideIndex - 1)}
                    disabled={slideIndex === 0}
                  >
                    <ArrowLeft size={17} /> 上一页
                  </button>
                  <div className="magic-step-dots" aria-label="知识卡页数">
                    {lesson.slides.map((slide, index) => (
                      <button
                        key={slide.kicker}
                        type="button"
                        className={`${index === slideIndex ? 'is-current' : ''} ${
                          index < slideIndex ? 'is-passed' : ''
                        }`}
                        onClick={() => goToSlide(index)}
                        aria-label={`第 ${index + 1} 页：${slide.kicker}`}
                        aria-current={index === slideIndex ? 'step' : undefined}
                      >
                        {index < slideIndex ? <Check size={13} strokeWidth={3} /> : index + 1}
                      </button>
                    ))}
                  </div>
                  {isLastSlide ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setAssistantExpanded(false);
                        startQuiz();
                      }}
                    >
                      去做小问答
                      <ArrowRight size={17} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => goToSlide(slideIndex + 1)}
                    >
                      下一页
                      <ArrowRight size={17} />
                    </button>
                  )}
                </div>
              </section>

              <section className="magic-assistant-pane">
                <div className="magic-assistant-head">
                  <div>
                    <span className="section-kicker">FINGER GUIDE</span>
                    <h3>指法小助手</h3>
                    <p>点一点按键，看看哪根手指来敲</p>
                  </div>
                  <span className="live-pill">
                    <i /> 实时同步
                  </span>
                </div>

                <MagicAnimation
                  lessonId={lesson.id}
                  slideIndex={slideIndex}
                  demoKey={demoKey}
                  onSelectKey={setDemoKey}
                  size="theater"
                  narrationPlaying={slideNarrationPlaying}
                  narrationProgress={slideNarrationProgress}
                  onToggleNarration={toggleSlideNarration}
                  onReplay={replaySlide}
                  replayToken={replayToken}
                />

                <FingerBadge char={demoChar} size="large" />

                <div className="demo-key-picker magic-key-picker">
                  <span>点一点，看看谁来敲：</span>
                  <div>
                    {(currentSlide.focusKeys ?? lesson.focusKeys).map((key) => {
                      const normalized = key === 'space' ? ' ' : key;
                      const finger = fingerOfBaseKey(normalized);
                      const active = demoKey === key;
                      return (
                        <button
                          type="button"
                          key={key}
                          className={`demo-key-btn ${active ? 'is-active' : ''}`}
                          style={{ '--chip-color': finger.color, '--chip-soft': finger.soft } as CSSProperties}
                          onClick={() => setDemoKey(key)}
                        >
                          {key === 'space' ? '空格' : key.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Keyboard highlightKey={demoChar} pressedKey={pressedKey} showLegend />

                <div className="lesson-mascot-tip magic-mascot-tip">
                  <img src={assetUrl('media/hero-mascot.webp')} alt="" />
                  <div>
                    <strong>星芽说</strong>
                    <p>{lesson.mascotLine}</p>
                  </div>
                </div>
              </section>
            </div>

            <footer className="magic-classroom-foot">
              <span>
                <Volume2 size={15} /> 每一页都有对应的同步讲解；点“听整课讲解”会跟着讲解自动翻页
              </span>
              <span>
                <Lightbulb size={15} /> 切换知识卡，动画、重点按键与手指提示会自动同步
              </span>
            </footer>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
