import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  Wifi,
  XCircle,
} from 'lucide-react';
import type { UserSettings } from '../types';
import { useApp } from '../context/AppContext';
import { testLlmConnection, validateLlmSettings } from '../lib/llm';
import { DEFAULT_SETTINGS } from '../lib/storage';
import { Modal } from './Modal';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

type TestState =
  | { status: 'idle'; message: string }
  | { status: 'testing'; message: string }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

function getPageAddressForCors(): string {
  if (typeof window === 'undefined') return '当前站点';
  return window.location.protocol === 'http:' || window.location.protocol === 'https:'
    ? window.location.origin
    : 'https://zaleqzzhang.github.io';
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { progress, updateSettings, updateLlmSettings } = useApp();
  const [draft, setDraft] = useState<UserSettings>(progress.settings);
  const [showKey, setShowKey] = useState(false);
  const [testState, setTestState] = useState<TestState>({ status: 'idle', message: '' });
  const pageAddressForCors = getPageAddressForCors();

  useEffect(() => {
    if (open) {
      setDraft({
        ...progress.settings,
        llm: { ...progress.settings.llm },
      });
      setShowKey(false);
      setTestState({ status: 'idle', message: '' });
    }
  }, [open, progress.settings]);

  const setPreference = <K extends Exclude<keyof UserSettings, 'llm'>>(key: K, value: UserSettings[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const setLlm = (key: keyof UserSettings['llm'], value: string) => {
    setDraft((current) => ({
      ...current,
      llm: { ...current.llm, [key]: value },
    }));
    if (testState.status !== 'idle') setTestState({ status: 'idle', message: '' });
  };

  const handleTest = async () => {
    const validationError = validateLlmSettings(draft.llm);
    if (validationError) {
      setTestState({ status: 'error', message: validationError });
      return;
    }
    setTestState({ status: 'testing', message: '正在和老师打招呼…' });
    try {
      await testLlmConnection(draft.llm);
      setTestState({ status: 'success', message: '连接成功！星星老师已经准备好和孩子对话啦。' });
    } catch (error) {
      setTestState({
        status: 'error',
        message: error instanceof Error ? error.message : '连接失败，请检查设置。',
      });
    }
  };

  const handleSave = () => {
    const { llm, ...preferences } = draft;
    updateSettings(preferences);
    updateLlmSettings(llm);
    onClose();
  };

  const resetLlmDefaults = () => {
    setDraft((current) => ({
      ...current,
      llm: { ...DEFAULT_SETTINGS.llm },
    }));
    setTestState({ status: 'idle', message: '' });
  };

  return (
    <Modal open={open} title="设置" onClose={onClose} size="large" className="settings-modal">
      <div className="settings-section">
        <div className="settings-section-title">
          <span className="settings-icon">
            <SlidersHorizontal size={18} />
          </span>
          <div>
            <h3>学习体验</h3>
            <p>调整声音、讲解和语音对话的节奏。</p>
          </div>
        </div>

        <div className="settings-list">
          <div className="setting-row">
            <div>
              <strong>互动音效</strong>
              <span>敲对、通关和升级时播放轻柔提示音。</span>
            </div>
            <Toggle
              checked={draft.sound}
              onChange={(checked) => setPreference('sound', checked)}
              label="互动音效"
            />
          </div>
          <div className="setting-row">
            <div>
              <strong>默认开启语音讲解</strong>
              <span>进入新课时，是否自动播放星星老师的讲解。</span>
            </div>
            <Toggle
              checked={draft.narration}
              onChange={(checked) => setPreference('narration', checked)}
              label="默认开启语音讲解"
            />
          </div>
          <div className="setting-row">
            <div>
              <strong>连续语音对话</strong>
              <span>老师说完后自动继续聆听，适合低年级孩子开口交流。</span>
            </div>
            <Toggle
              checked={draft.continuousVoice}
              onChange={(checked) => setPreference('continuousVoice', checked)}
              label="连续语音对话"
            />
          </div>
          <div className="setting-row setting-row-slider">
            <div>
              <strong>
                <Volume2 size={15} /> 语音朗读速度
              </strong>
              <span>建议从 1.0 倍开始，孩子适应后再慢慢调快。</span>
            </div>
            <div className="rate-control">
              <input
                type="range"
                min="0.75"
                max="1.25"
                step="0.05"
                value={draft.voiceRate}
                onChange={(event) => setPreference('voiceRate', Number(event.target.value))}
                aria-label="语音朗读速度"
              />
              <span>{draft.voiceRate.toFixed(2)}×</span>
            </div>
          </div>
        </div>
      </div>

      <div className="settings-section llm-section">
        <div className="settings-section-title">
          <span className="settings-icon settings-icon-purple">
            <KeyRound size={18} />
          </span>
          <div>
            <h3>大模型语音老师</h3>
            <p>接入兼容 OpenAI Chat Completions 协议的大模型，让星星老师自由回答孩子的问题。</p>
          </div>
          <button type="button" className="text-btn" onClick={resetLlmDefaults}>
            <RotateCcw size={14} /> 恢复默认
          </button>
        </div>

        <div className="llm-grid">
          <label className="form-field">
            <span>接口地址 Base URL</span>
            <input
              type="url"
              value={draft.llm.baseUrl}
              onChange={(event) => setLlm('baseUrl', event.target.value)}
              placeholder="https://api.openai.com/v1"
              spellCheck={false}
            />
            <small>填写到 /v1 这一层，系统会自动拼接 /chat/completions；直接粘贴完整接口地址也可以。</small>
          </label>
          <label className="form-field">
            <span>模型名称</span>
            <input
              type="text"
              value={draft.llm.model}
              onChange={(event) => setLlm('model', event.target.value)}
              placeholder="gpt-4o-mini"
              spellCheck={false}
            />
            <small>填写服务商提供的模型 ID，例如 gpt-4o-mini、deepseek-chat 等。</small>
          </label>
          <label className="form-field form-field-wide">
            <span>API Key</span>
            <div className="password-input">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.llm.apiKey}
                onChange={(event) => setLlm('apiKey', event.target.value)}
                placeholder="sk-…（留空则使用离线星星老师）"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowKey((current) => !current)}
                aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
              >
                {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <small>
              <ShieldCheck size={13} /> Key 只保存在此浏览器本地，不会上传到本站服务器；公共电脑使用后请清空。
            </small>
          </label>
          <label className="form-field">
            <span>语音识别模型（STT）</span>
            <input
              type="text"
              value={draft.llm.sttModel}
              onChange={(event) => setLlm('sttModel', event.target.value)}
              placeholder="whisper-1"
              spellCheck={false}
            />
            <small>浏览器没有内置语音识别时，用 /audio/transcriptions 听写孩子的录音；混元 ASR 的 M4A 等录音会自动转成 WAV。</small>
          </label>
          <label className="form-field">
            <span>语音合成模型（TTS）</span>
            <input
              type="text"
              value={draft.llm.ttsModel}
              onChange={(event) => setLlm('ttsModel', event.target.value)}
              placeholder="gpt-4o-mini-tts"
              spellCheck={false}
            />
            <small>浏览器没有内置朗读时，用 /audio/speech 合成自然语音。</small>
          </label>
          <label className="form-field form-field-wide">
            <span>语音合成音色</span>
            <input
              type="text"
              value={draft.llm.ttsVoice}
              onChange={(event) => setLlm('ttsVoice', event.target.value)}
              placeholder="coral"
              spellCheck={false}
            />
            <small>常见音色：coral（腾讯 Tenlai / OpenAI）、Sulafat（Gemini）、f191_female_cn_tts2.5_flash（混元）；模型与音色需要匹配。</small>
          </label>
        </div>

        <div className="llm-test-row">
          <button
            type="button"
            className="btn btn-soft"
            onClick={handleTest}
            disabled={testState.status === 'testing'}
          >
            {testState.status === 'testing' ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Wifi size={17} />
            )}
            {testState.status === 'testing' ? '正在测试…' : '测试连接'}
          </button>
          {testState.status !== 'idle' && (
            <div className={`test-result test-${testState.status}`} role="status">
              {testState.status === 'success' && <CheckCircle2 size={17} />}
              {testState.status === 'error' && <XCircle size={17} />}
              <span>{testState.message}</span>
            </div>
          )}
        </div>

        <p className="llm-cors-note">
          <strong>连接失败排查：</strong>
          如果使用 Magpie 等本机或自建网关，请先把当前网页地址 <code>{pageAddressForCors}</code>{' '}
          加入网关的跨域白名单。Magpie 可在 <strong>Settings → Network and sharing → Web pages</strong>{' '}
          中添加。如果 Base URL 使用 <code>http://</code> 且不是 localhost，请给网关启用 HTTPS（例如反向代理并配置证书），否则当前 HTTPS 页面会直接拦截；HTTPS 证书需由公开受信任 CA 签发（如 Let&apos;s Encrypt），私有 CA 需要每台设备手动信任。
        </p>

        <div className="privacy-note">
          <ShieldCheck size={18} />
          <p>
            <strong>给家长的小提示：</strong>
            语音识别优先使用浏览器能力；配置语音合成模型后，老师回复优先使用云端自然语音，云端不可用时自动回退到浏览器朗读。使用云端语音时，孩子的录音、语音转写文字和老师回复会发送到您配置的大模型服务商。本站不会索取真实姓名、学校、住址或电话，建议使用专门的受限 API Key 并设置消费额度。
          </p>
        </div>
      </div>

      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          取消
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          保存设置
        </button>
      </div>
    </Modal>
  );
}
