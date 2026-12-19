import { afterEach, describe, expect, it, vi } from 'vitest';

class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

class FakeAudio {
  src: string;
  preload = '';
  currentTime = 0;
  listeners: Record<string, Array<() => void>> = {};

  constructor(src = '') {
    this.src = src;
  }

  addEventListener(type: string, listener: () => void) {
    (this.listeners[type] ??= []).push(listener);
  }

  pause() {
    return undefined;
  }

  play() {
    return Promise.resolve();
  }
}

function fakeAudioParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

class FakeGainNode {
  gain = fakeAudioParam();
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeCompressorNode {
  threshold = fakeAudioParam();
  knee = fakeAudioParam();
  ratio = fakeAudioParam();
  attack = fakeAudioParam();
  release = fakeAudioParam();
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeOscillatorNode {
  type = 'sine';
  frequency = fakeAudioParam();
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeBufferSourceNode {
  buffer: unknown = null;
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeBiquadFilterNode {
  type = 'lowpass';
  frequency = fakeAudioParam();
  Q = fakeAudioParam();
  connect = vi.fn();
}

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  destination = {};
  gains: FakeGainNode[] = [];
  compressors: FakeCompressorNode[] = [];
  oscillators: FakeOscillatorNode[] = [];

  resume = vi.fn(() => Promise.resolve());

  createDynamicsCompressor() {
    const node = new FakeCompressorNode();
    this.compressors.push(node);
    return node;
  }

  createGain() {
    const node = new FakeGainNode();
    this.gains.push(node);
    return node;
  }

  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }

  createOscillator() {
    const node = new FakeOscillatorNode();
    this.oscillators.push(node);
    return node;
  }

  createBufferSource() {
    return new FakeBufferSourceNode();
  }

  createBiquadFilter() {
    return new FakeBiquadFilterNode();
  }

  createStereoPanner() {
    return { pan: fakeAudioParam(), connect: vi.fn(), disconnect: vi.fn() };
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('background audio suppression', () => {
  it('blocks background narration and sound effects while the teacher is active', async () => {
    const audioCtor = vi.fn();
    const audioContextCtor = vi.fn();
    vi.stubGlobal('Audio', audioCtor);
    vi.stubGlobal('window', { AudioContext: audioContextCtor });

    const audio = await import('./audio');
    audio.setBackgroundAudioSuppressed(true);

    const onError = vi.fn();
    expect(audio.playNarration('lesson.m4a', { onError })).toBeNull();
    expect(onError).toHaveBeenCalledOnce();
    expect(audioCtor).not.toHaveBeenCalled();

    audio.playSound('correct');
    expect(audioContextCtor).not.toHaveBeenCalled();
  });

  it('keeps the teacher voice playing while blocking background speech', async () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    const getVoices = vi.fn(() => []);
    vi.stubGlobal('window', {
      speechSynthesis: { speak, cancel, getVoices },
    });
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);

    const audio = await import('./audio');

    expect(audio.speakText('老师的回复', { foreground: true })).toBe(true);
    expect(speak).toHaveBeenCalledOnce();
    cancel.mockClear();

    audio.setBackgroundAudioSuppressed(true);
    expect(cancel).not.toHaveBeenCalled();

    const onError = vi.fn();
    expect(audio.speakText('背景讲解', { onError })).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(speak).toHaveBeenCalledOnce();
  });

  it('stops a background speech utterance without touching the teacher channel', async () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    const getVoices = vi.fn(() => []);
    vi.stubGlobal('window', {
      speechSynthesis: { speak, cancel, getVoices },
    });
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);

    const audio = await import('./audio');

    expect(audio.speakText('背景讲解')).toBe(true);
    cancel.mockClear();
    audio.stopBackgroundSpeech();
    expect(cancel).toHaveBeenCalledOnce();

    expect(audio.speakText('老师的回复', { foreground: true })).toBe(true);
    cancel.mockClear();
    audio.stopBackgroundSpeech();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('restores background audio after the teacher conversation ends', async () => {
    const audioCtor = vi.fn();
    class CountingAudio extends FakeAudio {
      constructor(src?: string) {
        super(src);
        audioCtor(src);
      }
    }
    vi.stubGlobal('Audio', CountingAudio);

    const audio = await import('./audio');
    audio.setBackgroundAudioSuppressed(true);
    audio.setBackgroundAudioSuppressed(false);

    const onError = vi.fn();
    audio.playNarration('lesson.m4a', { onError });
    expect(onError).not.toHaveBeenCalled();
    expect(audioCtor).toHaveBeenCalledOnce();
  });

  it('silences sound effects that were already scheduled', async () => {
    let createdContext: FakeAudioContext | null = null;
    class CountingAudioContext extends FakeAudioContext {
      constructor() {
        super();
        createdContext = this;
      }
    }
    vi.stubGlobal('window', { AudioContext: CountingAudioContext });

    const audio = await import('./audio');
    audio.playSound('click');
    expect(createdContext).not.toBeNull();
    const context = createdContext as unknown as FakeAudioContext;
    expect(context.oscillators.length).toBeGreaterThan(0);

    audio.setBackgroundAudioSuppressed(true);
    expect(context.compressors[0].disconnect).toHaveBeenCalledOnce();
    expect(context.gains[0].disconnect).toHaveBeenCalledOnce();
  });
});
