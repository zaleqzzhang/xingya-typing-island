import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  Flame,
  Gamepad2,
  Home,
  Mic,
  Settings,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useHashRoute } from '../hooks/useHashRoute';
import { stopNarration } from '../lib/audio';
import { levelFromXp, localDateKey } from '../lib/typing';
import { Onboarding } from './Onboarding';
import { SettingsModal } from './SettingsModal';
import { LogoMark } from './Stars';
import { TeacherDock } from './TeacherDock';

const NAV_ITEMS = [
  { route: '/home', label: '首页', icon: Home },
  { route: '/academy', label: '打字课堂', icon: BookOpen },
  { route: '/practice', label: '闯关练习', icon: Gamepad2 },
  { route: '/teacher', label: '语音老师', icon: Mic },
  { route: '/growth', label: '成长档案', icon: BarChart3 },
];

const PAGE_LABELS: Record<string, string> = {
  home: '首页',
  academy: '打字课堂',
  practice: '闯关练习',
  teacher: '语音老师',
  growth: '成长档案',
};

const SIDEBAR_STORAGE_KEY = ['xingya', 'sidebar', 'collapsed', 'v1'].join('-');

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function Layout({ children, path }: { children: ReactNode; path: string }) {
  const { progress } = useApp();
  const { segments } = useHashRoute();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const root = segments[0] ?? 'home';
  const isPracticeSession = root === 'practice' && segments.length > 1;
  const todayKey = localDateKey();
  const todaySeconds = progress.dailyActivity[todayKey]?.seconds ?? 0;
  const goalSeconds = Math.max(1, progress.dailyGoalMin * 60);
  const goalPercent = Math.min(100, Math.round((todaySeconds / goalSeconds) * 100));
  const todayMinutes = Math.floor(todaySeconds / 60);
  const level = levelFromXp(progress.xp);

  useEffect(() => {
    stopNarration();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [path]);

  useEffect(() => {
    const openSettings = () => setSettingsOpen(true);
    window.addEventListener('xingya:open-settings', openSettings);
    return () => window.removeEventListener('xingya:open-settings', openSettings);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // Sidebar preference is optional when browser storage is unavailable.
    }
  }, [sidebarCollapsed]);

  return (
    <div
      className={`app-shell ${isPracticeSession ? 'is-focus-route' : ''} ${
        sidebarCollapsed ? 'is-sidebar-collapsed' : ''
      }`}
    >
      <aside className="sidebar" id="primary-sidebar" aria-label="侧边导航">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          aria-label={sidebarCollapsed ? '展开左侧导航栏' : '折叠左侧导航栏'}
          aria-expanded={!sidebarCollapsed}
          aria-controls="primary-sidebar"
          title={sidebarCollapsed ? '展开导航栏' : '折叠导航栏'}
        >
          {sidebarCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </button>

        <a className="brand" href="#/home" aria-label="星芽打字岛首页">
          <LogoMark size={44} />
          <span className="brand-copy">
            <strong>星芽打字岛</strong>
            <small>XINGYA TYPING</small>
          </span>
        </a>

        <div className="sidebar-profile" title={sidebarCollapsed ? progress.profile.name : undefined}>
          <div className="profile-avatar">{progress.profile.name.slice(0, 1)}</div>
          <div>
            <strong>{progress.profile.name}</strong>
            <small>Lv.{level} 打字探险家</small>
          </div>
          <span className="profile-level">{level}</span>
        </div>

        <nav className="sidebar-nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const key = item.route.slice(1);
            const active = root === key;
            return (
              <a
                key={item.route}
                href={`#${item.route}`}
                className={`nav-item ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                data-label={item.label}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <span className="nav-icon">
                  <Icon size={20} strokeWidth={2.1} />
                </span>
                <span>{item.label}</span>
                {key === 'teacher' && <i className="nav-live-dot" />}
              </a>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-goal" title={sidebarCollapsed ? `今日目标 ${goalPercent}%` : undefined}>
          <div className="goal-ring" style={{ background: `conic-gradient(#FF7A66 ${goalPercent * 3.6}deg, #F2E7D8 0deg)` }}>
            <div>
              <strong>{goalPercent}%</strong>
            </div>
          </div>
          <div className="goal-copy">
            <span>今日小目标</span>
            <strong>
              {todayMinutes} / {progress.dailyGoalMin} 分钟
            </strong>
            <small>{goalPercent >= 100 ? '今天的目标完成啦！' : '每天一点点，手指更熟练'}</small>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-settings"
          onClick={() => setSettingsOpen(true)}
          title={sidebarCollapsed ? '设置与语音老师' : undefined}
        >
          <Settings size={18} />
          <span>设置与语音老师</span>
        </button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">
            <a className="mobile-brand" href="#/home" aria-label="星芽打字岛首页">
              <LogoMark size={34} />
              <strong>星芽打字岛</strong>
            </a>
            <span className="topbar-page">{PAGE_LABELS[root] ?? '星芽打字岛'}</span>
          </div>
          <div className="topbar-actions">
            <span className="stat-pill stat-streak" title="连续学习天数">
              <Flame size={16} fill="currentColor" />
              {progress.streak} 天
            </span>
            <span className="stat-pill stat-stars" title="累计小星星">
              <Star size={16} fill="currentColor" />
              {progress.stars}
            </span>
            <button
              type="button"
              className="icon-btn topbar-settings"
              onClick={() => setSettingsOpen(true)}
              aria-label="打开设置"
            >
              <Settings size={19} />
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>

      {!progress.onboarded && <Onboarding />}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <TeacherDock />
    </div>
  );
}
