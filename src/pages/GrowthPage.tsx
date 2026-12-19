import { useMemo, useRef, useState, type CSSProperties, type ChangeEvent } from 'react';
import {
  Award,
  BarChart3,
  Brain,
  Check,
  Clock3,
  Download,
  Flame,
  Gauge,
  Lock,
  Pencil,
  RotateCcw,
  Star,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BADGES } from '../data/badges';
import { LESSONS } from '../data/lessons';
import { gradeLabel } from '../data/practice';
import { localDateKey } from '../lib/typing';
import {
  accuracyForChar,
  findWeakKeys,
  levelFromXp,
  xpIntoLevel,
} from '../lib/typing';
import type { GradeBand } from '../types';
import { Modal } from '../components/Modal';
import { Stars } from '../components/Stars';

const HEATMAP_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
];

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function Sparkline({
  values,
  color,
  max,
}: {
  values: number[];
  color: string;
  max?: number;
}) {
  const width = 170;
  const height = 54;
  const padding = 5;
  if (values.length < 2) {
    return (
      <div className="sparkline-empty">
        <TrendingUp size={18} />
        <span>再练一次，就能看到趋势啦</span>
      </div>
    );
  }
  const safeMax = max ?? Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = padding + (index / (values.length - 1)) * (width - padding * 2);
      const y = height - padding - (Math.min(value, safeMax) / safeMax) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPoints = `${padding},${height - padding} ${points} ${width - padding},${height - padding}`;

  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="最近练习趋势">
      <polygon points={areaPoints} fill={color} opacity="0.12" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {values.map((value, index) => {
        const x = padding + (index / (values.length - 1)) * (width - padding * 2);
        const y = height - padding - (Math.min(value, safeMax) / safeMax) * (height - padding * 2);
        return <circle key={index} cx={x} cy={y} r="3.2" fill="white" stroke={color} strokeWidth="2.2" />;
      })}
    </svg>
  );
}

export function GrowthPage() {
  const { progress, updateProfile, importProgress, resetProgress } = useApp();
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(progress.profile.name);
  const [gradeDraft, setGradeDraft] = useState<GradeBand>(progress.profile.gradeBand);
  const [resetOpen, setResetOpen] = useState(false);
  const [dataMessage, setDataMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const level = levelFromXp(progress.xp);
  const levelProgress = xpIntoLevel(progress.xp);
  const weakKeys = findWeakKeys(progress.keyStats, 3);
  const earnedBadges = BADGES.filter((badge) => progress.badges.includes(badge.id));
  const totalSeconds = progress.sessions.reduce((sum, session) => sum + session.durationSec, 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const avgAccuracy =
    progress.sessions.length > 0
      ? Math.round(progress.sessions.reduce((sum, item) => sum + item.accuracy, 0) / progress.sessions.length)
      : 0;
  const bestWpm = progress.sessions.reduce((best, item) => Math.max(best, item.wpm), 0);
  const totalCorrect = progress.sessions.reduce((sum, item) => sum + item.correct, 0);
  const todayKey = localDateKey();

  const weekly = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }).map((_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
      const key = localDateKey(date);
      const seconds = progress.dailyActivity[key]?.seconds ?? 0;
      return {
        key,
        label: WEEKDAY_LABELS[date.getDay()],
        dayNumber: date.getDate(),
        minutes: Math.round((seconds / 60) * 10) / 10,
        isToday: key === todayKey,
      };
    });
  }, [progress.dailyActivity, todayKey]);
  const weeklyMax = Math.max(15, ...weekly.map((day) => day.minutes));
  const weeklyTotal = Math.round(weekly.reduce((sum, day) => sum + day.minutes, 0));

  const recentSessions = progress.sessions.slice(0, 8);
  const accuracyTrend = [...recentSessions].reverse().map((session) => session.accuracy);
  const wpmTrend = [...recentSessions].reverse().map((session) => session.wpm);

  const handleSaveProfile = () => {
    updateProfile({ name: nameDraft, gradeBand: gradeDraft });
    setEditingProfile(false);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `xingya-progress-${todayKey}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setDataMessage('学习档案已导出为 JSON 文件，可以保存到家长设备中备份。');
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const outcome = importProgress(text);
      setDataMessage(outcome.message);
    } catch {
      setDataMessage('文件读取失败，请换一个 JSON 文件再试。');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="growth-page page-enter">
      <section className="growth-head">
        <div>
          <span className="page-kicker">
            <BarChart3 size={15} /> GROWTH JOURNAL
          </span>
          <h1>成长档案</h1>
          <p>每一次练习都会被认真记录：星星、速度、准确率，还有那些正在慢慢变强的小手指。</p>
        </div>
        <div className="growth-head-actions">
          <button type="button" className="btn btn-white" onClick={handleExport}>
            <Download size={17} /> 导出档案
          </button>
          <button type="button" className="btn btn-white" onClick={() => fileInputRef.current?.click()}>
            <Upload size={17} /> 导入档案
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={handleImportFile}
          />
        </div>
      </section>

      {dataMessage && (
        <div className="data-message" role="status">
          <Check size={16} /> {dataMessage}
          <button type="button" onClick={() => setDataMessage('')} aria-label="关闭提示">
            <X size={15} />
          </button>
        </div>
      )}

      <section className="profile-card">
        <div className="profile-card-avatar">
          <span>{progress.profile.name.slice(0, 1)}</span>
          <i>Lv.{level}</i>
        </div>
        <div className="profile-card-main">
          {editingProfile ? (
            <div className="profile-edit-form">
              <input
                type="text"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value.slice(0, 12))}
                maxLength={12}
                aria-label="昵称"
              />
              <select
                value={gradeDraft}
                onChange={(event) => setGradeDraft(event.target.value as GradeBand)}
                aria-label="年级段"
              >
                <option value="lower">1–2 年级</option>
                <option value="middle">3–4 年级</option>
                <option value="upper">5–6 年级</option>
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveProfile}>
                保存
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setNameDraft(progress.profile.name);
                  setGradeDraft(progress.profile.gradeBand);
                  setEditingProfile(false);
                }}
              >
                取消
              </button>
            </div>
          ) : (
            <div className="profile-card-name">
              <h2>{progress.profile.name}</h2>
              <button
                type="button"
                className="profile-edit-btn"
                onClick={() => {
                  setNameDraft(progress.profile.name);
                  setGradeDraft(progress.profile.gradeBand);
                  setEditingProfile(true);
                }}
                aria-label="编辑昵称和年级"
              >
                <Pencil size={14} /> 编辑
              </button>
            </div>
          )}
          <p>
            {gradeLabel(progress.profile.gradeBand)} · 打字探险家 Lv.{level}
          </p>
          <div className="profile-level-row">
            <div className="profile-level-track">
              <span style={{ width: `${levelProgress.percent}%` }} />
            </div>
            <strong>
              {levelProgress.current} / {levelProgress.needed} XP
            </strong>
            <small>距离 Lv.{level + 1} 还差 {levelProgress.needed - levelProgress.current} XP</small>
          </div>
        </div>
        <div className="profile-card-stamp">
          <Trophy size={34} />
          <strong>{earnedBadges.length}</strong>
          <span>枚徽章</span>
        </div>
      </section>

      <section className="growth-stat-grid">
        <div className="growth-stat-card" style={{ '--stat-color': '#FFB323', '--stat-soft': '#FFF2D9' } as CSSProperties}>
          <span className="growth-stat-icon">
            <Star size={22} fill="currentColor" />
          </span>
          <small>累计星星</small>
          <strong>{progress.stars}</strong>
          <p>每次认真练习都有收获</p>
        </div>
        <div className="growth-stat-card" style={{ '--stat-color': '#F26B5B', '--stat-soft': '#FFE8E4' } as CSSProperties}>
          <span className="growth-stat-icon">
            <Flame size={22} fill="currentColor" />
          </span>
          <small>连续学习</small>
          <strong>{progress.streak} <i>天</i></strong>
          <p>最长连续 {progress.bestStreak} 天</p>
        </div>
        <div className="growth-stat-card" style={{ '--stat-color': '#2FB995', '--stat-soft': '#E2F8F2' } as CSSProperties}>
          <span className="growth-stat-icon">
            <Clock3 size={22} />
          </span>
          <small>累计练习</small>
          <strong>{totalMinutes} <i>分钟</i></strong>
          <p>共完成 {progress.sessions.length} 次闯关</p>
        </div>
        <div className="growth-stat-card" style={{ '--stat-color': '#4A8DF8', '--stat-soft': '#E6F0FF' } as CSSProperties}>
          <span className="growth-stat-icon">
            <Target size={22} />
          </span>
          <small>平均准确率</small>
          <strong>{avgAccuracy > 0 ? `${avgAccuracy}%` : '—'}</strong>
          <p>最高速度 {bestWpm > 0 ? `${bestWpm.toFixed(1)} WPM` : '—'}</p>
        </div>
      </section>

      <div className="growth-chart-grid">
        <section className="growth-panel weekly-panel">
          <div className="growth-panel-head">
            <div>
              <span className="section-kicker">THIS WEEK</span>
              <h2>本周练习时间</h2>
            </div>
            <span className="panel-badge">
              <Clock3 size={15} /> 共 {weeklyTotal} 分钟
            </span>
          </div>
          <div className="weekly-chart">
            {weekly.map((day) => {
              const heightPercent = day.minutes > 0 ? Math.max(8, (day.minutes / weeklyMax) * 100) : 3;
              return (
                <div key={day.key} className={`weekly-col ${day.isToday ? 'is-today' : ''}`}>
                  <div className="weekly-bar-area">
                    <span className="weekly-value">{day.minutes > 0 ? `${day.minutes}m` : ''}</span>
                    <div className="weekly-bar" style={{ height: `${heightPercent}%` }}>
                      <i />
                    </div>
                  </div>
                  <div className="weekly-day-label">
                    <strong>{day.isToday ? '今天' : `周${day.label}`}</strong>
                    <small>{day.dayNumber} 日</small>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="weekly-goal-note">
            <Target size={16} />
            <span>
              每天的小目标：<strong>{progress.dailyGoalMin} 分钟</strong>。这周已经坚持练习了{' '}
              <strong>{weekly.filter((day) => day.minutes > 0).length} 天</strong>。
            </span>
          </div>
        </section>

        <section className="growth-panel trend-panel">
          <div className="growth-panel-head">
            <div>
              <span className="section-kicker">TREND</span>
              <h2>最近练习趋势</h2>
            </div>
            <TrendingUp size={22} />
          </div>
          <div className="trend-card-row">
            <div className="trend-item">
              <div>
                <span className="trend-dot mint" />
                <small>准确率</small>
                <strong>{accuracyTrend.length > 0 ? `${accuracyTrend[accuracyTrend.length - 1].toFixed(0)}%` : '—'}</strong>
              </div>
              <Sparkline values={accuracyTrend} color="#2FB995" max={100} />
            </div>
            <div className="trend-item">
              <div>
                <span className="trend-dot coral" />
                <small>速度 WPM</small>
                <strong>{wpmTrend.length > 0 ? wpmTrend[wpmTrend.length - 1].toFixed(1) : '—'}</strong>
              </div>
              <Sparkline values={wpmTrend} color="#F26B5B" />
            </div>
          </div>
          <div className="trend-encouragement">
            <Gauge size={17} />
            <p>
              {progress.sessions.length < 2
                ? '完成两次闯关后，这里会出现你的准确率和速度变化曲线。'
                : accuracyTrend[accuracyTrend.length - 1] >= accuracyTrend[0]
                  ? '你的准确率正在稳稳上升，说明“先打准”的习惯正在养成！'
                  : '速度有起伏很正常，下一次先把准确率稳住，速度会跟上来。'}
            </p>
          </div>
        </section>
      </div>

      <div className="growth-chart-grid growth-heat-grid">
        <section className="growth-panel heatmap-panel">
          <div className="growth-panel-head">
            <div>
              <span className="section-kicker">KEYBOARD HEATMAP</span>
              <h2>我的键盘准确率地图</h2>
            </div>
            <div className="heat-legend">
              <span><i className="heat-high" /> 95% 以上</span>
              <span><i className="heat-mid" /> 85–94%</span>
              <span><i className="heat-low" /> 85% 以下</span>
              <span><i className="heat-none" /> 暂无数据</span>
            </div>
          </div>
          <div className="heatmap-keyboard">
            {HEATMAP_ROWS.map((row, rowIndex) => (
              <div className={`heatmap-row heatmap-row-${rowIndex + 1}`} key={rowIndex}>
                {row.map((key) => {
                  const stat = progress.keyStats[key];
                  const accuracy = accuracyForChar(stat);
                  const heatClass =
                    !stat || stat.attempts === 0
                      ? 'heat-none'
                      : accuracy >= 95
                        ? 'heat-high'
                        : accuracy >= 85
                          ? 'heat-mid'
                          : 'heat-low';
                  return (
                    <div
                      key={key}
                      className={`heat-key ${heatClass}`}
                      title={
                        stat && stat.attempts > 0
                          ? `${key.toUpperCase()}：敲击 ${stat.attempts} 次，错误 ${stat.errors} 次，准确率 ${accuracy}%`
                          : `${key.toUpperCase()}：还没有练习数据`
                      }
                    >
                      <strong>{key.toUpperCase()}</strong>
                      <small>{stat && stat.attempts > 0 ? `${accuracy}%` : '—'}</small>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="heatmap-summary">
            <Brain size={17} />
            {weakKeys.length > 0 ? (
              <p>
                需要多照顾的键：
                {weakKeys.map((key) => (
                  <strong key={key}>{key.toUpperCase()}</strong>
                ))}
                ，去“弱键特训营”把它们练成拿手键吧。
              </p>
            ) : (
              <p>
                {Object.keys(progress.keyStats).length > 0
                  ? '目前没有发现明显弱键，手指分工很均匀。'
                  : '完成一次闯关后，每个键的准确率会点亮在这里。'}
              </p>
            )}
            <a className="btn btn-soft btn-sm" href="#/practice/smart-drill">
              弱键特训 <Brain size={15} />
            </a>
          </div>
        </section>

        <section className="growth-panel summary-side-panel">
          <div className="growth-panel-head">
            <div>
              <span className="section-kicker">LEARNING SNAPSHOT</span>
              <h2>学习小档案</h2>
            </div>
            <Award size={22} />
          </div>
          <div className="snapshot-list">
            <div>
              <span className="snapshot-icon blue">
                <Zap size={18} />
              </span>
              <div>
                <small>累计经验值</small>
                <strong>{progress.xp} XP</strong>
              </div>
            </div>
            <div>
              <span className="snapshot-icon mint">
                <Check size={18} />
              </span>
              <div>
                <small>完成知识课</small>
                <strong>{progress.completedLessons.length} / {LESSONS.length} 节</strong>
              </div>
            </div>
            <div>
              <span className="snapshot-icon amber">
                <Trophy size={18} />
              </span>
              <div>
                <small>正确敲击字符</small>
                <strong>{totalCorrect} 个</strong>
              </div>
            </div>
            <div>
              <span className="snapshot-icon coral">
                <Flame size={18} />
              </span>
              <div>
                <small>最佳连续学习</small>
                <strong>{progress.bestStreak} 天</strong>
              </div>
            </div>
          </div>
          <div className="snapshot-tip">
            <span>今日小建议</span>
            <p>
              {progress.completedLessons.length < LESSONS.length
                ? '先学一节知识课，再去做对应的指法闯关，记忆会更牢。'
                : weakKeys.length > 0
                  ? '做一次弱键特训，准确率会上升得更快。'
                  : '挑战盲打小城堡，试试不看键盘完成一整局。'}
            </p>
            <a className="text-link" href="#/practice">
              去练习 <TrendingUp size={15} />
            </a>
          </div>
        </section>
      </div>

      <section className="growth-panel badges-panel">
        <div className="growth-panel-head">
          <div>
            <span className="section-kicker">BADGE COLLECTION</span>
            <h2>成就徽章墙</h2>
            <p>已点亮 {earnedBadges.length} / {BADGES.length} 枚徽章，每一枚都记录着一次认真练习。</p>
          </div>
          <div className="badge-wall-progress">
            <div className="progress-track progress-track-coral">
              <span style={{ width: `${(earnedBadges.length / BADGES.length) * 100}%` }} />
            </div>
            <strong>{Math.round((earnedBadges.length / BADGES.length) * 100)}%</strong>
          </div>
        </div>
        <div className="badge-wall">
          {BADGES.map((badge) => {
            const earned = progress.badges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`badge-card ${earned ? 'is-earned' : 'is-locked'}`}
                style={{ '--badge-color': badge.color } as CSSProperties}
              >
                <span className="badge-card-emoji">{earned ? badge.emoji : <Lock size={24} />}</span>
                <strong>{badge.title}</strong>
                <small>{badge.description}</small>
                <i>{earned ? '已获得' : '待解锁'}</i>
              </div>
            );
          })}
        </div>
      </section>

      <section className="growth-panel history-panel">
        <div className="growth-panel-head">
          <div>
            <span className="section-kicker">RECENT SESSIONS</span>
            <h2>最近练习记录</h2>
            <p>只保留最近 80 次记录，所有数据都保存在这台设备上。</p>
          </div>
          <button type="button" className="btn btn-soft" onClick={() => setResetOpen(true)}>
            <RotateCcw size={17} /> 重置学习进度
          </button>
        </div>
        {recentSessions.length === 0 ? (
          <div className="history-empty">
            <span>🌱</span>
            <div>
              <strong>还没有练习记录</strong>
              <p>去完成第一次指法闯关，这里就会留下你的第一颗小星星。</p>
            </div>
            <a className="btn btn-primary" href="#/practice/home-warmup">
              去第一次闯关
            </a>
          </div>
        ) : (
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>闯关玩法</th>
                  <th>星级</th>
                  <th>准确率</th>
                  <th>速度</th>
                  <th>用时</th>
                  <th>经验</th>
                </tr>
              </thead>
              <tbody>
                {recentSessions.map((session) => (
                  <tr key={session.id}>
                    <td>
                      {new Date(session.date).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}{' '}
                      <small>
                        {new Date(session.date).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                      </small>
                    </td>
                    <td>
                      <strong>{session.modeLabel}</strong>
                    </td>
                    <td>
                      <Stars count={session.stars} size={16} />
                    </td>
                    <td>
                      <span className={session.accuracy >= 95 ? 'cell-good' : session.accuracy >= 85 ? 'cell-mid' : 'cell-low'}>
                        {session.accuracy}%
                      </span>
                    </td>
                    <td>{session.wpm.toFixed(1)} WPM</td>
                    <td>{session.durationSec} 秒</td>
                    <td>
                      <strong className="cell-xp">+{session.xp} XP</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={resetOpen} title="确定要重置学习进度吗？" onClose={() => setResetOpen(false)} size="small">
        <div className="reset-modal-copy">
          <span className="reset-modal-icon">
            <Trash2 size={24} />
          </span>
          <p>重置后，知识课进度、练习记录、星星、徽章和弱键分析都会清空；声音与大模型设置会保留。此操作无法撤销。</p>
          <p className="reset-modal-hint">建议先点“导出档案”备份，再决定是否重置。</p>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(false)}>
            先不重置
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              resetProgress();
              setResetOpen(false);
            }}
          >
            确认重置
          </button>
        </div>
      </Modal>
    </div>
  );
}
