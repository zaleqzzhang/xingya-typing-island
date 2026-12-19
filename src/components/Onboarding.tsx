import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';
import type { GradeBand } from '../types';
import { useApp } from '../context/AppContext';
import { assetUrl } from '../lib/audio';
import { NarrationButton } from './NarrationButton';
import { LogoMark } from './Stars';

const GRADES: Array<{
  id: GradeBand;
  label: string;
  hint: string;
  emoji: string;
  color: string;
}> = [
  { id: 'lower', label: '1–2 年级', hint: '第一次认识键盘，从坐姿和基准键开始', emoji: '🌱', color: '#2FB995' },
  { id: 'middle', label: '3–4 年级', hint: '想打得更准、更快，挑战单词和拼音', emoji: '🚀', color: '#4A8DF8' },
  { id: 'upper', label: '5–6 年级', hint: '练习盲打、长单词和完整短句', emoji: '🏆', color: '#F26B5B' },
];

export function Onboarding() {
  const { completeOnboarding } = useApp();
  const [name, setName] = useState('');
  const [gradeBand, setGradeBand] = useState<GradeBand>('middle');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    completeOnboarding(name.trim() || '小小探险家', gradeBand);
  };

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label="欢迎来到星芽打字岛">
      <div className="onboarding-orb orb-one" />
      <div className="onboarding-orb orb-two" />
      <div className="onboarding-shell">
        <div className="onboarding-visual">
          <div className="onboarding-brand">
            <LogoMark size={46} />
            <div>
              <strong>星芽打字岛</strong>
              <span>XINGYA TYPING ISLAND</span>
            </div>
          </div>

          <div className="onboarding-copy">
            <span className="eyebrow-pill">
              <Sparkles size={15} />
              给 6–12 岁孩子的打字魔法乐园
            </span>
            <h1>
              让每一次敲击，
              <br />
              都变成一颗<span>小星星</span>。
            </h1>
            <p>
              跟着星芽和星星老师，从坐姿、指法到盲打，一关一关解锁。每天 15 分钟，把打字变成孩子期待的游戏时间。
            </p>
          </div>

          <div className="onboarding-mascot-wrap">
            <div className="mascot-speech">
              <span>嗨！我是星芽</span>
              <small>你的打字探险伙伴</small>
            </div>
            <img
              className="onboarding-mascot"
              src={assetUrl('media/hero-mascot.webp')}
              alt="星芽坐在云朵上，开心地敲着键盘"
            />
            <div className="float-chip chip-a">⌨️ 指法提示</div>
            <div className="float-chip chip-b">⭐ 闯关得星</div>
            <div className="float-chip chip-c">🎙️ 语音陪练</div>
          </div>

          <div className="onboarding-trust">
            <span>
              <ShieldCheck size={16} /> 无广告 · 无社交 · 学习记录只存本机
            </span>
            <NarrationButton
              file="welcome.m4a"
              text="你好呀，我是星星老师。欢迎来到星芽打字岛！在这里，每一次认真敲击，都会变成一颗闪亮的小星星。准备好了吗？我们一起出发吧！"
              label="听听星星老师的声音"
              playingLabel="星星老师在说话"
            />
          </div>
        </div>

        <form className="onboarding-form" onSubmit={handleSubmit}>
          <div className="onboarding-form-head">
            <span className="step-label">出发前，先认识一下你</span>
            <h2>欢迎，小小探险家！</h2>
            <p>选一个喜欢的昵称和年级，星芽会为你准备合适的练习。</p>
          </div>

          <label className="field-label" htmlFor="onboarding-name">
            怎么称呼你？
          </label>
          <div className="name-input-wrap">
            <span className="name-input-emoji" aria-hidden="true">
              🙂
            </span>
            <input
              id="onboarding-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 12))}
              placeholder="输入昵称，比如：小星"
              maxLength={12}
              autoComplete="off"
            />
            <span className="char-count">{name.length}/12</span>
          </div>

          <div className="field-label grade-field-label">你在读几年级？</div>
          <div className="grade-options" role="radiogroup" aria-label="选择年级">
            {GRADES.map((grade) => {
              const selected = gradeBand === grade.id;
              return (
                <button
                  type="button"
                  key={grade.id}
                  role="radio"
                  aria-checked={selected}
                  className={`grade-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => setGradeBand(grade.id)}
                  style={{ '--grade-color': grade.color } as React.CSSProperties}
                >
                  <span className="grade-emoji">{grade.emoji}</span>
                  <span className="grade-copy">
                    <strong>{grade.label}</strong>
                    <small>{grade.hint}</small>
                  </span>
                  <span className="grade-check">{selected ? <Check size={16} strokeWidth={3} /> : null}</span>
                </button>
              );
            })}
          </div>

          <div className="onboarding-highlights">
            <span>10 节互动知识课</span>
            <span>6 种指法闯关</span>
            <span>AI 语音老师</span>
          </div>

          <button type="submit" className="btn btn-primary btn-xl onboarding-submit">
            开启我的打字冒险
            <ArrowRight size={20} />
          </button>

          <p className="onboarding-footnote">
            不需要注册账号，也不会收集你的真实姓名。所有进度都保存在这台设备上。
          </p>
        </form>
      </div>
    </div>
  );
}
