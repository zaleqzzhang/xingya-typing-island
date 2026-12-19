import { useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LESSONS, UNITS, getNextLesson } from '../data/lessons';
import { assetUrl } from '../lib/audio';
import { fingerOfBaseKey } from '../lib/fingers';

export function AcademyPage() {
  const { progress } = useApp();
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const completed = progress.completedLessons.length;
  const percent = Math.round((completed / LESSONS.length) * 100);
  const nextLesson = getNextLesson(progress.completedLessons);
  const filtered =
    selectedUnit === 'all' ? LESSONS : LESSONS.filter((lesson) => lesson.unitId === selectedUnit);

  return (
    <div className="academy-page page-enter">
      <section className="academy-hero">
        <div className="academy-hero-copy">
          <span className="page-kicker">
            <BookOpen size={15} /> TYPING ACADEMY
          </span>
          <h1>打字课堂</h1>
          <p>
            十节像绘本一样好懂的知识课。每节课都有星星老师原声讲解、可点亮的指法键盘和 3 道趣味小问答。
          </p>
          <div className="academy-hero-actions">
            <a className="btn btn-primary btn-lg" href={`#/academy/${nextLesson.id}`}>
              <Play size={18} fill="currentColor" />
              {completed === 0 ? '从第一课开始' : completed >= LESSONS.length ? '复习第一课' : `继续学：${nextLesson.title}`}
            </a>
            <a className="btn btn-white btn-lg" href="#/practice">
              <Target size={18} />
              学完直接去闯关
            </a>
          </div>
        </div>
        <div className="academy-progress-card">
          <div className="academy-ring" style={{ background: `conic-gradient(#FF7A66 ${percent * 3.6}deg, #F3E6D7 0deg)` }}>
            <div>
              <strong>{percent}%</strong>
              <small>课程进度</small>
            </div>
          </div>
          <div className="academy-progress-copy">
            <span>我的学习进度</span>
            <h3>
              已完成 <strong>{completed}</strong> / {LESSONS.length} 节
            </h3>
            <p>
              {completed === 0
                ? '万事开头不难，先认识一下键盘地图吧。'
                : completed >= LESSONS.length
                  ? '全部课程完成！接下来去刷新你的速度和准确率吧。'
                  : `再完成 ${LESSONS.length - completed} 节，就能拿到“打字岛毕业生”徽章。`}
            </p>
            <div className="progress-track progress-track-coral">
              <span style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      </section>

      <section className="academy-unit-tabs" aria-label="按主题岛筛选课程">
        <button
          type="button"
          className={`unit-tab ${selectedUnit === 'all' ? 'is-active' : ''}`}
          onClick={() => setSelectedUnit('all')}
        >
          <span className="unit-tab-emoji">🗺️</span>
          <span>
            <strong>全部课程</strong>
            <small>{LESSONS.length} 节</small>
          </span>
        </button>
        {UNITS.map((unit) => {
          const count = LESSONS.filter((lesson) => lesson.unitId === unit.id).length;
          const done = LESSONS.filter(
            (lesson) => lesson.unitId === unit.id && progress.completedLessons.includes(lesson.id),
          ).length;
          return (
            <button
              type="button"
              key={unit.id}
              className={`unit-tab ${selectedUnit === unit.id ? 'is-active' : ''}`}
              style={{ '--unit-color': unit.color } as CSSProperties}
              onClick={() => setSelectedUnit(unit.id)}
            >
              <span className="unit-tab-num">{unit.index}</span>
              <span>
                <strong>{unit.title}</strong>
                <small>
                  {done}/{count} 已学
                </small>
              </span>
            </button>
          );
        })}
      </section>

      {selectedUnit !== 'all' && (
        <div className="unit-intro-banner" style={{ '--unit-color': UNITS.find((unit) => unit.id === selectedUnit)?.color } as CSSProperties}>
          <Sparkles size={18} />
          <p>
            <strong>{UNITS.find((unit) => unit.id === selectedUnit)?.title}：</strong>
            {UNITS.find((unit) => unit.id === selectedUnit)?.description}
          </p>
        </div>
      )}

      <section className="lesson-grid">
        {filtered.map((lesson) => {
          const done = progress.completedLessons.includes(lesson.id);
          const score = progress.quizScores[lesson.id];
          const unit = UNITS.find((item) => item.id === lesson.unitId);
          return (
            <article
              key={lesson.id}
              className={`lesson-card ${done ? 'is-complete' : ''}`}
              style={{ '--lesson-color': unit?.color ?? '#4A8DF8' } as CSSProperties}
            >
              <a className="lesson-cover" href={`#/academy/${lesson.id}`} aria-label={`打开课程：${lesson.title}`}>
                <img src={assetUrl(`media/${lesson.cover}`)} alt="" />
                <div className="lesson-cover-gradient" />
                <span className="lesson-order">第 {lesson.order} 课</span>
                <span className="lesson-duration">
                  <Clock3 size={13} /> 约 {lesson.durationMin} 分钟
                </span>
                {done && (
                  <span className="lesson-done-badge">
                    <Check size={14} strokeWidth={3} /> 已学完{typeof score === 'number' ? ` · ${score} 分` : ''}
                  </span>
                )}
                <div className="lesson-cover-title">
                  <span>{lesson.unitTitle}</span>
                  <h2>{lesson.title}</h2>
                  <p>{lesson.subtitle}</p>
                </div>
              </a>
              <div className="lesson-card-body">
                <p className="lesson-desc">{lesson.description}</p>
                <div className="lesson-objectives">
                  {lesson.objectives.slice(0, 2).map((objective) => (
                    <span key={objective}>
                      <Check size={14} strokeWidth={3} /> {objective}
                    </span>
                  ))}
                </div>
                <div className="lesson-card-footer">
                  <div className="lesson-key-chips" aria-label="本课重点按键">
                    {lesson.focusKeys.slice(0, 7).map((key) => {
                      const finger = fingerOfBaseKey(key === 'space' ? ' ' : key);
                      return (
                        <span
                          key={key}
                          className="key-chip"
                          style={{ background: finger.soft, color: finger.color, borderColor: `${finger.color}35` }}
                        >
                          {key === 'space' ? '空格' : key.toUpperCase()}
                        </span>
                      );
                    })}
                  </div>
                  <a className="btn btn-soft lesson-open-btn" href={`#/academy/${lesson.id}`}>
                    {done ? '再学一遍' : '开始学习'}
                    <ArrowRight size={16} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
