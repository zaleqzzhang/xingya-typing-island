import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from './AppContext';
import { useHashRoute, navigate } from '../hooks/useHashRoute';
import {
  isSpeechSynthesisSupported,
  setBackgroundAudioSuppressed,
  speakText,
  stopSpeaking,
} from '../lib/audio';
import {
  buildPageContext,
  getQuickPrompts,
  isConversationClosingReply,
  isConversationExitIntent,
  isConversationQuestionLike,
  shouldSuppressBackgroundAudio,
} from '../lib/teacher';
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

export interface ChatMessageUI {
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
const PREFERENCES_STORAGE_KEY = ['xingya', 'teacher', 'prefs', 'v1'].join('-');

function readTeacherPreferences(): { speakReplies: boolean } {
  if (typeof window === 'undefined') return { speakReplies: true };
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { speakReplies: true };
    const parsed = JSON.parse(raw) as { speakReplies?: unknown };
    return { speakReplies: typeof parsed.speakReplies === 'boolean' ? parsed.speakReplies : true };
  } catch {
    return { speakReplies: true };
  }
}

function saveTeacherPreferences(preferences: { speakReplies: boolean }): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Preference persistence is optional.
  }
}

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

interface TeacherContextValue {
  messages: ChatMessageUI[];
  sending: boolean;
  listening: boolean;
  recording: boolean;
  transcribing: boolean;
  speaking: boolean;
  speakReplies: boolean;
  voiceError: string;
  notice: string;
  interim: string;
  panelOpen: boolean;
  quickActive: boolean;
  teacherEngaged: boolean;
  teacherAudioActive: boolean;
  backgroundAudioSuppressed: boolean;
  unread: boolean;
  voiceSupported: boolean;
  ttsSupported: boolean;
  llmConfigured: boolean;
  llmModel: string;
  cloudTtsConfigured: boolean;
  capabilityNotice: string;
  teacherStatus: string;
  quickPrompts: string[];
  lastAssistantIndex: number;
  sendMessage: (text: string, source: 'voice' | 'text') => void;
  toggleListening: () => void;
  stopTeacherSpeech: () => void;
  speakReply: (text: string, allowAutoListen: boolean) => void;
  clearChat: () => void;
  setSpeakReplies: (value: boolean) => void;
  setQuickActive: (value: boolean) => void;
  setComposerFocused: (value: boolean) => void;
  openPanel: () => void;
  closePanel: () => void;
  dismissTeacher: () => void;
  resumePractice: () => void;
  expandToFullPage: () => void;
  openSettings: () => void;
  reportPageContext: (context: string | null) => void;
}

const TeacherContext = createContext<TeacherContextValue | null>(null);

function blurTeacherDockFocus(): void {
  if (typeof document === 'undefined') return;
  const active = document.activeElement as HTMLElement | null;
  if (active && (active.closest('.teacher-dock') || active.closest('.teacher-mini'))) {
    active.blur();
  }
}

export function TeacherProvider({ children }: { children: ReactNode }) {
  const { progress } = useApp();
  const { path, segments } = useHashRoute();
  const [messages, setMessages] = useState<ChatMessageUI[]>(() => loadChat(progress.profile.name));
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakReplies, setSpeakRepliesState] = useState(() => readTeacherPreferences().speakReplies);
  const [voiceError, setVoiceError] = useState('');
  const [notice, setNotice] = useState('');
  const [interim, setInterim] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [quickActive, setQuickActiveState] = useState(false);
  const [composerFocused, setComposerFocusedState] = useState(false);
  const [pendingConversationExit, setPendingConversationExit] = useState(false);
  const [unread, setUnread] = useState(false);
  const [pageDetail, setPageDetail] = useState<string | null>(null);

  const voiceSupported = Boolean(getRecognitionCtor());
  const ttsSupported = isSpeechSynthesisSupported();
  const llmConfigured = Boolean(progress.settings.llm.apiKey.trim());
  const cloudTtsConfigured = isCloudTtsConfigured(progress.settings.llm);
  const llmModel = progress.settings.llm.model.trim() || '未设置模型';
  const routePageContext = useMemo(() => buildPageContext(path), [path]);
  const pageContext = pageDetail ?? routePageContext;
  const quickPrompts = useMemo(() => getQuickPrompts(path), [path]);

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
  const panelOpenRef = useRef(panelOpen);
  const quickActiveRef = useRef(quickActive);
  const composerFocusedRef = useRef(composerFocused);
  const pathRef = useRef(path);
  const pageContextRef = useRef(pageContext);
  const exitReplySpokenRef = useRef(false);
  sendingRef.current = sending;
  transcribingRef.current = transcribing;
  continuousRef.current = progress.settings.continuousVoice;
  speakRepliesRef.current = speakReplies;
  settingsRef.current = progress.settings;
  progressRef.current = progress;
  panelOpenRef.current = panelOpen;
  quickActiveRef.current = quickActive;
  composerFocusedRef.current = composerFocused;
  pathRef.current = path;
  pageContextRef.current = pageContext;

  const cancelPendingConversationExit = () => {
    exitReplySpokenRef.current = false;
    setPendingConversationExit(false);
  };

  const backgroundAudioSuppressed = shouldSuppressBackgroundAudio({
    panelOpen,
    quickActive,
    composerFocused,
    listening,
    recording,
    transcribing,
    sending,
    speaking,
  });

  useEffect(() => {
    setBackgroundAudioSuppressed(backgroundAudioSuppressed);
  }, [backgroundAudioSuppressed]);

  useEffect(
    () => () => {
      setBackgroundAudioSuppressed(false);
    },
    [],
  );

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
    cancelPendingConversationExit();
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

  const cancelPendingTeacherWork = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    sendingRef.current = false;
    setTranscribing(false);
    transcribingRef.current = false;
  };

  const startCloudRecording = async () => {
    if (sendingRef.current || transcribingRef.current || recording || micRequestRef.current) return;
    cancelPendingConversationExit();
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
    if (!panelOpenRef.current && !quickActiveRef.current && pathRef.current !== '/teacher') return;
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
        foreground: true,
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
    cancelPendingConversationExit();
    const exitIntent = isConversationExitIntent(text);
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

    const markUnread = () => {
      if (!panelOpenRef.current && !quickActiveRef.current && pathRef.current !== '/teacher') setUnread(true);
    };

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
      markUnread();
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
          buildMessages(historyForRequest, text, currentProgress, pageContextRef.current),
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
    const shouldEndConversation =
      exitIntent || (!isConversationQuestionLike(text) && isConversationClosingReply(reply.content));
    setMessages((current) => [...current, reply]);
    setSending(false);
    sendingRef.current = false;
    markUnread();
    speakReply(reply.content, source === 'voice' && !shouldEndConversation);
    if (shouldEndConversation) setPendingConversationExit(true);
  };
  sendMessageRef.current = (text, source) => {
    void sendMessage(text, source);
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
    cancelPendingConversationExit();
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
    setUnread(false);
    const greeting = makeGreeting(progressRef.current.profile.name);
    setMessages([greeting]);
    try {
      window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  };

  const setSpeakReplies = (value: boolean) => {
    speakRepliesRef.current = value;
    setSpeakRepliesState(value);
    if (!value) stopTeacherSpeech();
  };

  const setQuickActive = (value: boolean) => {
    quickActiveRef.current = value;
    setQuickActiveState(value);
    if (!value) {
      cancelPendingConversationExit();
      composerFocusedRef.current = false;
      setComposerFocusedState(false);
      cancelPendingTeacherWork();
      blurTeacherDockFocus();
      stopListening();
      cancelCloudRecording();
      stopTeacherSpeech();
    }
  };

  const setComposerFocused = (value: boolean) => {
    composerFocusedRef.current = value;
    setComposerFocusedState(value);
  };

  const openPanel = () => {
    cancelPendingConversationExit();
    quickActiveRef.current = false;
    setQuickActiveState(false);
    composerFocusedRef.current = false;
    setComposerFocusedState(false);
    setPanelOpen(true);
    setUnread(false);
  };

  const closePanel = () => {
    cancelPendingConversationExit();
    cancelPendingTeacherWork();
    quickActiveRef.current = false;
    setQuickActiveState(false);
    composerFocusedRef.current = false;
    setComposerFocusedState(false);
    setPanelOpen(false);
    setUnread(false);
    blurTeacherDockFocus();
    stopListening();
    cancelCloudRecording();
    stopTeacherSpeech();
  };

  const dismissTeacher = () => {
    if (panelOpenRef.current) {
      closePanel();
    } else if (quickActiveRef.current) {
      setQuickActive(false);
    } else {
      cancelPendingConversationExit();
      cancelPendingTeacherWork();
      composerFocusedRef.current = false;
      setComposerFocusedState(false);
      blurTeacherDockFocus();
      stopListening();
      cancelCloudRecording();
      stopTeacherSpeech();
    }
  };

  const resumePractice = () => {
    cancelPendingConversationExit();
    blurTeacherDockFocus();
    composerFocusedRef.current = false;
    setComposerFocusedState(false);
    stopListening();
    cancelCloudRecording();
    if (transcribingRef.current) cancelPendingTeacherWork();
  };

  const expandToFullPage = () => {
    cancelPendingConversationExit();
    quickActiveRef.current = false;
    setQuickActiveState(false);
    composerFocusedRef.current = false;
    setComposerFocusedState(false);
    setPanelOpen(false);
    setUnread(false);
    navigate('/teacher');
  };

  const openSettings = () => {
    window.dispatchEvent(new CustomEvent('xingya:open-settings'));
  };

  const reportPageContext = useCallback((context: string | null) => {
    setPageDetail(context);
  }, []);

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
  }, [messages]);

  useEffect(() => {
    saveTeacherPreferences({ speakReplies });
  }, [speakReplies]);

  useEffect(() => {
    setMessages((current) =>
      current.length === 1 && current[0].id === 'greeting' ? [makeGreeting(progress.profile.name)] : current,
    );
  }, [progress.profile.name]);

  useEffect(() => {
    cancelPendingConversationExit();
    const root = segments[0] ?? 'home';
    const focusRoute = (root === 'academy' && segments.length > 1) || (root === 'practice' && segments.length > 1);
    if (path === '/teacher') {
      quickActiveRef.current = false;
      setQuickActiveState(false);
      composerFocusedRef.current = false;
      setComposerFocusedState(false);
      setPanelOpen(false);
      setUnread(false);
      blurTeacherDockFocus();
    } else if (focusRoute) {
      stopTeacherSpeech();
      stopListening();
      cancelCloudRecording();
    }
    // Route changes are the only trigger; helper closures intentionally use the latest render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    if (!pendingConversationExit) {
      exitReplySpokenRef.current = false;
      return;
    }
    if (speaking) {
      exitReplySpokenRef.current = true;
      return;
    }
    if (sending || transcribing) return;
    if (!panelOpen && !quickActive && path !== '/teacher') {
      exitReplySpokenRef.current = false;
      setPendingConversationExit(false);
      return;
    }
    const delay = exitReplySpokenRef.current ? 700 : 2000;
    const timer = window.setTimeout(() => {
      if (!mountedRef.current || speaking || sendingRef.current || transcribingRef.current) return;
      exitReplySpokenRef.current = false;
      setPendingConversationExit(false);
      if (pathRef.current === '/teacher') {
        stopListening();
        cancelCloudRecording();
        setNotice('这次对话结束啦。想继续时，再点话筒或发消息就可以。');
        return;
      }
      if (panelOpenRef.current) {
        closePanel();
      } else if (quickActiveRef.current) {
        setQuickActive(false);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pendingConversationExit, speaking, sending, transcribing, panelOpen, quickActive, path]);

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
  const teacherEngaged = composerFocused;
  const teacherAudioActive = listening || recording || transcribing || speaking;

  const value: TeacherContextValue = {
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
    panelOpen,
    quickActive,
    teacherEngaged,
    teacherAudioActive,
    backgroundAudioSuppressed,
    unread,
    voiceSupported,
    ttsSupported,
    llmConfigured,
    llmModel,
    cloudTtsConfigured,
    capabilityNotice,
    teacherStatus,
    quickPrompts,
    lastAssistantIndex,
    sendMessage: (text, source) => {
      void sendMessage(text, source);
    },
    toggleListening,
    stopTeacherSpeech,
    speakReply,
    clearChat,
    setSpeakReplies,
    setQuickActive,
    setComposerFocused,
    openPanel,
    closePanel,
    dismissTeacher,
    resumePractice,
    expandToFullPage,
    openSettings,
    reportPageContext,
  };

  return <TeacherContext.Provider value={value}>{children}</TeacherContext.Provider>;
}

export function useTeacher(): TeacherContextValue {
  const context = useContext(TeacherContext);
  if (!context) {
    throw new Error('useTeacher must be used inside TeacherProvider.');
  }
  return context;
}
