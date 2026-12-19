import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock3,
  Flame,
  Gamepad2,
  Gauge,
  Keyboard as KeyboardIcon,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTeacher } from '../context/TeacherContext';
import { PRACTICE_MODE_MAP, gradeLabel, buildPromptQueue } from '../data/practice';
import {
  assetUrl,
  playNarration,
  playSound,
  stopBackgroundSpeech,
  stopNarration,
} from '../lib/audio';
import { getKeyHint } from '../lib/fingers';
import { keyFromKeyboardEventLike, normalizeTypingKey } from '../lib/keyboardInput';
import {
  calculateMetrics,
  findWeakKeys,
  starsForResult,
} from '../lib/typing';
import type { KeyStat, PracticeResult, PromptItem } from '../types';
import { Confetti } from '../components/Confetti';
import { FingerBadge, Keyboard } from '../components/Keyboard';
import { Modal } from '../components/Modal';
import { NarrationButton } from '../components/NarrationButton';
import { Stars } from '../components/Stars';

type Phase = 'ready' | 'playing' | 'finished';
type Feedback = 'idle' | 'correct' | 'wrong' | 'complete';

export function PracticeSessionPage({ modeId }: { modeId: string }) {
  const { progress, recordPractice } = useApp();
  const { teacherEngaged, reportPageContext, resumePractice } = useTeacher();
  const mode = PRACTICE_MODE_MAP[modeId as keyof typeof PRACTICE_MODE_MAP];

  const [phase, setPhase] = useState<Phase>('ready');
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [promptIndex, setPromptIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [errors, setErrors] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [hintLevel, setHintLevel] = useState(0);
  const [burst, setBurst] = useState<{ id: number; label: string } | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [completedSession, setCompletedSession] = useState(true);
  const [pausedByTeacher, setPausedByTeacher] = useState(false);

  const phaseRef = useRef<Phase>('ready');
  const promptsRef = useRef<PromptItem[]>([]);
  const promptIndexRef = useRef(0);
  const charIndexRef = useRef(0);
  const correctRef = useRef(0);
  const errorsRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const keyStatsRef = useRef<Record<string, KeyStat>>({});
  const startedAtRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const lastMistakeRef = useRef(0);
  const hintLevelRef = useRef(0);
  const transitionTimerRef = useRef(0);
  const feedbackTimerRef = useRef(0);
  const pressedTimerRef = useRef(0);
  const settingsRef = useRef(progress.settings);
  const modeRef = useRef(mode);
  const handleKeyRef = useRef<(key: string) => void>(() => undefined);
  const pausedRef = useRef(false);
  const pauseStartedRef = useRef(0);
  settingsRef.current = progress.settings;
  modeRef.current = mode;
  pausedRef.current = pausedByTeacher;

  const clearTimers = useCallback(() => {
    window.clearTimeout(transitionTimerRef.current);
    window.clearTimeout(feedbackTimerRef.current);
    window.clearTimeout(pressedTimerRef.current);
  }, []);

  useEffect(() => {
    clearTimers();
    stopNarration();
    stopBackgroundSpeech();
    phaseRef.current = 'ready';
    promptsRef.current = [];
    promptIndexRef.current = 0;
    charIndexRef.current = 0;
    correctRef.current = 0;
    errorsRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    keyStatsRef.current = {};
    lockedRef.current = false;
    finishedRef.current = false;
    lastMistakeRef.current = 0;
    hintLevelRef.current = 0;
    setPhase('ready');
    setPrompts([]);
    setPromptIndex(0);
    setCharIndex(0);
    setCorrect(0);
    setErrors(0);
    setCombo(0);
    setMaxCombo(0);
    setElapsedMs(0);
    setPressedKey(null);
    setFeedback('idle');
    setHintLevel(0);
    setBurst(null);
    setResult(null);
    setExitOpen(false);
    pausedRef.current = false;
    pauseStartedRef.current = 0;
    setPausedByTeacher(false);
    return () => {
      clearTimers();
      stopNarration();
      stopBackgroundSpeech();
    };
  }, [modeId, clearTimers]);

  const finishSession = useCallback(
    (completed: boolean) => {
      if (finishedRef.current || !modeRef.current) return;
      const activeMode = modeRef.current;
      const pauseAdjustment = pausedRef.current ? performance.now() - pauseStartedRef.current : 0;
      const currentElapsed = Math.max(250, performance.now() - startedAtRef.current - pauseAdjustment);
      const completedPrompts = completed
        ? Math.min(promptsRef.current.length, promptIndexRef.current + 1)
        : promptIndexRef.current;

      if (!completed && completedPrompts === 0) {
        finishedRef.current = true;
        lockedRef.current = true;
        phaseRef.current = 'ready';
        setPhase('ready');
        setExitOpen(false);
        finishedRef.current = false;
        lockedRef.current = false;
        window.location.hash = '/practice';
        return;
      }

      finishedRef.current = true;
      lockedRef.current = true;
      phaseRef.current = 'finished';
      const nextResult = recordPractice({
        mode: activeMode.id,
        modeLabel: activeMode.title,
        totalPrompts: promptsRef.current.length,
        completedPrompts,
        correct: correctRef.current,
        errors: errorsRef.current,
        elapsedMs: currentElapsed,
        keyStats: keyStatsRef.current,
        completed,
      });
      setElapsedMs(currentElapsed);
      setCompletedSession(completed);
      setResult(nextResult);
      setBurst(null);
      setExitOpen(false);
      setPhase('finished');
      playSound(completed ? 'complete' : 'pop', settingsRef.current.sound);
      if (settingsRef.current.narration) {
        const audio =
          nextResult.session.stars === 3
            ? 'result-three.m4a'
            : nextResult.session.stars === 2
              ? 'result-two.m4a'
              : 'result-one.m4a';
        playNarration(audio);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [recordPractice],
  );

  const startSession = () => {
    if (!mode) return;
    clearTimers();
    stopNarration();
    stopBackgroundSpeech();
    const seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000_000)) >>> 0;
    const weakKeys = findWeakKeys(progress.keyStats, 3);
    const queue = buildPromptQueue(mode.id, progress.profile.gradeBand, weakKeys, seed);
    promptsRef.current = queue;
    promptIndexRef.current = 0;
    charIndexRef.current = 0;
    correctRef.current = 0;
    errorsRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    keyStatsRef.current = {};
    lockedRef.current = false;
    finishedRef.current = false;
    lastMistakeRef.current = 0;
    hintLevelRef.current = 0;
    startedAtRef.current = performance.now();
    phaseRef.current = 'playing';
    pausedRef.current = false;
    pauseStartedRef.current = 0;

    setPrompts(queue);
    setPromptIndex(0);
    setCharIndex(0);
    setCorrect(0);
    setErrors(0);
    setCombo(0);
    setMaxCombo(0);
    setElapsedMs(0);
    setPressedKey(null);
    setFeedback('idle');
    setHintLevel(0);
    setBurst(null);
    setResult(null);
    setPausedByTeacher(false);
    setPhase('playing');
    playSound('pop', settingsRef.current.sound);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleKey = (rawKey: string) => {
    if (phaseRef.current !== 'playing' || lockedRef.current || pausedRef.current) return;
    if (typeof rawKey !== 'string') return;
    const key = normalizeTypingKey(rawKey);
    if (key.length !== 1) return;

    const queue = promptsRef.current;
    const activePrompt = queue[promptIndexRef.current];
    if (!activePrompt) return;
    const expected = activePrompt.target[charIndexRef.current];
    if (expected === undefined) return;

    const displayPressed = key === ' ' ? ' ' : key;
    setPressedKey(displayPressed);
    window.clearTimeout(pressedTimerRef.current);
    pressedTimerRef.current = window.setTimeout(() => setPressedKey(null), 130);

    const statKey = expected === ' ' ? ' ' : expected.toLowerCase();
    const stat = keyStatsRef.current[statKey] ?? { attempts: 0, errors: 0 };
    stat.attempts += 1;
    keyStatsRef.current[statKey] = stat;

    window.clearTimeout(feedbackTimerRef.current);

    if (key === expected) {
      correctRef.current += 1;
      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      charIndexRef.current += 1;
      lastMistakeRef.current = 0;
      hintLevelRef.current = 0;
      setHintLevel(0);
      setCorrect(correctRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);
      setCharIndex(charIndexRef.current);
      setFeedback('correct');

      if (charIndexRef.current >= activePrompt.target.length) {
        lockedRef.current = true;
        const promptDoneIndex = promptIndexRef.current;
        const isLastPrompt = promptDoneIndex >= queue.length - 1;
        setBurst({
          id: Date.now(),
          label: comboRef.current >= 5 ? `太棒了！连击 ×${comboRef.current}` : '命中！+1',
        });
        setFeedback('complete');
        playSound('correct', settingsRef.current.sound);

        transitionTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current !== 'playing') return;
          if (isLastPrompt) {
            finishSession(true);
            return;
          }
          promptIndexRef.current += 1;
          charIndexRef.current = 0;
          lastMistakeRef.current = 0;
          hintLevelRef.current = 0;
          lockedRef.current = false;
          setPromptIndex(promptIndexRef.current);
          setCharIndex(0);
          setHintLevel(0);
          setFeedback('idle');
          setBurst(null);
        }, 300);
      } else {
        playSound(comboRef.current > 0 && comboRef.current % 10 === 0 ? 'levelup' : 'click', settingsRef.current.sound);
        feedbackTimerRef.current = window.setTimeout(() => {
          setFeedback((current) => (current === 'correct' ? 'idle' : current));
        }, 170);
      }
      return;
    }

    errorsRef.current += 1;
    stat.errors += 1;
    comboRef.current = 0;
    lastMistakeRef.current += 1;
    hintLevelRef.current = Math.min(2, lastMistakeRef.current >= 2 ? 2 : 1);
    setErrors(errorsRef.current);
    setCombo(0);
    setHintLevel(hintLevelRef.current);
    setFeedback('wrong');
    playSound('wrong', settingsRef.current.sound);
    if (settingsRef.current.narration && lastMistakeRef.current === 2) {
      playNarration('feedback-try.m4a');
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback((current) => (current === 'wrong' ? 'idle' : current));
    }, 520);
  };

  handleKeyRef.current = handleKey;

  useEffect(() => {
    if (phase !== 'playing' || pausedByTeacher) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const key = keyFromKeyboardEventLike(event);
      if (!key) return;
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      event.preventDefault();
      handleKeyRef.current(key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, pausedByTeacher]);

  useEffect(() => {
    if (phase !== 'playing' || pausedByTeacher) return;
    const timer = window.setInterval(() => {
      setElapsedMs(performance.now() - startedAtRef.current);
    }, 200);
    return () => window.clearInterval(timer);
  }, [phase, pausedByTeacher]);

  useEffect(() => {
    if (phase !== 'playing') return;
    if (teacherEngaged) {
      if (!pausedRef.current) {
        pausedRef.current = true;
        pauseStartedRef.current = performance.now();
        setElapsedMs(performance.now() - startedAtRef.current);
        setPausedByTeacher(true);
        stopNarration();
        stopBackgroundSpeech();
      }
      return;
    }
    if (pausedRef.current) {
      startedAtRef.current += performance.now() - pauseStartedRef.current;
      pausedRef.current = false;
      pauseStartedRef.current = 0;
      setPausedByTeacher(false);
    }
  }, [teacherEngaged, phase]);

  useEffect(() => {
    if (!mode) return;
    if (phase === 'playing') {
      const prompt = prompts[promptIndex]?.display ?? '';
      reportPageContext(
        `孩子正在闯关《${mode.title}》第 ${promptIndex + 1}/${prompts.length} 题，当前题目「${prompt}」。`,
      );
    } else if (phase === 'ready') {
      reportPageContext(`孩子准备开始闯关《${mode.title}》。`);
    } else {
      reportPageContext(`孩子已完成闯关《${mode.title}》。`);
    }
    return () => reportPageContext(null);
  }, [mode, phase, promptIndex, prompts, reportPageContext]);

  if (!mode) {
    return (
      <div className="empty-state page-enter">
        <span className="empty-state-emoji">🎮</span>
        <h1>没有找到这个闯关玩法</h1>
        <p>回到闯关练习，挑一个喜欢的模式吧。</p>
        <a className="btn btn-primary" href="#/practice">
          <ArrowLeft size={17} /> 返回闯关练习
        </a>
      </div>
    );
  }

  const weakKeys = findWeakKeys(progress.keyStats, 3);
  const activePrompt = prompts[promptIndex];
  const expectedChar = activePrompt?.target[charIndex] ?? '';
  const hint = expectedChar ? getKeyHint(expectedChar) : null;
  const isBlind = mode.id === 'blind-castle';
  const hideHint = isBlind && hintLevel < 2;
  const liveMetrics = calculateMetrics({
    correct,
    errors,
    elapsedMs: Math.max(elapsedMs, 1),
  });
  const liveAccuracy = correct + errors === 0 ? 100 : liveMetrics.accuracy;
  const liveWpm = elapsedMs < 800 ? 0 : liveMetrics.wpm;
  const progressFraction =
    prompts.length > 0 ? Math.min(1, (promptIndex + (activePrompt ? charIndex / activePrompt.target.length : 0)) / prompts.length) : 0;
  const previewKey =
    mode.id === 'smart-drill' ? (weakKeys[0] ?? 'f') : mode.id === 'letter-rain' ? 'j' : 'f';

  if (phase === 'ready') {
    return (
      <div className="session-page session-ready-page page-enter">
        <a className="back-link" href="#/practice">
          <ArrowLeft size={17} /> 返回闯关练习
        </a>
        <section
          className="session-ready-card"
          style={{ '--mode-color': mode.accent, '--mode-soft': mode.soft } as CSSProperties}
        >
          <div className="session-ready-copy">
            <span className="page-kicker">
              <span className="ready-glyph">{mode.glyph}</span> {mode.shortTitle} · {gradeLabel(progress.profile.gradeBand)}
            </span>
            <h1>{mode.title}</h1>
            <p className="ready-tagline">{mode.tagline}</p>
            <p className="ready-desc">{mode.description}</p>

            <div className="ready-info-pills">
              <span>
                <Timer size={16} /> {mode.count} 个任务
              </span>
              <span>
                <Target size={16} /> 难度：{mode.difficulty === 1 ? '入门' : mode.difficulty === 2 ? '进阶' : '挑战'}
              </span>
              <span>
                <Sparkles size={16} /> 约 2–4 分钟
              </span>
            </div>

            <div className="ready-rules">
              <h3>开始前，记住三件事</h3>
              <div>
                <span>1</span>
                <p>
                  <strong>眼睛看屏幕，手指放基准键</strong>
                  不用低头找键，键盘上的彩色提示会告诉你用哪根手指。
                </p>
              </div>
              <div>
                <span>2</span>
                <p>
                  <strong>敲错没关系，先找准再继续</strong>
                  敲错不会跳过任务，连续出错时还会给出更清楚的提示。
                </p>
              </div>
              <div>
                <span>3</span>
                <p>
                  <strong>准确第一，速度自然来</strong>
                  完成全部任务就能获得星星和经验，准确率越高星星越多。
                </p>
              </div>
            </div>

            {mode.id === 'smart-drill' && (
              <div className="ready-weak-note">
                <Brain size={17} />
                {weakKeys.length > 0 ? (
                  <span>
                    本次重点：{weakKeys.map((key) => key.toUpperCase()).join('、')}
                  </span>
                ) : (
                  <span>还没有足够的弱键数据，本次先从基准键开始观察。</span>
                )}
              </div>
            )}

            <div className="ready-actions">
              <button type="button" className="btn btn-primary btn-xl" onClick={startSession}>
                <Play size={20} fill="currentColor" />
                开始闯关
              </button>
              <NarrationButton
                file="practice-intro.m4a"
                text="准备好啦！眼睛看屏幕，手指轻轻放回基准键。不用着急，先打准，再打快。加油！"
                label="听玩法讲解"
                playingLabel="正在讲解"
                rate={progress.settings.voiceRate}
              />
            </div>
          </div>

          <div className="session-ready-visual">
            {mode.cover ? (
              <div className="ready-cover">
                <img src={assetUrl(`media/${mode.cover}`)} alt={mode.title} />
                <div className="ready-cover-float float-a">
                  <span>{mode.glyph}</span>
                  <strong>{mode.count} 个任务</strong>
                </div>
                <div className="ready-cover-float float-b">
                  <Star size={17} fill="currentColor" />
                  <strong>最多 3 颗星</strong>
                </div>
              </div>
            ) : (
              <div className="ready-keyboard-preview">
                <div className="ready-preview-label">
                  <KeyboardIcon size={17} /> 开局前，先找一找 {previewKey.toUpperCase()} 在哪里
                </div>
                <Keyboard highlightKey={previewKey} showLegend compact />
                <div className="ready-skill-chips">
                  {mode.skills.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'finished' && result) {
    const session = result.session;
    const teacherComment =
      !completedSession
        ? '这次先练到这里，已经完成的部分都认真记下啦。下次准备好，我们再一起冲刺完整的一局！'
        : session.stars === 3
          ? '又快又准，手指像在键盘上跳舞！你把“先打准，再打快”做得特别棒。'
          : session.stars === 2
            ? '稳稳完成一整局，真了不起！再留意一下容易错的键，下一颗星就在前面。'
            : '完成就是进步！慢慢来，先让每个键都敲对，速度和星星会跟着你走。';
    const resultAudio =
      session.stars === 3 ? 'result-three.m4a' : session.stars === 2 ? 'result-two.m4a' : 'result-one.m4a';
    const resultTranscript =
      session.stars === 3
        ? '哇，三颗星！又快又准，太了不起了！'
        : session.stars === 2
          ? '真不错！再练一次，离三颗星只差一点点。'
          : '完成就是进步！保持准确，下次一定会更好。';

    return (
      <div className="session-page session-result-page page-enter">
        {session.stars >= 2 && completedSession && <Confetti count={46} />}
        <div className="result-hero-card">
          <div className="result-copy">
            <span className="page-kicker">
              <Trophy size={15} /> {completedSession ? 'ROUND COMPLETE' : 'PRACTICE SAVED'}
            </span>
            <h1>{completedSession ? (session.stars === 3 ? '太厉害了，三星通关！' : '闯关完成，真棒！') : '本次练习已记录'}</h1>
            <div className="result-stars">
              <Stars count={session.stars} size={42} />
            </div>
            <p>{teacherComment}</p>
            <div className="result-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={startSession}>
                <RotateCcw size={18} />
                再来一次
              </button>
              <a className="btn btn-white btn-lg" href="#/practice/smart-drill">
                <Brain size={18} />
                去弱键特训
              </a>
              <NarrationButton
                file={resultAudio}
                text={resultTranscript}
                label="听老师点评"
                playingLabel="正在点评"
                rate={progress.settings.voiceRate}
              />
            </div>
          </div>
          <div className="result-art">
            <img src={assetUrl('media/celebration.webp')} alt="星芽开心地庆祝闯关完成" />
            <div className="result-mode-chip" style={{ '--mode-color': mode.accent } as CSSProperties}>
              <span>{mode.glyph}</span>
              {mode.title}
            </div>
          </div>
        </div>

        {result.levelAfter > result.levelBefore && (
          <div className="level-up-banner">
            <span className="level-up-icon">
              <Zap size={22} fill="currentColor" />
            </span>
            <div>
              <strong>升级啦！Lv.{result.levelBefore} → Lv.{result.levelAfter}</strong>
              <p>每一次认真练习，都在让你成为更厉害的小小打字探险家。</p>
            </div>
            <Sparkles size={24} />
          </div>
        )}

        <div className="result-stats-grid">
          <div className="result-stat-card stat-accuracy">
            <span className="result-stat-icon">
              <Target size={22} />
            </span>
            <small>准确率</small>
            <strong>{session.accuracy}%</strong>
            <p>{session.accuracy >= 95 ? '火眼金睛！' : session.accuracy >= 85 ? '非常稳，再细心一点' : '慢一点，先打准'}</p>
          </div>
          <div className="result-stat-card stat-speed">
            <span className="result-stat-icon">
              <Gauge size={22} />
            </span>
            <small>打字速度</small>
            <strong>
              {session.wpm.toFixed(1)} <i>WPM</i>
            </strong>
            <p>{session.cpm} 字符 / 分钟</p>
          </div>
          <div className="result-stat-card stat-combo">
            <span className="result-stat-icon">
              <Flame size={22} />
            </span>
            <small>最高连击</small>
            <strong>
              {maxCombo} <i>连击</i>
            </strong>
            <p>共敲对 {session.correct} 个字符</p>
          </div>
          <div className="result-stat-card stat-time">
            <span className="result-stat-icon">
              <Clock3 size={22} />
            </span>
            <small>本次用时</small>
            <strong>
              {session.durationSec} <i>秒</i>
            </strong>
            <p>
              完成任务 {session.completedPrompts}/{session.totalPrompts} · 失误 {session.errors} 次
            </p>
          </div>
        </div>

        <div className="result-detail-grid">
          <div className="result-detail-card reward-card">
            <div className="result-detail-head">
              <div>
                <span className="section-kicker">REWARDS</span>
                <h2>本次收获</h2>
              </div>
            </div>
            <div className="reward-summary-row">
              <div>
                <span className="reward-circle coral">
                  <Zap size={22} fill="currentColor" />
                </span>
                <strong>+{session.xp} XP</strong>
                <small>经验值</small>
              </div>
              <div>
                <span className="reward-circle amber">
                  <Star size={22} fill="currentColor" />
                </span>
                <strong>+{session.stars} 颗星</strong>
                <small>闯关星星</small>
              </div>
              <div>
                <span className="reward-circle mint">
                  <CheckCircle2 size={22} />
                </span>
                <strong>
                  {session.completedPrompts}/{session.totalPrompts}
                </strong>
                <small>完成任务</small>
              </div>
            </div>
            {result.newBadges.length > 0 && (
              <div className="result-new-badges">
                <span>🎉 解锁新徽章</span>
                {result.newBadges.map((badge) => (
                  <div key={badge.id} className="result-badge-pill">
                    <i>{badge.emoji}</i>
                    <strong>{badge.title}</strong>
                    <small>{badge.description}</small>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="result-detail-card weak-card">
            <div className="result-detail-head">
              <div>
                <span className="section-kicker">NEXT STEP</span>
                <h2>下一步怎么练？</h2>
              </div>
              <Brain size={22} />
            </div>
            {session.weakKeys.length > 0 ? (
              <>
                <p>这几个键最近容易出错，下一次可以重点照顾它们：</p>
                <div className="result-weak-keys">
                  {session.weakKeys.map((key) => (
                    <span key={key}>{key === ' ' ? '空格' : key.toUpperCase()}</span>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p>目前没有发现明显的弱键，说明你的手指分工很均匀。继续保持准确、稳定的节奏！</p>
                <div className="result-weak-keys">
                  <span>稳定</span>
                  <span>准确</span>
                  <span>节奏</span>
                </div>
              </>
            )}
            <div className="weak-card-actions">
              <a className="btn btn-soft" href="#/practice/smart-drill">
                <Target size={17} /> 开始弱键特训
              </a>
              <a className="text-link" href="#/teacher">
                问问星星老师 <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </div>

        <div className="result-bottom-actions">
          <a className="btn btn-ghost" href="#/practice">
            <ArrowLeft size={17} /> 返回闯关练习
          </a>
          <a className="btn btn-ghost" href="#/growth">
            查看成长档案 <ArrowRight size={17} />
          </a>
        </div>
      </div>
    );
  }

  const upcoming = prompts.slice(promptIndex + 1, promptIndex + 4);
  const targetChars = activePrompt ? Array.from(activePrompt.target) : [];

  return (
    <div
      className="session-page session-playing-page page-enter"
      style={{ '--mode-color': mode.accent, '--mode-soft': mode.soft } as CSSProperties}
    >
      <div className="session-play-topbar">
        <button type="button" className="session-exit-btn" onClick={() => setExitOpen(true)}>
          <X size={18} />
          结束练习
        </button>
        <div className="session-mode-title">
          <span>{mode.glyph}</span>
          <div>
            <strong>{mode.title}</strong>
            <small>
              任务 {Math.min(promptIndex + 1, prompts.length)} / {prompts.length}
            </small>
          </div>
        </div>
        <div className="session-live-stats">
          <div className="live-stat live-accuracy">
            <span>准确率</span>
            <strong>{liveAccuracy.toFixed(0)}%</strong>
          </div>
          <div className="live-stat live-speed">
            <span>速度 WPM</span>
            <strong>{liveWpm.toFixed(0)}</strong>
          </div>
          <div className={`live-stat live-combo ${combo >= 3 ? 'is-hot' : ''}`}>
            <span>
              <Flame size={13} /> 连击
            </span>
            <strong>×{combo}</strong>
          </div>
          <div className="live-stat live-time">
            <span>
              <Clock3 size={13} /> 用时
            </span>
            <strong>{Math.floor(elapsedMs / 60000)}:{String(Math.floor((elapsedMs % 60000) / 1000)).padStart(2, '0')}</strong>
          </div>
        </div>
      </div>

      <div className="session-progress-bar">
        <span style={{ width: `${progressFraction * 100}%` }} />
      </div>

      {pausedByTeacher && (
        <div className="session-teacher-pause" role="status">
          <Sparkles size={16} />
          <span>正在输入老师问题，练习已暂停；点击练习区域或继续练习即可恢复键盘输入。</span>
          <button type="button" onClick={resumePractice}>
            继续练习
          </button>
        </div>
      )}

      <section className={`play-arena feedback-${feedback}`}>
        <div className="arena-stars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="arena-planet planet-one" aria-hidden="true" />
        <div className="arena-planet planet-two" aria-hidden="true" />

        <div className="arena-topline">
          <span className="arena-level-pill">
            <Sparkles size={14} /> 第 {promptIndex + 1} 个任务
          </span>
          <div className="arena-combo-meter">
            <span>连击能量</span>
            <div>
              {Array.from({ length: 8 }).map((_, index) => (
                <i key={index} className={index < Math.min(8, combo) ? 'is-on' : ''} />
              ))}
            </div>
          </div>
        </div>

        <div className="arena-prompt" key={`${promptIndex}-${charIndex}-${feedback === 'wrong' ? errors : 'ok'}`}>
          {mode.id === 'pinyin-poet' && activePrompt ? (
            <div className="pinyin-display">
              <span>看词语 · 打拼音 · 按空格确认</span>
              <strong>{activePrompt.display}</strong>
            </div>
          ) : mode.id === 'word-rocket' && activePrompt?.meaning ? (
            <div className="word-meaning">
              <span>中文意思</span>
              <strong>{activePrompt.meaning}</strong>
            </div>
          ) : (
            <div className="arena-prompt-sub">{activePrompt?.sub ?? '准备好了吗？'}</div>
          )}

          <div className={`target-line ${targetChars.length > 16 ? 'is-long' : ''}`} aria-label={`请打出：${activePrompt?.target ?? ''}`}>
            {targetChars.map((char, index) => {
              const isTyped = index < charIndex;
              const isCurrent = index === charIndex;
              const charHint = isCurrent && hint ? hint : null;
              const isSpace = char === ' ';
              return (
                <span
                  key={`${index}-${char}`}
                  className={[
                    'target-char',
                    isTyped ? 'is-typed' : '',
                    isCurrent ? 'is-current' : '',
                    isSpace ? 'is-space' : '',
                    isCurrent && feedback === 'wrong' ? 'is-wrong' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={
                    isCurrent && charHint
                      ? ({ '--char-color': charHint.finger.color, '--char-soft': charHint.finger.soft } as CSSProperties)
                      : undefined
                  }
                >
                  {isSpace ? <span className="space-key-label">{isTyped ? '✓' : '空格'}</span> : char}
                </span>
              );
            })}
          </div>

          {feedback === 'wrong' && hint && !hideHint && (
            <div className="wrong-hint">
              <Lightbulb size={17} />
              <span>
                再试一次：{hint.shortInstruction}
                {hintLevel >= 2 ? '，慢一点，先找准键。' : '。'}
              </span>
            </div>
          )}
          {feedback === 'wrong' && hideHint && (
            <div className="wrong-hint">
              <Lightbulb size={17} />
              <span>没关系，摸一摸 F 和 J 的小凸起，让手指回到基准键再试一次。</span>
            </div>
          )}

          {burst && (
            <div className="hit-burst" key={burst.id} aria-live="polite">
              <Star size={18} fill="currentColor" />
              {burst.label}
            </div>
          )}
        </div>

        {upcoming.length > 0 && (
          <div className="upcoming-rail">
            <span className="upcoming-label">接下来</span>
            {upcoming.map((item, index) => (
              <span key={item.id} className={`upcoming-chip ${index === 0 ? 'is-next' : ''}`}>
                {mode.id === 'pinyin-poet' ? item.display : item.target.trim()}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="play-assist">
        <div className="assist-hint-row">
          {hideHint || !hint ? (
            <div className="blind-hint-card">
              <span className="blind-hint-icon">
                <Target size={22} />
              </span>
              <div>
                <strong>盲打挑战：相信你的手指</strong>
                <p>眼睛看屏幕，手指从 F 和 J 出发。连续出错 2 次，会自动显示指法提示。</p>
              </div>
              <span className="blind-hint-badge">提示已收起</span>
            </div>
          ) : (
            <FingerBadge char={expectedChar} size="large" />
          )}
          <div className="assist-tip">
            <Lightbulb size={18} />
            <p>
              {hintLevel >= 2
                ? '别着急，先把手指轻轻放回基准键，找到位置再敲。慢一点也是进步！'
                : mode.id === 'pinyin-poet'
                  ? '每个音节敲完后，用大拇指按一下空格键确认。'
                  : '敲完这个键，记得让手指回到基准键。眼睛不用看键盘哦。'}
            </p>
          </div>
        </div>

        <Keyboard
          highlightKey={expectedChar}
          pressedKey={pressedKey}
          blind={isBlind}
          revealHint={hintLevel >= 2}
          showLegend={false}
          onKeyClick={(key) => handleKeyRef.current(key)}
        />

        <div className="play-assist-footer">
          <span>
            <KeyboardIcon size={15} /> 也可以点击屏幕键盘练习
          </span>
          <span>
            <Sparkles size={15} /> 连击越高，结算经验越多
          </span>
        </div>
      </section>

      <Modal
        open={exitOpen}
        title="要结束这次闯关吗？"
        onClose={() => setExitOpen(false)}
        size="small"
      >
        <div className="exit-modal-copy">
          <span className="exit-modal-icon">🌱</span>
          <p>
            {promptIndex > 0
              ? `你已经完成了 ${promptIndex} 个任务，现在结束会记录这次练习，并获得对应的星星和经验。`
              : '你还没有完成任务。现在离开不会记录成绩，随时可以回来重新开始。'}
          </p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={() => setExitOpen(false)}>
            继续闯关
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setExitOpen(false);
              finishSession(false);
            }}
          >
            结束并查看结果
          </button>
        </div>
      </Modal>
    </div>
  );
}
