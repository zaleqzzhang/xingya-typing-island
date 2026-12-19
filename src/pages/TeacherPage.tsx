import type { CSSProperties } from 'react';
import {
  ArrowRight,
  AudioLines,
  Bot,
  CheckCircle2,
  LoaderCircle,
  MessageCircle,
  Mic,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTeacher } from '../context/TeacherContext';
import { assetUrl } from '../lib/audio';
import { NarrationButton } from '../components/NarrationButton';
import { TeacherChatPanel } from '../components/TeacherChatPanel';

export function TeacherPage() {
  const { progress } = useApp();
  const {
    speaking,
    listening,
    recording,
    transcribing,
    sending,
    teacherStatus,
    llmConfigured,
    llmModel,
    cloudTtsConfigured,
    clearChat,
    openSettings,
  } = useTeacher();

  return (
    <div className="teacher-page page-enter">
      <section className="teacher-page-head">
        <div>
          <span className="page-kicker">
            <AudioLines size={15} /> VOICE CLASSROOM
          </span>
          <h1>语音教室</h1>
          <p>直接开口问星星老师，或者用文字聊天。她会先听懂你的问题，再用温柔、具体的话一步一步带你学。</p>
        </div>
        <div className="teacher-head-actions">
          <button type="button" className="btn btn-white" onClick={clearChat}>
            <Trash2 size={17} /> 清空对话
          </button>
          <button type="button" className="btn btn-soft" onClick={openSettings}>
            <Settings size={17} /> 老师设置
          </button>
        </div>
      </section>

      <div className="teacher-layout">
        <aside className="teacher-stage-card">
          <div className="teacher-portrait-wrap">
            <div
              className={`teacher-portrait-ring ${speaking ? 'is-speaking' : ''} ${
                listening || recording ? 'is-listening' : ''
              }`}
            >
              <img src={assetUrl('media/teacher-avatar.webp')} alt="星星老师" />
            </div>
            <span
              className={`teacher-online-pill ${
                speaking || listening || recording || sending || transcribing ? 'is-busy' : ''
              }`}
            >
              <i /> {teacherStatus}
            </span>
          </div>

          <div className="teacher-intro">
            <span className="section-kicker">MEET YOUR TEACHER</span>
            <h2>星星老师</h2>
            <p className="teacher-role">儿童打字启蒙老师 · 陪你把每个小问题弄明白</p>
            <p className="teacher-bio">
              “不急着敲快，我们先让手指找到自己的家。你愿意多试一次，就已经很了不起了。”
            </p>
          </div>

          <div
            className={`voice-wave-card ${speaking ? 'is-speaking' : ''} ${
              listening || recording ? 'is-listening' : ''
            }`}
          >
            <div className="voice-wave-bars" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, index) => (
                <i key={index} style={{ '--wave-index': index } as CSSProperties} />
              ))}
            </div>
            <div className="voice-wave-label">
              {listening ? (
                <>
                  <Mic size={16} /> 正在聆听你的声音…
                </>
              ) : recording ? (
                <>
                  <Mic size={16} /> 正在录音，再点一次话筒结束…
                </>
              ) : transcribing ? (
                <>
                  <LoaderCircle size={16} className="spin" /> 正在听懂你说的话…
                </>
              ) : speaking ? (
                <>
                  <Volume2 size={16} /> 星星老师正在说话
                </>
              ) : (
                <>
                  <Sparkles size={16} /> 点击右侧话筒，和老师打个招呼吧
                </>
              )}
            </div>
          </div>

          <div className="teacher-traits">
            <span>
              <MessageCircle size={16} /> 先鼓励，再引导
            </span>
            <span>
              <Sparkles size={16} /> 一次只讲一个小要点
            </span>
            <span>
              <ShieldCheck size={16} /> 儿童安全对话守护
            </span>
          </div>

          <div className="teacher-greeting-audio">
            <div>
              <strong>听听老师的原声问候</strong>
              <small>高保真中文配音 · 约 13 秒</small>
            </div>
            <NarrationButton
              file="teacher-greeting.m4a"
              text="嗨，小朋友！我是星星老师。今天想聊点什么？是坐姿、手指分工，还是怎样打得更快更准呢？点一下话筒，说给我听吧。"
              label="播放问候"
              playingLabel="正在播放"
              rate={progress.settings.voiceRate}
            />
          </div>

          <button
            type="button"
            className={`teacher-engine-card ${llmConfigured ? 'is-llm' : 'is-offline'}`}
            onClick={openSettings}
          >
            <span className="engine-icon">{llmConfigured ? <Wifi size={20} /> : <Bot size={20} />}</span>
            <span className="engine-copy">
              <strong>{llmConfigured ? '大模型老师已连接' : '离线星星老师'}</strong>
              <small>
                {llmConfigured
                  ? `${llmModel}${cloudTtsConfigured ? ' · 云端朗读' : ''} · 点击可更换`
                  : '无需 Key 也能聊 · 点击接入大模型'}
              </small>
            </span>
            <ArrowRight size={17} />
          </button>
        </aside>

        <TeacherChatPanel variant="full" />
      </div>

      <section className="teacher-bottom-info">
        <div>
          <span className="info-icon mint">
            <Mic size={20} />
          </span>
          <div>
            <strong>语音怎么说？</strong>
            <p>
              点击话筒说话：浏览器支持时直接识别，否则接入大模型后自动使用云端听写。配置云端语音合成后，老师的回复优先使用云端自然语音；云端不可用时自动回退到浏览器朗读。
            </p>
          </div>
        </div>
        <div>
          <span className="info-icon purple">
            <Wifi size={20} />
          </span>
          <div>
            <strong>怎样接入大模型？</strong>
            <p>在“老师设置”中填写兼容 OpenAI Chat Completions 的接口地址、模型和 API Key，保存后立即生效。</p>
          </div>
        </div>
        <div>
          <span className="info-icon coral">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <strong>没有 Key 也能用吗？</strong>
            <p>可以。离线星星老师内置了坐姿、基准键、Shift、拼音、提速、弱键等常见问题的启发式回答。</p>
          </div>
        </div>
      </section>
    </div>
  );
}
