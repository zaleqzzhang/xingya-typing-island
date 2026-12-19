import { useEffect, useState, type FormEvent } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useTeacher } from '../context/TeacherContext';
import { assetUrl } from '../lib/audio';

export function TeacherMiniDock() {
  const {
    messages,
    sending,
    listening,
    recording,
    transcribing,
    speaking,
    quickActive,
    interim,
    quickPrompts,
    teacherStatus,
    backgroundAudioSuppressed,
    sendMessage,
    toggleListening,
    stopTeacherSpeech,
    speakReply,
    setQuickActive,
    setComposerFocused,
    openPanel,
  } = useTeacher();
  const [input, setInput] = useState('');
  const latestAssistant = [...messages].reverse().find((message) => message.role === 'assistant');

  useEffect(() => {
    if (!quickActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickActive(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickActive, setQuickActive]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (sending || transcribing) return;
    const text = input.trim();
    if (!text) return;
    setInput('');
    setQuickActive(true);
    sendMessage(text, 'text');
  };

  const bubbleText = listening
    ? interim || '我在听，请慢慢说…'
    : recording
      ? '正在录音，再点一次话筒结束…'
      : transcribing
        ? '正在听懂你说的话…'
        : sending
          ? '星星老师正在想…'
          : latestAssistant?.content ?? '把问题打在这里，或者点话筒说话。';

  return (
    <div className={`teacher-mini ${quickActive ? 'is-open' : ''}`}>
      {quickActive && (
        <div className="teacher-mini-bubble" role="status">
          <div className="teacher-mini-bubble-head">
            <img src={assetUrl('media/teacher-avatar.webp')} alt="" />
            <div>
              <strong>星星老师</strong>
              <small>
                {teacherStatus}
                {backgroundAudioSuppressed ? ' · 背景音已静音' : ''}
              </small>
            </div>
            <button
              type="button"
              className="teacher-mini-close"
              onClick={() => setQuickActive(false)}
              aria-label="收起快捷对话"
              title="收起快捷对话"
            >
              <X size={14} />
            </button>
          </div>
          <p>{bubbleText}</p>
          <div className="teacher-mini-bubble-actions">
            {speaking ? (
              <button type="button" onClick={stopTeacherSpeech}>
                <Square size={12} fill="currentColor" /> 停止朗读
              </button>
            ) : latestAssistant ? (
              <button type="button" onClick={() => speakReply(latestAssistant.content, false)}>
                <Volume2 size={13} /> 朗读
              </button>
            ) : null}
            <button type="button" onClick={openPanel}>
              <Maximize2 size={13} /> 展开对话
            </button>
          </div>
          {!listening && !recording && !transcribing && !sending && !speaking && (
            <div className="teacher-mini-prompts">
              {quickPrompts.slice(0, 3).map((prompt) => (
                <button
                  type="button"
                  key={prompt}
                  onClick={() => {
                    setQuickActive(true);
                    sendMessage(prompt, 'text');
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="teacher-mini-row">
        <form className="teacher-mini-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onFocus={() => {
              setQuickActive(true);
              setComposerFocused(true);
            }}
            onBlur={() => setComposerFocused(false)}
            placeholder={listening ? '正在听你说…' : '问星星老师…'}
            aria-label="快捷问星星老师"
            maxLength={300}
            autoComplete="off"
          />
          <button
            type="submit"
            className="teacher-mini-send"
            disabled={!input.trim() || sending || transcribing}
            aria-label="发送快捷问题"
            title="发送快捷问题"
          >
            <Send size={16} />
          </button>
        </form>
        <button
          type="button"
          className={`teacher-mini-mic ${listening || recording ? 'is-listening' : ''} ${
            speaking ? 'is-speaking' : ''
          }`}
          onClick={() => {
            setQuickActive(true);
            toggleListening();
          }}
          disabled={sending || transcribing}
          aria-label={
            recording
              ? '结束录音并发送'
              : listening
                ? '结束说话'
                : speaking
                  ? '打断老师并说话'
                  : '快捷语音提问'
          }
          aria-pressed={listening || recording}
          title={
            recording
              ? '结束录音并发送'
              : listening
                ? '结束说话'
                : speaking
                  ? '打断老师并说话'
                  : '快捷语音提问'
          }
        >
          {listening || recording ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
      </div>
    </div>
  );
}
