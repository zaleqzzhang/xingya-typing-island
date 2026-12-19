import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  AudioLines,
  Lightbulb,
  LoaderCircle,
  Maximize2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTeacher } from '../context/TeacherContext';
import { assetUrl } from '../lib/audio';

export function TeacherChatPanel({ variant }: { variant: 'full' | 'dock' }) {
  const { progress, updateSettings } = useApp();
  const {
    messages,
    sending,
    listening,
    recording,
    transcribing,
    speaking,
    speakReplies,
    voiceError,
    notice,
    interim,
    llmConfigured,
    llmModel,
    ttsSupported,
    cloudTtsConfigured,
    backgroundAudioSuppressed,
    capabilityNotice,
    quickPrompts,
    lastAssistantIndex,
    sendMessage,
    toggleListening,
    stopTeacherSpeech,
    speakReply,
    setSpeakReplies,
    setComposerFocused,
    closePanel,
    expandToFullPage,
  } = useTeacher();
  const [input, setInput] = useState('');
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const chatContainer = chatMessagesRef.current;
    if (chatContainer) {
      chatContainer.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, sending, interim, variant]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (sending || transcribing) return;
    const text = input.trim();
    if (!text) return;
    setInput('');
    sendMessage(text, 'text');
  };

  return (
    <section
      className={`teacher-chat-card ${variant === 'dock' ? 'teacher-chat-card-dock' : ''}`}
      aria-label={variant === 'dock' ? '星星老师悬浮聊天面板' : '与星星老师聊天'}
    >
      <div className="chat-head">
        <div className="chat-head-person">
          <img src={assetUrl('media/teacher-avatar.webp')} alt="" />
          <div>
            <strong>和星星老师聊聊打字</strong>
            <span>
              <i className={llmConfigured ? 'dot-purple' : 'dot-green'} />
              {llmConfigured ? `大模型模式 · ${llmModel}` : '离线启发式老师 · 即开即用'}
              {cloudTtsConfigured ? ' · 云端朗读' : ''}
            </span>
            {backgroundAudioSuppressed && (
              <small className="chat-audio-muted">
                <VolumeX size={11} /> 背景音已静音
              </small>
            )}
          </div>
        </div>
        <div className="chat-head-toggles">
          <button
            type="button"
            className={`chat-toggle ${speakReplies ? 'is-on' : ''}`}
            onClick={() => setSpeakReplies(!speakReplies)}
            title={cloudTtsConfigured ? '自动朗读老师的回复（优先云端语音）' : '自动朗读老师的回复'}
          >
            {speakReplies ? <Volume2 size={15} /> : <VolumeX size={15} />}
            朗读回复
          </button>
          <button
            type="button"
            className={`chat-toggle ${progress.settings.continuousVoice ? 'is-on' : ''}`}
            onClick={() => updateSettings({ continuousVoice: !progress.settings.continuousVoice })}
            title="老师说完后自动继续聆听"
          >
            <AudioLines size={15} />
            连续对话
          </button>
          {variant === 'dock' && (
            <>
              <button
                type="button"
                className="chat-toggle chat-icon-toggle"
                onClick={expandToFullPage}
                aria-label="展开全屏语音老师"
                title="展开全屏语音老师"
              >
                <Maximize2 size={15} />
              </button>
              <button
                type="button"
                className="chat-toggle chat-icon-toggle"
                onClick={closePanel}
                aria-label="收起语音老师"
                title="收起语音老师"
              >
                <X size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      <div
        className="chat-messages"
        ref={chatMessagesRef}
        role="log"
        aria-live="polite"
        aria-label="与星星老师的对话"
      >
        {messages.map((message, index) => {
          const isAssistant = message.role === 'assistant';
          const messageSource = message.id === 'greeting' ? 'greeting' : (message.source ?? 'offline');
          return (
            <div key={message.id} className={`chat-row chat-row-${message.role}`}>
              {isAssistant && (
                <img className="chat-avatar" src={assetUrl('media/teacher-avatar.webp')} alt="星星老师头像" />
              )}
              <div className="chat-bubble-wrap">
                {message.notice && (
                  <div className="chat-notice">
                    <WifiOff size={14} /> {message.notice}
                  </div>
                )}
                <div className={`chat-bubble chat-bubble-${message.role}`}>
                  <p>{message.content}</p>
                  {message.action && (
                    <a className="chat-action-link" href={`#${message.action.route}`}>
                      {message.action.label}
                      <ArrowRight size={15} />
                    </a>
                  )}
                </div>
                <div className="chat-message-meta">
                  <span>{message.time}</span>
                  {isAssistant && (
                    <span className={`chat-source chat-source-${messageSource}`}>
                      {messageSource === 'llm'
                        ? '大模型老师'
                        : messageSource === 'safety'
                          ? '安全守护'
                          : messageSource === 'greeting'
                            ? '星星老师'
                            : '离线老师'}
                    </span>
                  )}
                  {isAssistant && (ttsSupported || llmConfigured) && (
                    <button
                      type="button"
                      className="chat-read-btn"
                      onClick={() => {
                        if (speaking && index === lastAssistantIndex) {
                          stopTeacherSpeech();
                        } else {
                          setSpeakReplies(true);
                          speakReply(message.content, false);
                        }
                      }}
                      aria-label="朗读这条回复"
                      title="朗读这条回复"
                    >
                      {speaking && index === lastAssistantIndex ? (
                        <Square size={12} fill="currentColor" />
                      ) : (
                        <Volume2 size={14} />
                      )}
                    </button>
                  )}
                </div>
              </div>
              {!isAssistant && <span className="chat-user-avatar">{progress.profile.name.slice(0, 1)}</span>}
            </div>
          );
        })}

        {(sending || transcribing) && (
          <div className="chat-row chat-row-assistant">
            <img className="chat-avatar" src={assetUrl('media/teacher-avatar.webp')} alt="星星老师头像" />
            <div className="chat-bubble chat-bubble-assistant chat-typing">
              <span />
              <span />
              <span />
              <small>{transcribing ? '正在把你说的话写下来…' : '星星老师正在想…'}</small>
            </div>
          </div>
        )}

        {(listening || recording) && (
          <div className="chat-row chat-row-user">
            <div className="chat-bubble chat-bubble-user chat-listening-bubble">
              <Mic size={15} />
              <span>{interim || (recording ? '正在录音，再点一次话筒结束…' : '我在听，请慢慢说…')}</span>
            </div>
            <span className="chat-user-avatar">{progress.profile.name.slice(0, 1)}</span>
          </div>
        )}
      </div>

      <div className="chat-quick-prompts">
        <span>可以这样问</span>
        <div>
          {quickPrompts.map((prompt) => (
            <button
              type="button"
              key={prompt}
              onClick={() => sendMessage(prompt, 'text')}
              disabled={sending || transcribing}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {(voiceError || notice || (!voiceError && capabilityNotice)) && (
        <div className="chat-inline-notice">
          <Lightbulb size={16} />
          <span>{voiceError || notice || capabilityNotice}</span>
        </div>
      )}

      <form className="chat-input-area" onSubmit={handleSubmit}>
        <div className="chat-text-field">
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            placeholder={
              recording
                ? '正在录音，再点一次话筒结束…'
                : listening
                  ? '正在听你说…也可以直接打字'
                  : transcribing
                    ? '正在听懂你说的话…'
                    : '把想问老师的问题打在这里…'
            }
            aria-label="输入想对星星老师说的话"
            disabled={sending || transcribing}
            maxLength={300}
            autoComplete="off"
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={!input.trim() || sending || transcribing}
            aria-label="发送消息"
            title="发送消息"
          >
            {sending || transcribing ? <LoaderCircle size={19} className="spin" /> : <Send size={18} />}
          </button>
        </div>
        <button
          type="button"
          className={`chat-mic-btn ${listening || recording ? 'is-listening' : ''} ${
            speaking ? 'is-speaking' : ''
          }`}
          onClick={toggleListening}
          disabled={sending || transcribing}
          aria-label={recording ? '结束录音并发送' : listening ? '结束说话' : '点击说话'}
          aria-pressed={listening || recording}
        >
          {listening || recording ? <MicOff size={24} /> : <Mic size={24} />}
          <span className="mic-pulse-ring" aria-hidden="true" />
        </button>
        <div className="chat-mic-caption">
          <strong>
            {recording
              ? '正在录音'
              : listening
                ? '正在听…'
                : transcribing
                  ? '正在听写'
                  : speaking
                    ? '老师正在说'
                    : '点击说话'}
          </strong>
          <small>
            {recording
              ? '再点一次结束并发送'
              : listening
                ? '说完会自动发送'
                : speaking
                  ? '可以点停止'
                  : '像和老师聊天一样'}
          </small>
        </div>
      </form>

      <div className="chat-safety-note">
        <ShieldCheck size={15} />
        <span>老师不会要求你说出真实姓名、学校、电话、住址或密码。遇到不舒服的话题，请马上告诉爸爸妈妈或老师。</span>
        {speaking && (
          <button type="button" className="chat-stop-speaking" onClick={stopTeacherSpeech}>
            <Square size={12} fill="currentColor" /> 停止朗读
          </button>
        )}
      </div>
    </section>
  );
}
