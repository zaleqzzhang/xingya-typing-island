import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Circle,
  Clock3,
  Flame,
  Gamepad2,
  Mic,
  Play,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useApp } from '../context/AppContext';
import { BADGES } from '../data/badges';
import { LESSONS, UNITS, getNextLesson, lessonsInUnit } from '../data/lessons';
import { PRACTICE_MODES } from '../data/practice';
import { assetUrl } from '../lib/audio';
import { localDateKey } from '../lib/typing';
import { NarrationButton } from '../components/NarrationButton';

function greetingForHour(hour: number): string {
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function HomePage() {
  const { progress } = useApp();
  const todayKey = localDateKey();
  const today = progress.dailyActivity[todayKey] ?? { seconds: 0, xp: 0, sessions: 0, lessons: 0 };
  const nextLesson = getNextLesson(progress.completedLessons);
  const completedCount = progress.completedLessons.length;
  const completedUnits = UNITS.filter((unit) => unit.lessonIds.every((id) => progress.completedLessons.includes(id))).length;
  const avgAccuracy =
    progress.sessions.length > 0
      ? Math.round(progress.sessions.reduce((sum, item) => sum + item.accuracy, 0) / progress.sessions.length)
      : 0;
  const bestWpm = progress.sessions.reduce((best, item) => Math.max(best, item.wpm), 0);
  const todayMinutes = Math.floor(today.seconds / 60);
  const earnedBadges = BADGES.filter((badge) => progress.badges.includes(badge.id));
  const greeting = greetingForHour(new Date().getHours());

  const missions = [
    {
      title: '听一节知识小课',
      detail: completedCount >= LESSONS.length ? '全部学完啦，选一节喜欢的复习' : `下一节：${nextLesson.title}`,
      done: today.lessons >= 1,
      href: `#/academy/${nextLesson.id}`,
      action: today.lessons >= 1 ? '再听一节' : '去上课',
      icon: BookOpen,
      color: '#4A8DF8',
    },
    {
      title: '完成一次指法闯关',
      detail: '基准键热身操最适合作为今天的第一步',
      done: today.sessions >= 1,
      href: '#/practice/home-warmup',
      action: today.sessions >= 1 ? '再练一次' : '去闯关',
      icon: Gamepad2,
      color: '#F26B5B',
    },
    {
      title: '让手指练满 10 分钟',
      detail: `今天已练 ${todayMinutes} 分钟，慢慢积累最厉害`,
      done: today.seconds >= 600,
      href: '#/practice/letter-rain',
      action: today.seconds >= 600 ? '继续挑战' : '继续练习',
      icon: Clock3,
      color: '#2FB995',
    },
  ];
  const completedMissions = missions.filter((mission) => mission.done).length;

  return (
    <div className="home-page page-enter">
      <section className="home-greeting">
        <div>
          <span className="page-kicker">
            <Sparkles size={15} /> {greeting}，{progress.profile.name}
          </span>
          <h1>今天想把哪根手指变得更厉害？</h1>
          <p>每天 15 分钟，跟着星芽听一课、闯一关、开口聊一聊，打字就会悄悄变厉害。</p>
        </div>
        <div className="greeting-sticker" aria-hidden="true">
          <span>今日探险</span>
          <strong>{completedMissions}/3</strong>
        </div>
      </section>

      <section className="hero-card">
        <div className="hero-copy">
          <span className="hero-badge">
            <Sparkles size={15} />
            {completedCount === 0 ? '你的打字冒险，从这里启航' : `第 ${Math.min(completedCount + 1, 10)} 站 · 继续出发`}
          </span>
          <h2>
            {completedCount === 0 ? (
              <>
                小小手指，
                <br />
                准备好点亮<span>第一颗星</span>了吗？
              </>
            ) : completedCount >= 10 ? (
              <>
                十节知识课全部完成，
                <br />
                去刷新你的<span>新纪录</span>吧！
              </>
            ) : (
              <>
                下一站：<span>{nextLesson.title}</span>
                <br />
                星芽已经在等你啦！
              </>
            )}
          </h2>
          <p>
            {completedCount === 0
              ? '先学会像小松树一样坐好，再认识 F 和 J 上的小凸起。每一步都只要几分钟，你会发现键盘其实超有趣。'
              : nextLesson.mascotLine}
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary btn-lg" href={`#/academy/${nextLesson.id}`}>
              <Play size={18} fill="currentColor" />
              {completedCount === 0 ? '开始第一课' : completedCount >= 10 ? '复习一节课' : '继续今天的冒险'}
            </a>
            <a className="btn btn-white btn-lg" href="#/practice/home-warmup">
              <Gamepad2 size={18} />
              直接去闯关
            </a>
          </div>
          <div className="hero-mini-stats">
            <div>
              <strong>{completedCount}<small>/10</small></strong>
              <span>知识课</span>
            </div>
            <div>
              <strong>{avgAccuracy > 0 ? `${avgAccuracy}%` : '—'}</strong>
              <span>平均准确率</span>
            </div>
            <div>
              <strong>{bestWpm > 0 ? bestWpm.toFixed(0) : '—'}</strong>
              <span>最高 WPM</span>
            </div>
          </div>
        </div>
        <div className="hero-art">
          <div className="hero-blob" />
          <span className="hero-star star-one">★</span>
          <span className="hero-star star-two">✦</span>
          <span className="hero-star star-three">★</span>
          <img src={assetUrl('media/hero-mascot.webp')} alt="星芽坐在云朵上敲键盘" />
          <div className="hero-float-card float-left">
            <span className="float-icon mint">
              <Target size={17} />
            </span>
            <div>
              <small>今日已练</small>
              <strong>{todayMinutes} 分钟</strong>
            </div>
          </div>
          <div className="hero-float-card float-right">
            <span className="float-icon amber">
              <Flame size={17} fill="currentColor" />
            </span>
            <div>
              <small>连续学习</small>
              <strong>{progress.streak} 天</strong>
            </div>
          </div>
          <div className="hero-mascot-note">
            <span>星芽说</span>
            “先打准，再打快，我陪你慢慢变厉害！”
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">TODAY'S QUEST</span>
            <h2>今日三步走</h2>
            <p>把大目标拆成三个小任务，完成一项就点亮一颗小星星。</p>
          </div>
          <div className="mission-progress">
            <span>今日进度</span>
            <strong>{completedMissions}/3</strong>
          </div>
        </div>
        <div className="mission-grid">
          {missions.map((mission, index) => {
            const Icon = mission.icon;
            return (
              <a
                key={mission.title}
                href={mission.href}
                className={`mission-card ${mission.done ? 'is-done' : ''}`}
                style={{ '--mission-color': mission.color } as CSSProperties}
              >
                <div className="mission-top">
                  <span className="mission-number">0{index + 1}</span>
                  <span className="mission-status">
                    {mission.done ? <Check size={16} strokeWidth={3} /> : <Circle size={16} />}
                    {mission.done ? '已完成' : '待完成'}
                  </span>
                </div>
                <span className="mission-icon">
                  <Icon size={23} />
                </span>
                <h3>{mission.title}</h3>
                <p>{mission.detail}</p>
                <span className="mission-link">
                  {mission.action} <ArrowRight size={16} />
                </span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="home-section world-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">ADVENTURE MAP</span>
            <h2>打字冒险地图</h2>
            <p>从启航准备岛到实战冒险城，五座主题岛、十节互动课，一步一步成为盲打小达人。</p>
          </div>
          <div className="map-summary">
            <Trophy size={17} />
            已解锁 <strong>{completedUnits}</strong> / {UNITS.length} 座岛
          </div>
        </div>

        <div className="world-map">
          <svg className="map-route" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true">
            <path d="M90 300 C 200 40, 340 380, 470 180 S 760 40, 840 250 S 1040 330, 1140 100" />
          </svg>
          {UNITS.map((unit) => {
            const lessons = lessonsInUnit(unit.id);
            const doneCount = lessons.filter((lesson) => progress.completedLessons.includes(lesson.id)).length;
            const percent = Math.round((doneCount / lessons.length) * 100);
            const next = lessons.find((lesson) => !progress.completedLessons.includes(lesson.id)) ?? lessons[0];
            const complete = doneCount === lessons.length;
            return (
              <article
                key={unit.id}
                className={`island-card ${complete ? 'is-complete' : ''}`}
                style={{ '--island-color': unit.color } as CSSProperties}
              >
                <div className="island-cover">
                  <img src={assetUrl(`media/${unit.cover}`)} alt="" />
                  <div className="island-cover-shade" />
                  <span className="island-index">第 {unit.index} 岛</span>
                  <span className="island-status">
                    {complete ? (
                      <>
                        <Check size={14} strokeWidth={3} /> 已通关
                      </>
                    ) : doneCount > 0 ? (
                      `${doneCount}/${lessons.length} 已学`
                    ) : (
                      '等待探索'
                    )}
                  </span>
                  <div className="island-title-overlay">
                    <h3>{unit.title}</h3>
                    <p>{unit.subtitle}</p>
                  </div>
                </div>
                <div className="island-body">
                  <p className="island-desc">{unit.description}</p>
                  <div className="island-progress-row">
                    <div className="progress-track">
                      <span style={{ width: `${percent}%` }} />
                    </div>
                    <strong>{percent}%</strong>
                  </div>
                  <div className="island-lessons">
                    {lessons.map((lesson) => {
                      const done = progress.completedLessons.includes(lesson.id);
                      return (
                        <a
                          key={lesson.id}
                          href={`#/academy/${lesson.id}`}
                          className={`island-lesson-chip ${done ? 'is-done' : ''}`}
                        >
                          {done ? <Check size={13} strokeWidth={3} /> : <span className="chip-dot" />}
                          {lesson.title}
                        </a>
                      );
                    })}
                  </div>
                  <a className="island-cta" href={`#/academy/${next.id}`}>
                    {complete ? '复习这座岛' : doneCount > 0 ? '继续探索' : '登岛出发'}
                    <ChevronRight size={17} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="home-section quick-practice-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">QUICK PLAY</span>
            <h2>今天想玩哪一种？</h2>
            <p>每局只要几分钟，指法提示会一直陪着你。</p>
          </div>
          <a className="text-link" href="#/practice">
            查看全部 6 种玩法 <ArrowRight size={16} />
          </a>
        </div>
        <div className="quick-practice-grid">
          {PRACTICE_MODES.slice(0, 4).map((mode) => (
            <a
              key={mode.id}
              href={`#/practice/${mode.id}`}
              className="quick-mode-card"
              style={{ '--mode-color': mode.accent, '--mode-soft': mode.soft } as CSSProperties}
            >
              <span className="quick-mode-glyph">{mode.glyph}</span>
              <div className="quick-mode-copy">
                <span className="quick-mode-tag">{mode.skills[0]}</span>
                <h3>{mode.title}</h3>
                <p>{mode.tagline}</p>
              </div>
              <span className="quick-mode-go">
                <Play size={16} fill="currentColor" />
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="home-lower-grid">
        <div className="teacher-spotlight">
          <div className="teacher-spotlight-avatar">
            <img src={assetUrl('media/teacher-avatar.webp')} alt="星星老师" />
            <span className="online-badge">
              <i /> 在线
            </span>
          </div>
          <div className="teacher-spotlight-copy">
            <span className="section-kicker">VOICE TEACHER</span>
            <h2>有不懂的？直接问星星老师</h2>
            <p>“为什么手指要放在基准键？”“总按错键怎么办？”点一下话筒，像和老师聊天一样说出来。</p>
            <div className="teacher-spotlight-actions">
              <a className="btn btn-primary" href="#/teacher">
                <Mic size={17} />
                去和老师说话
              </a>
              <NarrationButton
                file="teacher-greeting.m4a"
                text="嗨，小朋友！我是星星老师。今天想聊点什么？是坐姿、手指分工，还是怎样打得更快更准呢？点一下话筒，说给我听吧。"
                label="先听老师打个招呼"
              />
            </div>
          </div>
          <div className="teacher-quote-bubble">
            <span>“</span>
            每个打字高手，都是从慢慢打对开始的。
          </div>
        </div>

        <div className="badge-spotlight">
          <div className="badge-spotlight-head">
            <div>
              <span className="section-kicker">MY BADGES</span>
              <h2>我的成就徽章</h2>
            </div>
            <a href="#/growth" className="text-link">
              全部 <ChevronRight size={15} />
            </a>
          </div>
          <div className="badge-preview-row">
            {earnedBadges.length > 0 ? (
              earnedBadges.slice(-4).map((badge) => (
                <div className="badge-preview" key={badge.id} title={badge.description}>
                  <span style={{ background: `${badge.color}20`, color: badge.color }}>{badge.emoji}</span>
                  <small>{badge.title}</small>
                </div>
              ))
            ) : (
              <div className="badge-empty">
                <span className="badge-empty-icon">
                  <Star size={24} />
                </span>
                <div>
                  <strong>第一枚徽章正在等你</strong>
                  <p>完成第一节课，就能点亮“启航小水手”。</p>
                </div>
              </div>
            )}
          </div>
          <div className="xp-strip">
            <span>
              <Zap size={16} fill="currentColor" /> 累计经验
            </span>
            <strong>{progress.xp} XP</strong>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <span>星芽打字岛 · 让每一次练习都有回应</span>
        <span>共 {LESSONS.length} 节互动知识课 · 6 种闯关模式 · 20 段原声讲解</span>
      </footer>
    </div>
  );
}
