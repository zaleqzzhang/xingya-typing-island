import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildMessages,
  buildLlmEndpoint,
  detectSensitiveInfo,
  encodeWav,
  getOfflineReply,
  isCloudTtsConfigured,
  isHunyuanAsrModel,
  redactPersonalInfo,
  requestLlmReply,
  sanitizeTeacherReply,
  synthesizeSpeech,
  testLlmConnection,
  transcribeAudio,
  validateLlmSettings,
} from './llm';
import type { AppProgress } from '../types';
import { createDefaultProgress } from './storage';

const LLM_SETTINGS = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'sk-test',
  model: 'gpt-4o-mini',
  sttModel: 'whisper-1',
  ttsModel: 'gpt-4o-mini-tts',
  ttsVoice: 'coral',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('child safety helpers', () => {
  it('detects phone numbers, emails, ID-like numbers and password talk', () => {
    expect(detectSensitiveInfo('我的电话是 13800138000')).toBe(true);
    expect(detectSensitiveInfo('我的邮箱是 kid@example.com')).toBe(true);
    expect(detectSensitiveInfo('我的密码是 abc')).toBe(true);
    expect(detectSensitiveInfo('我家住在哪里呀')).toBe(true);
    expect(detectSensitiveInfo('为什么手指要放在基准键？')).toBe(false);
  });

  it('redacts personal information before messages are built for a model', () => {
    expect(redactPersonalInfo('电话 13800138000，邮箱 kid@example.com')).toBe('电话 [已隐藏]，邮箱 [已隐藏]');
    const messages = buildMessages(
      [{ role: 'user', content: '我的电话是 13800138000' }],
      '邮箱是 kid@example.com，基准键是什么？',
    );
    expect(messages[messages.length - 1].content).not.toContain('13800138000');
    expect(messages[messages.length - 1].content).not.toContain('kid@example.com');
    expect(messages[1].content).not.toContain('13800138000');
  });

  it('adds the current page context to the teacher system message', () => {
    const messages = buildMessages([], '这题怎么打？', undefined, '正在闯关《基准键热身操》，当前题目「asdf」');
    expect(messages[0].content).toContain('当前页面：正在闯关《基准键热身操》，当前题目「asdf」');
  });

  it('removes links and markdown from replies and blocks unsafe output', () => {
    const cleaned = sanitizeTeacherReply('## 小提示\n请访问 https://example.com 或发邮件到 a@b.com。**手指要回位**。');
    expect(cleaned).not.toContain('http');
    expect(cleaned).not.toContain('@');
    expect(cleaned).not.toContain('#');
    expect(cleaned).toContain('手指要回位');
    expect(sanitizeTeacherReply('我们聊聊自杀吧')).toContain('超出打字课的范围');
    expect(sanitizeTeacherReply('')).toContain('超出打字课的范围');
  });
});

describe('offline teacher', () => {
  it('answers home-row questions with accurate finger guidance and a practice link', () => {
    const reply = getOfflineReply('基准键是什么呀？', { name: '小星' });
    expect(reply.text).toContain('A S D F');
    expect(reply.text).toContain('J K L ;');
    expect(reply.text).toContain('F 和 J');
    expect(reply.action?.route).toBe('/academy/home-base');
  });

  it('explains Shift using the opposite pinky', () => {
    const reply = getOfflineReply('Shift 怎么打感叹号？');
    expect(reply.text).toContain('另一只手的小指');
    expect(reply.text).toContain('Shift');
  });

  it('uses real weak-key data in encouragement', () => {
    const progress: AppProgress = createDefaultProgress();
    progress.keyStats = { f: { attempts: 20, errors: 8 }, j: { attempts: 20, errors: 2 } };
    const reply = getOfflineReply('我总是按错键怎么办？', { name: '小星', progress });
    expect(reply.text).toContain('F');
    expect(reply.action?.route).toBe('/practice/smart-drill');
  });

  it('gives a short story and a mini challenge when asked', () => {
    expect(getOfflineReply('讲个打字小故事').text).toContain('星芽');
    expect(getOfflineReply('给我一个挑战').action?.route).toBe('/practice/home-warmup');
  });

  it('says goodnight and acknowledges when the child leaves for practice', () => {
    expect(getOfflineReply('晚安', { name: '小星' }).text).toContain('晚安');
    expect(getOfflineReply('我要去练习了', { name: '小星' }).text).toContain('去专心完成');
  });
});

describe('LLM settings validation', () => {
  it('requires a key, a model and a valid HTTP(S) endpoint', () => {
    expect(validateLlmSettings({ ...LLM_SETTINGS, apiKey: '' })).toContain('API Key');
    expect(validateLlmSettings({ ...LLM_SETTINGS, baseUrl: 'not-a-url' })).toContain('格式');
    expect(validateLlmSettings({ ...LLM_SETTINGS, baseUrl: 'ftp://example.com' })).toContain('http');
    expect(validateLlmSettings(LLM_SETTINGS)).toBeNull();
  });

  it('blocks insecure non-loopback HTTP endpoints on an HTTPS page', () => {
    vi.stubGlobal('window', { location: { protocol: 'https:' } });
    expect(
      validateLlmSettings({ ...LLM_SETTINGS, baseUrl: 'http://192.168.1.20:3425/v1' }),
    ).toContain('HTTPS');
    expect(validateLlmSettings({ ...LLM_SETTINGS, baseUrl: 'http://127.0.0.1:3425/v1' })).toBeNull();
    expect(validateLlmSettings({ ...LLM_SETTINGS, baseUrl: 'https://api.openai.com/v1' })).toBeNull();
  });
});

describe('LLM connection compatibility', () => {
  it('uses cloud TTS only when key, model and voice are all configured', () => {
    expect(isCloudTtsConfigured(LLM_SETTINGS)).toBe(true);
    expect(isCloudTtsConfigured({ ...LLM_SETTINGS, apiKey: '   ' })).toBe(false);
    expect(isCloudTtsConfigured({ ...LLM_SETTINGS, ttsModel: '' })).toBe(false);
    expect(isCloudTtsConfigured({ ...LLM_SETTINGS, ttsVoice: '' })).toBe(false);
  });

  it('normalizes base URLs and already-complete endpoint paths', () => {
    expect(buildLlmEndpoint('https://api.openai.com/v1/', '/chat/completions')).toBe(
      'https://api.openai.com/v1/chat/completions',
    );
    expect(buildLlmEndpoint('https://api.openai.com/v1/chat/completions', '/chat/completions')).toBe(
      'https://api.openai.com/v1/chat/completions',
    );
    expect(buildLlmEndpoint('https://api.openai.com/v1/chat/completions/', '/audio/speech')).toBe(
      'https://api.openai.com/v1/audio/speech',
    );
    expect(buildLlmEndpoint('https://api.openai.com/v1/responses', '/chat/completions')).toBe(
      'https://api.openai.com/v1/chat/completions',
    );
  });

  it('sends a Chat Completions request and parses the teacher reply', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: '先打准，再打快。' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const reply = await requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '怎么练？' }]);
    expect(reply).toBe('先打准，再打快。');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.max_tokens).toBe(260);
    expect(body.temperature).toBe(0.65);
  });

  it('retries reasoning models with max_completion_tokens and no temperature', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              message:
                "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.",
            },
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: '连接成功' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    await testLlmConnection({
      ...LLM_SETTINGS,
      baseUrl: 'https://api.openai.com/v1/chat/completions',
      model: 'o3-mini',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [firstUrl] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [secondUrl, secondInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(firstUrl).toBe('https://api.openai.com/v1/chat/completions');
    expect(secondUrl).toBe('https://api.openai.com/v1/chat/completions');
    const secondBody = JSON.parse(String(secondInit.body)) as Record<string, unknown>;
    expect(secondBody.max_completion_tokens).toBeGreaterThanOrEqual(1024);
    expect(secondBody.max_tokens).toBeUndefined();
    expect(secondBody.temperature).toBeUndefined();
  });

  it('accepts legacy choices[0].text responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ text: '手指要回到基准键。' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    await expect(requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '你好' }])).resolves.toBe(
      '手指要回到基准键。',
    );
  });

  it('explains forbidden, missing endpoint and empty-content failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'permission denied' } }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    await expect(requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '你好' }])).rejects.toThrow(
      /403.*跨域/,
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'model not found' } }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    await expect(requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '你好' }])).rejects.toThrow(
      /404.*Base URL/,
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ message: { content: '   ' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    await expect(requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '你好' }])).rejects.toThrow(
      '没有返回文字',
    );
  });

  it('turns browser fetch failures into a CORS and mixed-content hint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(requestLlmReply(LLM_SETTINGS, [{ role: 'user', content: '你好' }])).rejects.toThrow(
      /跨域白名单.*Magpie/,
    );
  });

  it('times out a connection test instead of waiting forever', async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (signal?.aborted) {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            return;
          }
          signal?.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(testLlmConnection(LLM_SETTINGS, 15)).rejects.toThrow('连接测试超时');
  });
});

describe('Hunyuan ASR format compatibility', () => {
  it('detects Hunyuan ASR models', () => {
    expect(isHunyuanAsrModel('free/tencent/hunyuan-asr')).toBe(true);
    expect(isHunyuanAsrModel('tencent/wand-asr-v1')).toBe(false);
  });

  it('encodes PCM samples as a valid WAV container', () => {
    const wav = encodeWav({
      sampleRate: 8000,
      numberOfChannels: 1,
      length: 2,
      getChannelData: () => new Float32Array([0, 0.5]),
    });
    const bytes = new Uint8Array(wav);
    const view = new DataView(wav);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe('WAVE');
    expect(wav.byteLength).toBe(44 + 2 * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(Math.trunc(0.5 * 0x7fff));
  });
});

describe('cloud voice fallbacks', () => {
  it('uploads recorded audio to an OpenAI-compatible transcription endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ text: '基准键是什么' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const audio = new Blob([new Uint8Array(320)], { type: 'audio/webm' });
    const text = await transcribeAudio(LLM_SETTINGS, audio);
    expect(text).toBe('基准键是什么');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/audio/transcriptions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('model')).toBe('whisper-1');
    expect((init.body as FormData).get('language')).toBe('zh');
  });

  it('rejects a recording that is too short before making a network call', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(transcribeAudio(LLM_SETTINGS, new Blob(['x']))).rejects.toThrow('录音太短');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests natural speech from an OpenAI-compatible speech endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array(480), {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const blob = await synthesizeSpeech(LLM_SETTINGS, '先打准，再打快。');
    expect(blob.size).toBe(480);
    expect(blob.type).toContain('audio');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/audio/speech');
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body.model).toBe('gpt-4o-mini-tts');
    expect(body.voice).toBe('coral');
    expect(body.input).toBe('先打准，再打快。');
    expect(body.response_format).toBe('mp3');
  });

  it('uses WAV for Gemini/Hunyuan TTS models and retries when a provider rejects MP3', async () => {
    const geminiFetch = vi.fn().mockResolvedValue(
      new Response(new Uint8Array(480), {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' },
      }),
    );
    vi.stubGlobal('fetch', geminiFetch);
    const geminiBlob = await synthesizeSpeech(
      { ...LLM_SETTINGS, ttsModel: 'free/gemini-3.8-flash-tts', ttsVoice: 'Sulafat' },
      '先打准，再打快。',
    );
    expect(geminiBlob.type).toContain('audio');
    expect(geminiFetch).toHaveBeenCalledTimes(1);
    const [, geminiInit] = geminiFetch.mock.calls[0] as [string, RequestInit];
    expect((JSON.parse(String(geminiInit.body)) as Record<string, string>).response_format).toBe('wav');

    const fallbackFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { message: "Gemini TTS only produces raw PCM16 audio, response_format='mp3' is not supported." },
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array(480), {
          status: 200,
          headers: { 'Content-Type': 'audio/wav' },
        }),
      );
    vi.stubGlobal('fetch', fallbackFetch);
    const fallbackBlob = await synthesizeSpeech(LLM_SETTINGS, '先打准，再打快。');
    expect(fallbackBlob.size).toBe(480);
    expect(fallbackFetch).toHaveBeenCalledTimes(2);
    const [, fallbackInit] = fallbackFetch.mock.calls[1] as [string, RequestInit];
    expect((JSON.parse(String(fallbackInit.body)) as Record<string, string>).response_format).toBe('wav');

    const hunyuanFetch = vi.fn().mockResolvedValue(
      new Response(new Uint8Array(480), {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' },
      }),
    );
    vi.stubGlobal('fetch', hunyuanFetch);
    await synthesizeSpeech(
      {
        ...LLM_SETTINGS,
        ttsModel: 'free/tencent/hunyuan-tts-2.5',
        ttsVoice: 'f191_female_cn_tts2.5_flash',
      },
      '先打准，再打快。',
    );
    expect(hunyuanFetch).toHaveBeenCalledTimes(1);
    const [, hunyuanInit] = hunyuanFetch.mock.calls[0] as [string, RequestInit];
    expect((JSON.parse(String(hunyuanInit.body)) as Record<string, string>).response_format).toBe('wav');
  });

  it('reports a clear error when a provider does not offer the voice endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })));
    await expect(synthesizeSpeech(LLM_SETTINGS, '你好')).rejects.toThrow('不支持这个语音接口');
  });
});
