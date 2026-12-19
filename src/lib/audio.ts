export type SoundKind = 'click' | 'correct' | 'wrong' | 'complete' | 'levelup' | 'pop';

let audioContext: AudioContext | null = null;
let audioBus: { master: GainNode; compressor: DynamicsCompressorNode; noise: AudioBuffer } | null = null;
let currentNarration: HTMLAudioElement | null = null;
let currentNarrationEnd: (() => void) | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let currentUtteranceChannel: 'background' | 'teacher' | null = null;
let backgroundAudioSuppressed = false;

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
  if (!audioContext) {
    audioContext = new AudioContextCtor();
    audioBus = null;
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function getBus(context: AudioContext) {
  if (audioBus) return audioBus;
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 20;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.18;
  const master = context.createGain();
  master.gain.value = backgroundAudioSuppressed ? 0 : 0.9;
  compressor.connect(master);
  master.connect(context.destination);

  const noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.3), context.sampleRate);
  const channel = noise.getChannelData(0);
  let seed = 20261219;
  for (let index = 0; index < channel.length; index += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    channel[index] = (seed / 4294967296) * 2 - 1;
  }

  audioBus = { master, compressor, noise };
  return audioBus;
}

function disconnectSoundEffectsBus(): void {
  const bus = audioBus;
  if (!bus) return;
  audioBus = null;
  try {
    if (audioContext) {
      const now = audioContext.currentTime;
      bus.master.gain.cancelScheduledValues(now);
      bus.master.gain.setValueAtTime(0, now);
    }
    bus.compressor.disconnect();
    bus.master.disconnect();
  } catch {
    // The audio graph may already be disconnected during page teardown.
  }
}

function connectWithPan(
  context: AudioContext,
  node: AudioNode,
  pan: number,
  destination: AudioNode,
): void {
  if (pan !== 0 && typeof context.createStereoPanner === 'function') {
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    panner.connect(destination);
    return;
  }
  node.connect(destination);
}

function tone(
  context: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  options: { pan?: number; endFrequency?: number; attack?: number } = {},
): void {
  const bus = getBus(context);
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const at = context.currentTime + start;
  const attack = options.attack ?? 0.012;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, at);
  if (options.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFrequency), at + duration);
  }
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain);
  connectWithPan(context, gain, options.pan ?? 0, bus.compressor);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.03);
}

function mallet(
  context: AudioContext,
  frequency: number,
  start: number,
  volume: number,
  pan = 0,
): void {
  tone(context, frequency, start, 0.30, volume, 'sine', { pan, attack: 0.006 });
  tone(context, frequency * 2, start, 0.11, volume * 0.18, 'triangle', { pan });
  tone(context, frequency * 4.02, start, 0.045, volume * 0.20, 'sine', { pan, attack: 0.003 });
}

function bell(
  context: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  volume: number,
  pan = 0,
): void {
  const partials: Array<[number, number, number]> = [
    [1, 1, 1],
    [2.01, 0.34, 0.78],
    [3.03, 0.15, 0.56],
    [4.18, 0.07, 0.40],
  ];
  partials.forEach(([ratio, level, lengthFactor]) => {
    tone(context, frequency * ratio, start, duration * lengthFactor, volume * level, 'sine', {
      pan,
      attack: 0.004,
    });
  });
}

function noiseBurst(
  context: AudioContext,
  start: number,
  duration: number,
  volume: number,
  filterType: BiquadFilterType,
  frequency: number,
  q: number,
  pan = 0,
): void {
  const bus = getBus(context);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const at = context.currentTime + start;
  source.buffer = bus.noise;
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, at);
  filter.Q.setValueAtTime(q, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(filter);
  filter.connect(gain);
  connectWithPan(context, gain, pan, bus.compressor);
  source.start(at);
  source.stop(at + duration + 0.02);
}

function keyTap(context: AudioContext, start = 0, strength = 1, pan = 0): void {
  noiseBurst(context, start, 0.024, 0.034 * strength, 'bandpass', 2100, 0.85, pan);
  noiseBurst(context, start, 0.012, 0.011 * strength, 'highpass', 5200, 0.7, pan);
  tone(context, 155, start, 0.045, 0.042 * strength, 'triangle', {
    pan,
    endFrequency: 112,
    attack: 0.003,
  });
}

export function playSound(kind: SoundKind, enabled = true): void {
  if (!enabled || backgroundAudioSuppressed) return;
  const context = getAudioContext();
  if (!context) return;

  try {
    if (kind === 'click') {
      // A soft, low-volume mechanical key tap for every correct character.
      keyTap(context, 0, 0.92, 0);
    } else if (kind === 'correct') {
      // Warm marimba rise + a tiny glass bell: "you got it" without being loud.
      mallet(context, 783.99, 0, 0.062, -0.22);
      mallet(context, 1046.5, 0.072, 0.066, 0.2);
      bell(context, 1568, 0.145, 0.24, 0.024, 0.12);
      noiseBurst(context, 0.13, 0.09, 0.008, 'highpass', 6200, 0.7, 0.18);
    } else if (kind === 'wrong') {
      // A gentle wooden "tok" and descending soft tones, never a harsh buzzer.
      keyTap(context, 0, 0.7, 0);
      tone(context, 246.94, 0.015, 0.13, 0.04, 'triangle', { pan: -0.12, endFrequency: 207.65 });
      tone(context, 196, 0.12, 0.17, 0.032, 'sine', { pan: 0.12, endFrequency: 174.61 });
    } else if (kind === 'complete') {
      // Pentatonic victory phrase: C5 D5 E5 G5 C6, with alternating stereo.
      const phrase = [523.25, 587.33, 659.25, 783.99, 1046.5];
      phrase.forEach((frequency, index) => {
        mallet(context, frequency, index * 0.075, 0.06 + index * 0.004, index % 2 === 0 ? -0.2 : 0.2);
      });
      bell(context, 1046.5, 0.3, 0.42, 0.032, 0.08);
      noiseBurst(context, 0.29, 0.22, 0.011, 'highpass', 6600, 0.7, 0.15);
    } else if (kind === 'levelup') {
      // Sparkling combo milestone: G5 C6 E6 G6 with glass-bell shimmer.
      const phrase = [783.99, 1046.5, 1318.5, 1568];
      phrase.forEach((frequency, index) => {
        const start = index * 0.062;
        mallet(context, frequency, start, 0.054 + index * 0.005, index % 2 === 0 ? -0.25 : 0.25);
        bell(context, frequency * 2, start + 0.01, 0.26, 0.018, index % 2 === 0 ? 0.28 : -0.28);
      });
      noiseBurst(context, 0.17, 0.2, 0.01, 'highpass', 7000, 0.65, 0);
    } else {
      // Soft bubble-pop for starting a round or leaving a screen.
      tone(context, 587.33, 0, 0.12, 0.058, 'sine', { endFrequency: 880, pan: -0.08, attack: 0.008 });
      mallet(context, 880, 0.025, 0.034, 0.18);
    }
  } catch {
    // Sound effects are optional and should never interrupt learning.
  }
}

export function stopNarration(): void {
  if (currentNarration) {
    const audio = currentNarration;
    const end = currentNarrationEnd;
    currentNarration = null;
    currentNarrationEnd = null;
    audio.pause();
    audio.currentTime = 0;
    end?.();
  }
}

export function playNarration(
  file: string,
  callbacks: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
    onTimeUpdate?: (currentTime: number) => void;
  } = {},
): HTMLAudioElement | null {
  if (backgroundAudioSuppressed) {
    callbacks.onError?.();
    return null;
  }
  if (typeof Audio === 'undefined') return null;
  stopNarration();
  stopBackgroundSpeech();
  const audio = new Audio(assetUrl(`audio/${file}`));
  currentNarration = audio;
  currentNarrationEnd = callbacks.onEnd ?? null;
  audio.preload = 'auto';
  const release = () => {
    if (currentNarration === audio) {
      currentNarration = null;
      currentNarrationEnd = null;
    }
  };
  audio.addEventListener('play', () => callbacks.onStart?.());
  audio.addEventListener('timeupdate', () => callbacks.onTimeUpdate?.(audio.currentTime));
  audio.addEventListener('ended', () => {
    if (currentNarration !== audio) return;
    release();
    callbacks.onEnd?.();
  });
  audio.addEventListener('error', () => {
    if (currentNarration !== audio) return;
    release();
    callbacks.onError?.();
  });
  void audio.play().catch(() => {
    if (currentNarration !== audio) return;
    release();
    callbacks.onError?.();
    callbacks.onEnd?.();
  });
  return audio;
}

export function stopSpeaking(): void {
  currentUtterance = null;
  currentUtteranceChannel = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function stopBackgroundSpeech(): void {
  if (!currentUtterance || currentUtteranceChannel !== 'background') return;
  currentUtterance = null;
  currentUtteranceChannel = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function setBackgroundAudioSuppressed(suppressed: boolean): void {
  if (backgroundAudioSuppressed === suppressed) return;
  backgroundAudioSuppressed = suppressed;
  if (!suppressed) return;
  stopNarration();
  stopBackgroundSpeech();
  disconnectSoundEffectsBus();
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
    foreground?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
): boolean {
  if (backgroundAudioSuppressed && !options.foreground) {
    options.onError?.();
    return false;
  }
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
    if (currentUtterance === utterance) {
      currentUtterance = null;
      currentUtteranceChannel = null;
    }
    options.onEnd?.();
  };
  utterance.onerror = (event) => {
    if (currentUtterance === utterance) {
      currentUtterance = null;
      currentUtteranceChannel = null;
    }
    if (event.error !== 'canceled' && event.error !== 'interrupted') options.onError?.();
    options.onEnd?.();
  };
  currentUtterance = utterance;
  currentUtteranceChannel = options.foreground ? 'teacher' : 'background';
  window.speechSynthesis.speak(utterance);
  return true;
}
