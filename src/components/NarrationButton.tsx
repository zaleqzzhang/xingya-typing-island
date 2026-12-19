import { useEffect, useRef, useState } from 'react';
import { Pause, Volume2 } from 'lucide-react';
import { playNarration, speakText, stopNarration, stopSpeaking } from '../lib/audio';

interface NarrationButtonProps {
  file?: string;
  text?: string;
  label?: string;
  playingLabel?: string;
  variant?: 'soft' | 'solid' | 'icon';
  className?: string;
  rate?: number;
}

export function NarrationButton({
  file,
  text,
  label = '听老师讲',
  playingLabel = '正在讲解',
  variant = 'soft',
  className = '',
  rate = 1,
}: NarrationButtonProps) {
  const [playing, setPlaying] = useState(false);
  const mountedRef = useRef(true);
  const sourceRef = useRef<'audio' | 'speech' | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (sourceRef.current === 'audio') stopNarration();
      if (sourceRef.current === 'speech') stopSpeaking();
    };
  }, []);

  const finish = () => {
    if (!mountedRef.current) return;
    sourceRef.current = null;
    setPlaying(false);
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
        if (mountedRef.current) setPlaying(true);
      },
      onEnd: finish,
      onError: finish,
    });
    if (!ok) finish();
  };

  const handleClick = () => {
    if (playing) {
      if (sourceRef.current === 'audio') stopNarration();
      if (sourceRef.current === 'speech') stopSpeaking();
      finish();
      return;
    }

    stopNarration();
    stopSpeaking();
    if (file) {
      sourceRef.current = 'audio';
      setPlaying(true);
      const audio = playNarration(file, {
        onStart: () => {
          if (mountedRef.current) setPlaying(true);
        },
        onEnd: finish,
        onError: fallbackToSpeech,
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
        aria-label={playing ? '停止讲解' : label}
        title={playing ? '停止讲解' : label}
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
