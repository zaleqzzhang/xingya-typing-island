import type { CSSProperties } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Flame,
  Gamepad2,
  Keyboard,
  Play,
  Sparkles,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PRACTICE_MODES } from '../data/practice';
import { assetUrl } from '../lib/audio';
import { fingerOfBaseKey } from '../lib/fingers';
import { findWeakKeys } from '../lib/typing';

export function PracticePage() {
  const { progress } = useApp();
  const weakKeys = findWeakKeys(progress.keyStats, 3);
  const avgAccuracy =
    progress.sessions.length > 0
      ? Math.round(progress.sessions.reduce((sum, item) => sum + item.accuracy, 0) / progress.sessions.length)
      : 0;
  const bestWpm = progress.sessions.reduce((best, item) => Math.max(best, item.wpm), 0);
  const totalMinutes = Math.round(progress.sessions.reduce((sum, item) => sum + item.durationSec, 0) / 60);

  return (
    <div className="practice-page page-enter">
      <section className="practice-hero">
        <div className="practice-hero-bg">
          <img src={assetUrl('media/practice-rocket.webp')} alt="" />
        </div>
        <div className="practice-hero-copy">
          <span className="page-kicker light">
            <Gamepad2 size={15} /> TYPING ARCADE
          </span>
          <h1>
            手指准备好，
            <br />
            去点亮字母星空！
          </h1>
          <p>六种闯关玩法，每一次敲击都有提示、有回应。敲对会有清脆的小音符，连对还能点燃连击火焰。</p>
          <div className="practice-hero-actions">
            <a className="btn btn-sun btn-lg" href="#/practice/home-warmup">
              <Play size={18} fill="currentColor" />
              快速开始：基准键热身操
            </a>
            <a className="btn btn-glass btn-lg" href="#/practice/smart-drill">
              <Brain size={18} />
              我的专属弱键特训
            </a>
          </div>
          <div className="practice-hero-stats">
            <div>
              <strong>{progress.sessions.length}</strong>
              <span>完成闯关</span>
            </div>
            <div>
              <strong>{avgAccuracy > 0 ? `${avgAccuracy}%` : '—'}</strong>
              <span>平均准确率</span>
            </div>
            <div>
              <strong>{bestWpm > 0 ? bestWpm.toFixed(0) : '—'}</strong>
              <span>最高 WPM</span>
            </div>
            <div>
              <strong>{totalMinutes}</strong>
              <span>累计分钟</span>
            </div>
          </div>
        </div>
        <div className="practice-hero-badge">
          <Sparkles size={15} /> 先打准，再打快
        </div>
      </section>

      <section className="adaptive-card">
        <div className="adaptive-icon">
          <Brain size={28} />
        </div>
        <div className="adaptive-copy">
          <span className="section-kicker">SMART COACH</span>
          <h2>{weakKeys.length > 0 ? '发现你的专属提升点' : '先热热身，我来观察你的手指'}</h2>
          {weakKeys.length > 0 ? (
            <p>
              最近你比较容易在
              {weakKeys.map((key) => (
                <span
                  key={key}
                  className="weak-key-chip"
                  style={
                    {
                      '--chip-color': fingerOfBaseKey(key).color,
                      '--chip-soft': fingerOfBaseKey(key).soft,
                    } as CSSProperties
                  }
                >
                  {key.toUpperCase()}
                </span>
              ))}
              上出错。去“弱键特训营”，用专属组合把它们变成拿手键吧。
            </p>
          ) : (
            <p>完成任意一次闯关后，系统会根据每个键的正确率找出你的弱键，并自动生成专属练习组合。先去“基准键热身操”试试吧。</p>
          )}
        </div>
        <div className="adaptive-action">
          {weakKeys.length > 0 && (
            <div className="weak-keys-preview">
              {weakKeys.map((key) => {
                const finger = fingerOfBaseKey(key);
                return (
                  <span key={key} style={{ background: finger.soft, color: finger.color }}>
                    {key.toUpperCase()}
                  </span>
                );
              })}
            </div>
          )}
          <a className="btn btn-primary" href={weakKeys.length > 0 ? '#/practice/smart-drill' : '#/practice/home-warmup'}>
            {weakKeys.length > 0 ? '开始弱键特训' : '先做一次热身'}
            <ArrowRight size={17} />
          </a>
        </div>
      </section>

      <section className="practice-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">CHOOSE YOUR GAME</span>
            <h2>选择今天的闯关</h2>
            <p>每种玩法都按 1–2、3–4、5–6 年级准备了不同词库，随时可以反复挑战。</p>
          </div>
        </div>
        <div className="practice-mode-grid">
          {PRACTICE_MODES.map((mode, index) => (
            <article
              key={mode.id}
              className={`practice-mode-card ${mode.cover ? 'has-cover' : ''}`}
              style={{ '--mode-color': mode.accent, '--mode-soft': mode.soft } as CSSProperties}
            >
              <div className="practice-mode-art">
                {mode.cover ? (
                  <img src={assetUrl(`media/${mode.cover}`)} alt="" />
                ) : (
                  <div className="mode-art-pattern">
                    <span className="mode-art-glyph">{mode.glyph}</span>
                    <i className="mode-orb orb-a" />
                    <i className="mode-orb orb-b" />
                    <i className="mode-orb orb-c" />
                  </div>
                )}
                <span className="mode-index">0{index + 1}</span>
                <span className="mode-difficulty">
                  {[1, 2, 3].map((level) => (
                    <i key={level} className={level <= mode.difficulty ? 'is-on' : ''} />
                  ))}
                  <small>{mode.difficulty === 1 ? '入门' : mode.difficulty === 2 ? '进阶' : '挑战'}</small>
                </span>
                {!mode.cover && <span className="mode-art-glyph-float">{mode.glyph}</span>}
              </div>
              <div className="practice-mode-body">
                <span className="mode-tagline">{mode.tagline}</span>
                <h3>{mode.title}</h3>
                <p>{mode.description}</p>
                <div className="mode-skills">
                  {mode.skills.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
                <div className="mode-footer">
                  <span className="mode-count">
                    <Timer size={15} /> {mode.count} 个任务
                  </span>
                  <a className="btn btn-mode" href={`#/practice/${mode.id}`}>
                    <Play size={16} fill="currentColor" />
                    开始闯关
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="practice-how">
        <div className="practice-how-title">
          <span className="section-kicker">HOW IT WORKS</span>
          <h2>闯关时，会发生什么？</h2>
        </div>
        <div className="practice-how-steps">
          <div>
            <span className="how-icon blue">
              <Keyboard size={22} />
            </span>
            <strong>1. 看提示</strong>
            <p>屏幕键盘会亮起下一键，并告诉孩子该用哪根手指。</p>
          </div>
          <div>
            <span className="how-icon coral">
              <Flame size={22} />
            </span>
            <strong>2. 敲一敲</strong>
            <p>敲对前进、连击加分；敲错会轻轻抖动，并给出更清楚的提醒。</p>
          </div>
          <div>
            <span className="how-icon mint">
              <CheckCircle2 size={22} />
            </span>
            <strong>3. 看成长</strong>
            <p>结束后获得星星和经验，还会分析弱键，下一次练得更聪明。</p>
          </div>
          <div>
            <span className="how-icon amber">
              <Zap size={22} />
            </span>
            <strong>4. 再挑战</strong>
            <p>每次只和昨天的自己比，准确率提高了，就是最棒的进步。</p>
          </div>
        </div>
      </section>
    </div>
  );
}
