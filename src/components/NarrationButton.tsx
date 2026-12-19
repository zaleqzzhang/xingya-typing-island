import { useEffect, useRef, useState } from 'react';
import { Pause, Volume2 } from 'lucide-react';
import { useTeacher } from '../context/TeacherContext';
import { playNarration, speakText, stopBackgroundSpeech, stopNarration } from '../lib/audio';

interface NarrationButtonProps {
  file?: string;
  text?: string;
  label?: string;
  playingLabel?: string;
  variant?: 'soft' | 'solid' | 'icon';
  className?: string;
  rate?: number;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onTimeUpdate?: (currentTime: number) => void;
}

export function NarrationButton({
  file,
  text,
  label = '听老师讲',
  playingLabel = '正在讲解',
  variant = 'soft',
  className = '',
  rate = 1,
  playing: playingOverride,
  onPlayingChange,
  onTimeUpdate,
}: NarrationButtonProps) {
  const [internalPlaying, setInternalPlaying] = useState(false);
  const playing = playingOverride ?? internalPlaying;
  const { backgroundAudioSuppressed } = useTeacher();
  const mountedRef = useRef(true);
  const sourceRef = useRef<'audio' | 'speech' | null>(null);
  const onPlayingChangeRef = useRef(onPlayingChange);
  onPlayingChangeRef.current = onPlayingChange;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (sourceRef.current === 'audio') {
        stopNarration();
        onPlayingChangeRef.current?.(false);
      }
      if (sourceRef.current === 'speech') {
        stopBackgroundSpeech();
        onPlayingChangeRef.current?.(false);
      }
    };
  }, []);

  const finish = () => {
    if (!mountedRef.current) return;
    sourceRef.current = null;
    setInternalPlaying(false);
    onPlayingChange?.(false);
  };

  const fallbackToSpeech = () => {
    if (!text) {
      finish();
      return;
    }
    const ok = speakText(text, {
      rate,
      onStart: () => {
        sourceRef.current = 'speech';
        if (mountedRef.current) setInternalPlaying(true);
        onPlayingChange?.(true);
      },
      onEnd: finish,
      onError: finish,
    });
    if (!ok) finish();
  };

  const handleClick = () => {
    if (playing) {
      stopNarration();
      stopBackgroundSpeech();
      finish();
      return;
    }

    stopNarration();
    stopBackgroundSpeech();
    if (file) {
      sourceRef.current = 'audio';
      setInternalPlaying(true);
      const audio = playNarration(file, {
        onStart: () => {
          if (mountedRef.current) setInternalPlaying(true);
          onPlayingChange?.(true);
        },
        onEnd: finish,
        onError: fallbackToSpeech,
        onTimeUpdate,
      });
      if (!audio) fallbackToSpeech();
      return;
    }
    fallbackToSpeech();
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        className={`icon-btn narration-icon ${playing ? 'is-playing' : ''} ${className}`}
        onClick={handleClick}
        disabled={backgroundAudioSuppressed}
        aria-label={
          backgroundAudioSuppressed ? '与星星老师聊天时已暂停背景音' : playing ? '停止讲解' : label
        }
        title={backgroundAudioSuppressed ? '与星星老师聊天时已暂停背景音' : playing ? '停止讲解' : label}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Volume2 size={19} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`narration-btn narration-${variant} ${playing ? 'is-playing' : ''} ${className}`}
      onClick={handleClick}
      aria-pressed={playing}
      disabled={backgroundAudioSuppressed}
      title={backgroundAudioSuppressed ? '与星星老师聊天时已暂停背景音' : undefined}
    >
      <span className="narration-btn-icon">
        {playing ? <Pause size={16} fill="currentColor" /> : <Volume2 size={17} />}
      </span>
      <span>{playing ? playingLabel : label}</span>
      {playing && (
        <span className="sound-bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}
