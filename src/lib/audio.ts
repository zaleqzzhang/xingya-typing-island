export type SoundKind = 'click' | 'correct' | 'wrong' | 'complete' | 'levelup' | 'pop';

let audioContext: AudioContext | null = null;
let currentNarration: HTMLAudioElement | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/?$/, '/')}${path.replace(/^\/+/, '')}`;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioContext) audioContext = new AudioContextCtor();
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function tone(
  context: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, context.currentTime + start);
  gain.gain.setValueAtTime(0.0001, context.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(context.currentTime + start);
  oscillator.stop(context.currentTime + start + duration + 0.02);
}

export function playSound(kind: SoundKind, enabled = true): void {
  if (!enabled) return;
  const context = getAudioContext();
  if (!context) return;

  try {
    if (kind === 'click') {
      tone(context, 520, 0, 0.06, 0.035, 'triangle');
    } else if (kind === 'correct') {
      tone(context, 660, 0, 0.09, 0.055, 'sine');
      tone(context, 880, 0.055, 0.11, 0.045, 'sine');
    } else if (kind === 'wrong') {
      tone(context, 210, 0, 0.12, 0.045, 'triangle');
      tone(context, 170, 0.08, 0.13, 0.035, 'triangle');
    } else if (kind === 'complete') {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        tone(context, frequency, index * 0.09, 0.22, 0.06, 'sine');
      });
    } else if (kind === 'levelup') {
      [659.25, 783.99, 987.77, 1318.5].forEach((frequency, index) => {
        tone(context, frequency, index * 0.08, 0.28, 0.06, 'triangle');
      });
    } else {
      tone(context, 740, 0, 0.07, 0.04, 'sine');
    }
  } catch {
    // Sound effects are optional and should never interrupt learning.
  }
}

export function stopNarration(): void {
  if (currentNarration) {
    currentNarration.pause();
    currentNarration.currentTime = 0;
    currentNarration = null;
  }
}

export function playNarration(
  file: string,
  callbacks: { onStart?: () => void; onEnd?: () => void; onError?: () => void } = {},
): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  stopNarration();
  stopSpeaking();
  const audio = new Audio(assetUrl(`audio/${file}`));
  currentNarration = audio;
  audio.preload = 'auto';
  audio.addEventListener('play', () => callbacks.onStart?.());
  audio.addEventListener('ended', () => {
    if (currentNarration === audio) currentNarration = null;
    callbacks.onEnd?.();
  });
  audio.addEventListener('error', () => {
    if (currentNarration === audio) currentNarration = null;
    callbacks.onError?.();
  });
  void audio.play().catch(() => {
    callbacks.onError?.();
    callbacks.onEnd?.();
  });
  return audio;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  currentUtterance = null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

function pickChineseVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  const chinese = voices.filter((voice) => /^zh([-_]|$)/i.test(voice.lang));
  const preferredNames = ['Flo', 'Xiaoxiao', 'Xiaoyi', 'Yunxi', 'Tingting', 'Meijia', 'Google 普通话', 'Microsoft Xiaoxiao'];
  for (const name of preferredNames) {
    const match = chinese.find((voice) => voice.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }
  return chinese.find((voice) => /zh[-_]CN/i.test(voice.lang)) ?? chinese[0] ?? null;
}

export function speakText(
  text: string,
  options: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
): boolean {
  if (!isSpeechSynthesisSupported()) {
    options.onError?.();
    return false;
  }
  stopNarration();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = Math.min(1.35, Math.max(0.65, options.rate ?? 1));
  utterance.pitch = 1.04;
  utterance.volume = 1;
  const voice = pickChineseVoice();
  if (voice) utterance.voice = voice;
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => {
    if (currentUtterance === utterance) currentUtterance = null;
    options.onEnd?.();
  };
  utterance.onerror = (event) => {
    if (currentUtterance === utterance) currentUtterance = null;
    if (event.error !== 'canceled' && event.error !== 'interrupted') options.onError?.();
    options.onEnd?.();
  };
  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
  return true;
}
