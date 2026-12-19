import { useEffect } from 'react';
import { Mic, Sparkles, Volume2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTeacher } from '../context/TeacherContext';
import { useHashRoute } from '../hooks/useHashRoute';
import { assetUrl } from '../lib/audio';
import { TeacherChatPanel } from './TeacherChatPanel';
import { TeacherMiniDock } from './TeacherMiniDock';

export function TeacherDock() {
  const { progress } = useApp();
  const { path } = useHashRoute();
  const {
    panelOpen,
    quickActive,
    unread,
    listening,
    recording,
    speaking,
    openPanel,
    dismissTeacher,
  } = useTeacher();

  useEffect(() => {
    if (!panelOpen && !quickActive) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.teacher-dock')) return;
      dismissTeacher();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [panelOpen, quickActive, dismissTeacher]);

  if (!progress.onboarded || path === '/teacher') return null;

  const voiceActive = listening || recording;
  const label = panelOpen ? '收起星星老师' : '打开星星老师';

  return (
    <div className={`teacher-dock ${panelOpen || quickActive ? 'is-open' : ''}`}>
      {panelOpen && (
        <div className="teacher-dock-panel" id="teacher-dock-panel">
          <TeacherChatPanel variant="dock" />
        </div>
      )}
      <div className="teacher-dock-actions">
        {!panelOpen && <TeacherMiniDock />}
        <button
          type="button"
          className={`teacher-dock-fab ${panelOpen ? 'is-open' : ''} ${
            voiceActive ? 'is-listening' : speaking ? 'is-speaking' : ''
          }`}
          onClick={panelOpen ? dismissTeacher : openPanel}
          aria-label={label}
          aria-expanded={panelOpen}
          aria-controls="teacher-dock-panel"
          title={label}
        >
          <img src={assetUrl('media/teacher-avatar.webp')} alt="" />
          <span className="teacher-dock-state" aria-hidden="true">
            {panelOpen ? (
              <X size={13} />
            ) : voiceActive ? (
              <Mic size={13} />
            ) : speaking ? (
              <Volume2 size={13} />
            ) : (
              <Sparkles size={13} />
            )}
          </span>
          {unread && !panelOpen && <i className="teacher-dock-unread" aria-label="有新回复" />}
        </button>
      </div>
    </div>
  );
}
