import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import {
  ArrowRight,
  AudioLines,
  Bot,
  CheckCircle2,
  Lightbulb,
  LoaderCircle,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { assetUrl, isSpeechSynthesisSupported, speakText, stopSpeaking } from '../lib/audio';
import {
  buildMessages,
  detectSensitiveInfo,
  getOfflineReply,
  isCloudTtsConfigured,
  requestLlmReply,
  synthesizeSpeech,
  transcribeAudio,
  type TeacherAction,
} from '../lib/llm';
import { NarrationButton } from '../components/NarrationButton';

interface ChatMessageUI {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
  action?: TeacherAction;
  source?: 'offline' | 'llm' | 'safety' | 'greeting';
  notice?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorLike extends Event {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const CHAT_STORAGE_KEY = ['xingya', 'teacher', 'chat', 'v1'].join('-');

const QUICK_PROMPTS = [
  '为什么手指要放在基准键？',
  '总按错键怎么办？',
  '给我一个 1 分钟小挑战',
  '怎样打得更快？',
  '讲个打字小故事',
];

function timeLabel(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const speechWindow = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

function makeGreeting(name: string): ChatMessageUI {
  return {
    id: 'greeting',
    role: 'assistant',
    content: `嗨，${name}！我是星星老师。今天想聊点什么？是坐姿、手指分工，还是怎样打得更快更准呢？点一下话筒说给我听，或者直接打字也可以。`,
    time: timeLabel(),
    source: 'greeting',
  };
}

function loadChat(name: string): ChatMessageUI[] {
  try {
    const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [makeGreeting(name)];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [makeGreeting(name)];
    const valid = parsed.filter(
      (item): item is ChatMessageUI =>
        typeof item === 'object' &&
        item !== null &&
        'role' in item &&
        'content' in item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string',
    );
    return valid.length > 0 ? valid.slice(-30) : [makeGreeting(name)];
  } catch {
    return [makeGreeting(name)];
  }
}

function speechErrorMessage(code?: string): string {
  if (code === 'not-allowed' || code === 'service-not-allowed') {
    return '麦克风权限没有打开。请点击浏览器地址栏旁的小图标允许麦克风，或者先用文字和老师聊天。';
  }
  if (code === 'no-speech') return '老师没有听清，可以再点一下话筒，靠近一点慢慢说。';
  if (code === 'audio-capture') return '没有找到可用的麦克风，请检查设备，或者先用文字输入。';
  if (code === 'network') return '浏览器的语音识别服务暂时连不上，可以先用文字输入，或稍后再试。';
  return '语音识别暂时没有成功，可以再试一次，或者直接用文字和老师聊天。';
}

export function TeacherPage() {
  const { progress, updateSettings } = useApp();
  const [messages, setMessages] = useState<ChatMessageUI[]>(() => loadChat(progress.profile.name));
  const [input, setInput] = useState('');
  const [interim, setInterim] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [voiceError, setVoiceError] = useState('');
  const [notice, setNotice] = useState('');
  const voiceSupported = Boolean(getRecognitionCtor());
  const ttsSupported = isSpeechSynthesisSupported();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const sendMessageRef = useRef<(text: string, source: 'voice' | 'text') => void>(() => undefined);
  const startListeningRef = useRef<() => void>(() => undefined);
  const startCloudRecordingRef = useRef<() => void>(() => undefined);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef(0);
  const cloudAudioRef = useRef<HTMLAudioElement | null>(null);
  const cloudAudioUrlRef = useRef<string | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);
  const micRequestRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const speechTokenRef = useRef(0);
  const lastInputSourceRef = useRef<'voice' | 'text'>('text');
  const mountedRef = useRef(true);
  const sendingRef = useRef(false);
  const transcribingRef = useRef(false);
  const continuousRef = useRef(progress.settings.continuousVoice);
  const speakRepliesRef = useRef(speakReplies);
  const settingsRef = useRef(progress.settings);
  const progressRef = useRef(progress);
  sendingRef.current = sending;
  transcribingRef.current = transcribing;
  continuousRef.current = progress.settings.continuousVoice;
  speakRepliesRef.current = speakReplies;
  settingsRef.current = progress.settings;
  progressRef.current = progress;

  const llmConfigured = Boolean(progress.settings.llm.apiKey.trim());
  const cloudTtsConfigured = isCloudTtsConfigured(progress.settings.llm);
  const llmModel = progress.settings.llm.model.trim() || '未设置模型';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      speechTokenRef.current += 1;
      stopSpeaking();
      speechAbortRef.current?.abort();
      abortRef.current?.abort();
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        if (recorder.state !== 'inactive') recorder.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (cloudAudioRef.current) {
        cloudAudioRef.current.onended = null;
        cloudAudioRef.current.onerror = null;
        cloudAudioRef.current.pause();
        cloudAudioRef.current = null;
      }
      if (cloudAudioUrlRef.current) {
        URL.revokeObjectURL(cloudAudioUrlRef.current);
        cloudAudioUrlRef.current = null;
      }
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Chat persistence is optional.
    }
    const chatContainer = chatMessagesRef.current;
    if (chatContainer) {
      chatContainer.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, sending, interim]);

  const stopTeacherSpeech = () => {
    speechTokenRef.current += 1;
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    stopSpeaking();
    if (cloudAudioRef.current) {
      cloudAudioRef.current.onended = null;
      cloudAudioRef.current.onerror = null;
      cloudAudioRef.current.pause();
      cloudAudioRef.current = null;
    }
    if (cloudAudioUrlRef.current) {
      URL.revokeObjectURL(cloudAudioUrlRef.current);
      cloudAudioUrlRef.current = null;
    }
    if (mountedRef.current) setSpeaking(false);
  };

  const startListening = () => {
    if (sendingRef.current || transcribingRef.current) return;
    const Recognition = getRecognitionCtor();
    if (!Recognition) {
      if (settingsRef.current.llm.apiKey.trim()) {
        startCloudRecordingRef.current();
      } else {
        setVoiceError('当前浏览器不支持内置语音识别。请先点击“老师设置”接入大模型，使用云端听写，或者先用文字和老师聊天。');
      }
      return;
    }
    stopTeacherSpeech();
    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setVoiceError('');
    setNotice('');
    setInterim('');

    const recognition = new Recognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    let finalSent = false;

    recognition.onstart = () => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      setListening(true);
      setVoiceError('');
    };

    recognition.onresult = (event) => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      let finalText = '';
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) finalText += transcript;
        else interimText += transcript;
      }
      setInterim(interimText);
      if (finalText.trim() && !finalSent) {
        finalSent = true;
        const spoken = finalText.trim();
        setInterim('');
        setListening(false);
        recognition.stop();
        sendMessageRef.current(spoken, 'voice');
      }
    };

    recognition.onerror = (event) => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      setListening(false);
      setInterim('');
      if (event.error !== 'aborted') {
        setVoiceError(speechErrorMessage(event.error));
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (mountedRef.current) {
        setListening(false);
        setInterim('');
      }
    };

    try {
      setListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setVoiceError('语音识别没有启动成功，请再点一次话筒，或者先用文字输入。');
    }
  };
  startListeningRef.current = startListening;

  const stopListening = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setListening(false);
      return;
    }
    recognition.stop();
    setListening(false);
    setInterim('');
  };

  const stopCloudRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      setRecording(false);
    }
  };

  const cancelCloudRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;
    audioChunksRef.current = [];
    if (mountedRef.current) setRecording(false);
  };

  const startCloudRecording = async () => {
    if (sendingRef.current || transcribingRef.current || recording || micRequestRef.current) return;
    const currentSettings = settingsRef.current;
    if (!currentSettings.llm.apiKey.trim()) {
      setVoiceError('当前浏览器不支持内置语音识别。请先点击“老师设置”接入大模型，使用云端听写，或者先用文字和老师聊天。');
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError('当前浏览器不支持麦克风录音，可以先用文字输入，或换用最新版 Chrome、Edge。');
      return;
    }
    stopTeacherSpeech();
    setVoiceError('');
    setNotice('');
    setInterim('');

    let stream: MediaStream;
    micRequestRef.current = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      micRequestRef.current = false;
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setVoiceError('麦克风权限没有打开。请点击浏览器地址栏旁的小图标允许麦克风，或者先用文字输入。');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setVoiceError('没有找到可用的麦克风，请检查设备，或者先用文字输入。');
      } else {
        setVoiceError('麦克风没有启动成功，请再试一次，或者先用文字输入。');
      }
      return;
    }
    micRequestRef.current = false;
    if (!mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? '';
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      setVoiceError('当前浏览器无法开始录音，请换用最新版 Chrome 或 Edge，或者先用文字输入。');
      return;
    }

    mediaRecorderRef.current = recorder;
    mediaStreamRef.current = stream;
    audioChunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) audioChunksRef.current.push(event.data);
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((track) => track.stop());
      mediaRecorderRef.current = null;
      mediaStreamRef.current = null;
      if (!mountedRef.current) return;
      setRecording(false);
      setVoiceError('录音时出了点小问题，请再试一次，或者用文字输入。');
    };
    recorder.onstop = () => {
      const chunks = audioChunksRef.current;
      audioChunksRef.current = [];
      stream.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      if (!mountedRef.current) return;
      setRecording(false);

      const duration = performance.now() - recordingStartedAtRef.current;
      const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
      if (duration < 450 || blob.size < 200) {
        setVoiceError('录音太短了，请点一下话筒，多说几个字，再点一下结束。');
        return;
      }

      setTranscribing(true);
      transcribingRef.current = true;
      const controller = new AbortController();
      abortRef.current = controller;
      transcribeAudio(settingsRef.current.llm, blob, controller.signal)
        .then((text) => {
          if (!mountedRef.current) return;
          if (abortRef.current === controller) abortRef.current = null;
          setTranscribing(false);
          transcribingRef.current = false;
          sendMessageRef.current(text, 'voice');
        })
        .catch((error) => {
          if (!mountedRef.current) return;
          if (abortRef.current === controller) abortRef.current = null;
          setTranscribing(false);
          transcribingRef.current = false;
          if (error instanceof DOMException && error.name === 'AbortError') return;
          setVoiceError(error instanceof Error ? error.message : '语音听写没有成功，请再试一次，或者用文字输入。');
        });
    };

    try {
      recorder.start(250);
      recordingStartedAtRef.current = performance.now();
      setRecording(true);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      mediaRecorderRef.current = null;
      mediaStreamRef.current = null;
      setRecording(false);
      setVoiceError('录音没有启动成功，请再试一次，或者先用文字输入。');
    }
  };
  startCloudRecordingRef.current = () => {
    void startCloudRecording();
  };

  const speakReply = (text: string, allowAutoListen: boolean) => {
    if (!speakRepliesRef.current) return;
    stopTeacherSpeech();
    if (mountedRef.current) setNotice('');
    speechTokenRef.current += 1;
    const token = speechTokenRef.current;
    const settings = settingsRef.current;

    const finishSpeech = () => {
      if (!mountedRef.current || speechTokenRef.current !== token) return;
      setSpeaking(false);
      if (
        allowAutoListen &&
        continuousRef.current &&
        lastInputSourceRef.current === 'voice' &&
        !sendingRef.current &&
        !transcribingRef.current &&
        mountedRef.current
      ) {
        window.setTimeout(() => {
          if (mountedRef.current && !sendingRef.current && !transcribingRef.current) startListeningRef.current();
        }, 380);
      }
    };

    const speakWithBrowser = (fallbackReason?: string) => {
      if (!ttsSupported) {
        if (mountedRef.current) {
          setSpeaking(false);
          setNotice(fallbackReason ?? '当前浏览器不支持自动朗读；接入支持语音合成的大模型后，可以开启云端朗读。');
        }
        return false;
      }
      setSpeaking(true);
      const started = speakText(text, {
        rate: settings.voiceRate,
        onStart: () => {
          if (mountedRef.current && speechTokenRef.current === token) setSpeaking(true);
        },
        onEnd: finishSpeech,
        onError: () => {
          if (mountedRef.current && speechTokenRef.current === token) {
            setSpeaking(false);
            setNotice('自动朗读暂时不可用，你仍然可以阅读老师的文字回复。');
          }
        },
      });
      if (!started && mountedRef.current) setSpeaking(false);
      if (started && fallbackReason && mountedRef.current) setNotice(fallbackReason);
      return started;
    };

    if (isCloudTtsConfigured(settings.llm)) {
      setSpeaking(true);
      const controller = new AbortController();
      speechAbortRef.current = controller;
      synthesizeSpeech(settings.llm, text, controller.signal)
        .then((blob) => {
          if (!mountedRef.current || speechTokenRef.current !== token) return;
          if (speechAbortRef.current === controller) speechAbortRef.current = null;
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          cloudAudioRef.current = audio;
          cloudAudioUrlRef.current = url;
          const cleanUp = () => {
            if (cloudAudioRef.current === audio) cloudAudioRef.current = null;
            if (cloudAudioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              cloudAudioUrlRef.current = null;
            }
          };
          let cloudPlaybackFailed = false;
          const fallbackFromCloud = (fallbackReason: string) => {
            if (cloudPlaybackFailed) return;
            cloudPlaybackFailed = true;
            cleanUp();
            if (!mountedRef.current || speechTokenRef.current !== token) return;
            if (!speakWithBrowser(fallbackReason)) {
              setNotice('云端语音合成暂时无法播放，可以先阅读老师的文字回复。');
            }
          };
          audio.onended = () => {
            cleanUp();
            finishSpeech();
          };
          audio.onerror = () => {
            fallbackFromCloud('云端语音播放失败，已改用浏览器朗读。');
          };
          void audio.play().catch(() => {
            fallbackFromCloud(
              '浏览器没有允许自动播放云端语音，已改用浏览器朗读；也可以点消息下方的朗读按钮再试一次。',
            );
          });
        })
        .catch((error) => {
          if (speechAbortRef.current === controller) speechAbortRef.current = null;
          if (!mountedRef.current || speechTokenRef.current !== token) return;
          if (error instanceof DOMException && error.name === 'AbortError') return;
          const reason = error instanceof Error ? error.message : '';
          const fallbackReason = reason
            ? `云端朗读暂时不可用（${reason}），已改用浏览器朗读。`
            : '云端朗读暂时不可用，已改用浏览器朗读。';
          if (!speakWithBrowser(fallbackReason)) {
            setNotice(
              reason
                ? `云端朗读暂时不可用（${reason}），可以先阅读文字回复。`
                : '云端朗读暂时不可用，可以先阅读文字回复。',
            );
          }
        });
      return;
    }

    speakWithBrowser();
  };

  const sendMessage = async (rawText: string, source: 'voice' | 'text') => {
    const text = rawText.trim();
    if (!text || sendingRef.current || transcribingRef.current) return;
    lastInputSourceRef.current = source;
    stopTeacherSpeech();
    cancelCloudRecording();
    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.abort();
      recognitionRef.current = null;
      setListening(false);
    }
    setInput('');
    setInterim('');
    setVoiceError('');
    setNotice('');
    setSending(true);
    sendingRef.current = true;

    const userMessage: ChatMessageUI = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      time: timeLabel(),
    };
    const historyForRequest = messages
      .filter((message) => !message.notice || message.role === 'user')
      .slice(-10)
      .map((message) => ({ role: message.role, content: message.content }));
    setMessages((current) => [...current, userMessage]);

    if (detectSensitiveInfo(text)) {
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      const safetyReply: ChatMessageUI = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content:
          '谢谢你愿意告诉我。不过，电话、住址、密码这些都是要好好保护的小秘密，不要告诉别人，也不用告诉老师哦。我们继续聊打字吧：你今天想先练坐姿、基准键，还是来个小挑战？',
        time: timeLabel(),
        source: 'safety',
      };
      if (!mountedRef.current) return;
      setMessages((current) => [...current, safetyReply]);
      setSending(false);
      sendingRef.current = false;
      speakReply(safetyReply.content, source === 'voice');
      return;
    }

    const currentProgress = progressRef.current;
    const currentSettings = settingsRef.current;
    let reply: ChatMessageUI;

    if (currentSettings.llm.apiKey.trim()) {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const replyText = await requestLlmReply(
          currentSettings.llm,
          buildMessages(historyForRequest, text, currentProgress),
          controller.signal,
        );
        reply = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: replyText,
          time: timeLabel(),
          source: 'llm',
        };
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          if (mountedRef.current) {
            setSending(false);
            sendingRef.current = false;
          }
          return;
        }
        const offline = getOfflineReply(text, {
          name: currentProgress.profile.name,
          gradeBand: currentProgress.profile.gradeBand,
          progress: currentProgress,
        });
        reply = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: offline.text,
          time: timeLabel(),
          action: offline.action,
          source: 'offline',
          notice:
            error instanceof Error
              ? `大模型暂时没有回应（${error.message}），星星老师已自动切换到离线讲解。`
              : '大模型暂时没有回应，星星老师已自动切换到离线讲解。',
        };
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 520));
      const offline = getOfflineReply(text, {
        name: currentProgress.profile.name,
        gradeBand: currentProgress.profile.gradeBand,
        progress: currentProgress,
      });
      reply = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: offline.text,
        time: timeLabel(),
        action: offline.action,
        source: 'offline',
      };
    }

    if (!mountedRef.current) return;
    setMessages((current) => [...current, reply]);
    setSending(false);
    sendingRef.current = false;
    speakReply(reply.content, source === 'voice');
  };
  sendMessageRef.current = (text, source) => {
    void sendMessage(text, source);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (sending || transcribing) return;
    void sendMessage(input, 'text');
  };

  const handleQuickPrompt = (prompt: string) => {
    if (sending || transcribing) return;
    void sendMessage(prompt, 'text');
  };

  const toggleListening = () => {
    if (sending || transcribing) return;
    if (recording) {
      stopCloudRecording();
    } else if (listening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const clearChat = () => {
    stopTeacherSpeech();
    stopListening();
    cancelCloudRecording();
    abortRef.current?.abort();
    setSending(false);
    sendingRef.current = false;
    setTranscribing(false);
    transcribingRef.current = false;
    setVoiceError('');
    setNotice('');
    setInterim('');
    setInput('');
    const greeting = makeGreeting(progress.profile.name);
    setMessages([greeting]);
    try {
      window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  };

  const openSettings = () => {
    window.dispatchEvent(new CustomEvent('xingya:open-settings'));
  };

  const teacherStatus = listening
    ? '正在听你说…'
    : recording
      ? '正在录音，再点一次话筒结束'
      : transcribing
        ? '正在听懂你的话…'
        : sending
          ? '正在认真想怎么讲…'
          : speaking
            ? '正在用声音陪你…'
            : '随时可以开始聊天';

  const capabilityNotices: string[] = [];
  if (!voiceSupported) {
    capabilityNotices.push(
      llmConfigured
        ? '浏览器内置语音识别不可用，点击话筒会使用大模型云端听写（录音会发送到您配置的服务商）。'
        : '浏览器内置语音识别不可用；接入支持语音的大模型后，可点击话筒使用云端听写，也可以先用文字聊天。',
    );
  }
  if (!ttsSupported) {
    capabilityNotices.push(
      llmConfigured
        ? '浏览器内置朗读不可用，老师的回复会使用大模型语音合成。'
        : '浏览器内置朗读不可用；接入支持语音的大模型后，可使用云端朗读。',
    );
  }
  const capabilityNotice = capabilityNotices.join(' ');

  const lastAssistantIndex = messages.reduce(
    (latest, message, index) => (message.role === 'assistant' ? index : latest),
    -1,
  );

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
              <Lightbulb size={16} /> 一次只讲一个小要点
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
                {llmConfigured ? `${llmModel} · 点击可更换` : '无需 Key 也能聊 · 点击接入大模型'}
              </small>
            </span>
            <ArrowRight size={17} />
          </button>
        </aside>

        <section className="teacher-chat-card">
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
              </div>
            </div>
            <div className="chat-head-toggles">
              <button
                type="button"
                className={`chat-toggle ${speakReplies ? 'is-on' : ''}`}
                onClick={() => {
                  const next = !speakReplies;
                  setSpeakReplies(next);
                  if (!next) stopTeacherSpeech();
                }}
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
                              speakRepliesRef.current = true;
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
                  <span>
                    {interim || (recording ? '正在录音，再点一次话筒结束…' : '我在听，请慢慢说…')}
                  </span>
                </div>
                <span className="chat-user-avatar">{progress.profile.name.slice(0, 1)}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-quick-prompts">
            <span>可以这样问</span>
            <div>
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  type="button"
                  key={prompt}
                  onClick={() => handleQuickPrompt(prompt)}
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
