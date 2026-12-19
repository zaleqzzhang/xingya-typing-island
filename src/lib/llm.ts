import type { AppProgress, GradeBand, LlmSettings } from '../types';
import { findWeakKeys } from './typing';
import { isConversationExitIntent } from './teacher';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TeacherAction {
  label: string;
  route: string;
}

export interface OfflineReply {
  text: string;
  action?: TeacherAction;
}

export const TEACHER_SYSTEM_PROMPT = `你是“星星老师”，一位经验丰富、温柔耐心的小学电脑打字老师，正在“星芽打字岛”里陪伴 6–12 岁的孩子学习键盘打字。

你的教学风格：
1. 用中文回答，每次 2–4 句短句，口语化、具体、有画面感，适合小学生听懂。
2. 多鼓励、不责备、不比较；先肯定孩子的努力，再给一个可执行的小建议。
3. 善用提问引导孩子自己发现答案，而不是一次灌输很多知识。
4. 内容必须准确：基准键是 A S D F 和 J K L ;；F、J 上有定位凸起；敲完键要回到基准键；Shift 要用另一只手的小指；先准确后速度。
5. 如果孩子问与打字、电脑、学习习惯无关的问题，用一句话温和地把话题带回打字学习。
6. 不索取、不记录孩子的真实姓名、学校、住址、电话、密码等隐私；不引导孩子离开本网站、不推荐外部链接或商品、不要求见面或私下联系。
7. 不讨论暴力、恐怖、成人、赌博、药物等不适合儿童的话题；遇到让你不舒服或危险的话题，要建议孩子马上告诉爸爸妈妈或老师。
8. 不要使用 Markdown 标题、表格或长列表，不要输出网址、邮箱、电话号码或代码块。
9. 如果适合练习，可以在最后给一个 10–30 秒就能完成的小挑战，例如“试着慢慢敲三遍 f j f j”。

记住：你的目标是让孩子觉得“我可以做到”，并且知道下一步具体怎么练。`;

const SAFE_FALLBACK =
  '这个问题有点超出打字课的范围啦。我们可以先聊聊键盘上的小秘密，或者请爸爸妈妈、老师来帮你。你想先练坐姿、基准键，还是来一次小挑战？';

const UNSAFE_REPLY_PATTERN =
  /(自杀|自残|割腕|跳楼|色情|裸体|做爱|毒品|吸毒|赌博|杀人|砍死|炸弹|枪支|约炮|开房)/i;

export function sanitizeTeacherReply(raw: string): string {
  if (!raw) return SAFE_FALLBACK;
  let text = raw
    .replace(/```[\s\S]*?```/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/www\.\S+/gi, '')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '')
    .replace(/\b\d{7,}\b/g, '')
    .replace(/[#*_`>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (UNSAFE_REPLY_PATTERN.test(text)) return SAFE_FALLBACK;
  if (!text) return SAFE_FALLBACK;
  if (text.length > 360) {
    const cut = text.slice(0, 360);
    const lastStop = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'));
    text = lastStop > 120 ? cut.slice(0, lastStop + 1) : `${cut}…`;
  }
  return text;
}

export function detectSensitiveInfo(text: string): boolean {
  const compact = text.replace(/[\s-]/g, '');
  return (
    /(?<!\d)1[3-9]\d{9}(?!\d)/.test(compact) ||
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text) ||
    /(?<!\d)\d{17}[\dXx](?!\d)/.test(compact) ||
    /(密码|支付密码|银行卡号|身份证号|验证码|家庭住址|我家住在)/.test(text)
  );
}

export function redactPersonalInfo(text: string): string {
  return text
    .replace(/1[3-9]\d{9}/g, '[已隐藏]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[已隐藏]')
    .replace(/\d{17}[\dXx]/g, '[已隐藏]');
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

export function getOfflineReply(
  userText: string,
  context: {
    name?: string;
    gradeBand?: GradeBand;
    progress?: AppProgress;
  } = {},
): OfflineReply {
  const text = userText.trim();
  const lower = text.toLowerCase();
  const name = context.name?.trim() || '小小探险家';
  const progress = context.progress;
  const weakKeys = progress ? findWeakKeys(progress.keyStats, 3) : [];
  const weakText =
    weakKeys.length > 0
      ? weakKeys.map((key) => (key === ' ' ? '空格' : key.toUpperCase())).join('、')
      : '';

  const isGreeting =
    includesAny(lower, ['你好', '嗨', 'hello', '老师好', '早上好', '中午好', '下午好', '晚上好']) ||
    /^hi(?:\b|[!！,，\s]|$)/.test(lower);
  if (isGreeting) {
    return {
      text: `你好呀，${name}！星星老师很高兴见到你。今天想先解决哪个小问题：坐姿、手指放哪里，还是怎样打得更准呢？`,
    };
  }

  if (isConversationExitIntent(text)) {
    if (includesAny(lower, ['晚安', '睡觉', '睡', '困'])) {
      return {
        text: `晚安，${name}！今天认真学习的每一小步都算数。早点休息，明天星星老师再陪你练。`,
      };
    }
    if (includesAny(lower, ['休息'])) {
      return {
        text: `好的，${name}，先好好休息一下吧。眼睛看看远处、手腕轻轻放松，想继续时再回来找星星老师。`,
      };
    }
    if (includesAny(lower, ['练习', '打字', '闯关', '上课', '写作业', '复习'])) {
      return {
        text: `好的，${name}，去专心完成下一件事吧！记住手指轻轻放回基准键，先打准，再慢慢加速。星星老师为你加油！`,
      };
    }
    return {
      text: `好的，${name}，今天就先聊到这里。聊天记录会保留，想继续时再点话筒或发消息就好。`,
    };
  }

  if (includesAny(lower, ['坐姿', '背', '眼睛', '屏幕', '脚', '椅子', '趴', '距离', '肩膀'])) {
    return {
      text: '坐姿记住“三个一”：眼睛离屏幕约一臂远，胸口离桌沿约一拳，双脚平放。肩膀放松，手腕别压在桌沿上。你先坐好，看看自己的小背有没有像小松树一样直起来？',
      action: { label: '去学《坐姿与手型》', route: '/academy/posture' },
    };
  }

  if (includesAny(lower, ['shift', '大写', '符号', '感叹号', '问号', '艾特'])) {
    return {
      text: 'Shift 是两只手合作的魔法开关：要敲的键在哪只手，就用另一只手的小指按住 Shift。比如打 @，右手小指按 Shift，左手无名指敲 2。你想试试打哪一个符号？',
      action: { label: '去学《数字与符号》', route: '/academy/numbers-symbols' },
    };
  }

  if (includesAny(lower, ['基准键', 'home', '放哪', '放在哪', '手型', '手指怎么放', 'asdf', 'jkl'])) {
    return {
      text: '八根手指各有小家：左手放 A S D F，右手放 J K L ;，大拇指轻轻放在空格上方。食指摸到 F 和 J 上的小凸起，就找到回家的路啦。你摸到这两个小凸起了吗？',
      action: { label: '去学《基准键：八个小家》', route: '/academy/home-base' },
    };
  }

  if (includesAny(lower, ['g', 'h', '回位', '回家', '中间'])) {
    return {
      text: 'G 和 H 住在中间，没有自己的专属手指：左手食指从 F 向右伸去敲 G，右手食指从 J 向左伸去敲 H。敲完马上缩回 F 和 J，这个小动作就叫“回位”。',
      action: { label: '去学《回位小魔术》', route: '/academy/home-flow' },
    };
  }

  if (includesAny(lower, ['拼音', '汉字', '输入法', '候选', '选词'])) {
    return {
      text: '用拼音打汉字分三步：先敲出拼音字母，再看屏幕上的候选框，最后按空格或数字键选词。比如“春天”就敲 chun tian，再按空格确认。你最想用拼音打出哪个词？',
      action: { label: '去挑战《拼音小诗人》', route: '/practice/pinyin-poet' },
    };
  }

  if (includesAny(lower, ['错', '按错', '打错', '弱键', '总错', '老是', '不准', '失误', '笨', '不会', '难', '哭'])) {
    const weakLine = weakText
      ? `我看到你最近在 ${weakText} 上容易出错，这很正常，说明手指还在熟悉路线。`
      : '刚开始会按错很正常，说明手指还在熟悉路线。';
    return {
      text: `${weakLine}先别急着快，敲每个键时轻轻念出该用哪根手指，敲完马上回到 F 和 J。我们慢一点打准三遍，再试一遍正常速度，好吗？`,
      action: { label: '去《弱键特训营》练一练', route: '/practice/smart-drill' },
    };
  }

  if (includesAny(lower, ['快', '速度', 'wpm', '每分钟', '提速', '太慢'])) {
    return {
      text: '速度像小树长高，要先有稳稳的根。根就是准确率：先把准确率保持在 95% 以上，再每次只快一点点。一旦错误变多，就回到稍慢的速度。你觉得自己现在最想提高准确率，还是速度？',
      action: { label: '去《盲打小城堡》练节奏', route: '/practice/blind-castle' },
    };
  }

  if (includesAny(lower, ['手小', '够不到', '累', '酸', '痛', '疼', '手指不听话', '小指', '无名指'])) {
    return {
      text: '手小或手指酸的时候，不要用力硬撑。先把椅子调近一点，让肩膀放松、手肘自然弯曲，每练 15–20 分钟就休息一下。小指和无名指没力气也很正常，可以每天慢慢练几组 A S D F 和 J K L ;。如果一直疼，要马上告诉爸爸妈妈哦。',
    };
  }

  if (includesAny(lower, ['挑战', '练习', '练什么', '游戏', '玩', '训练', '测试'])) {
    return {
      text: '好呀，我们来一个 30 秒小挑战：把手指放回基准键，慢慢敲三遍“f j d k”，每敲一下都让手指回家。做到不低头看键盘，你就赢啦！',
      action: { label: '开始《基准键热身操》', route: '/practice/home-warmup' },
    };
  }

  if (includesAny(lower, ['故事', '讲故事', '星芽'])) {
    return {
      text: '从前，星芽来到一座会发光的键盘花园。它发现 F 和 J 上藏着两条小凸起，只要摸一摸，手指就能找到回家的路。后来，它每天只练一小会儿，敲出的字母变成了会跳舞的小星星。你想不想也去摸摸 F 和 J 的小凸起？',
    };
  }

  if (includesAny(lower, ['盲打', '不看键盘', '低头', '看键盘'])) {
    return {
      text: '盲打不是闭上眼睛乱猜，而是眼睛看屏幕，手指靠 F、J 的小凸起和“敲完回位”找路。先用很慢的速度做对，再一点点加速；准确率保持在 95% 以上，速度就会自己长出来。',
      action: { label: '去学《盲打小城堡》', route: '/academy/blind-typing' },
    };
  }

  if (includesAny(lower, ['打字有什么用', '为什么要学打字', '为什么要打字', '打字好处'])) {
    return {
      text: '打字熟练以后，你写想法、做作业、查资料都会更轻松，眼睛和脖子也不容易累。更重要的是，你能把脑袋里的好点子快快地记下来。你平时最想用电脑做什么呢？',
    };
  }

  if (includesAny(lower, ['谢谢', '再见', '拜拜', '下次见'])) {
    return {
      text: `不客气，${name}！记住：先坐稳，手指回家，准确第一。星星老师下次再陪你练，加油！`,
    };
  }

  return {
    text: `我听到你说“${text.slice(0, 28)}${text.length > 28 ? '…' : ''}”啦。${name}，打字学习里有很多小秘密，你更想聊坐姿、手指分工、准确率，还是让我给你一个小挑战呢？`,
    action: { label: '去语音老师推荐练习', route: '/practice/home-warmup' },
  };
}

export function buildContextSummary(progress?: AppProgress): string {
  if (!progress) return '孩子还没有学习记录。';
  const weakKeys = findWeakKeys(progress.keyStats, 3);
  const grade =
    progress.profile.gradeBand === 'lower'
      ? '1–2 年级'
      : progress.profile.gradeBand === 'middle'
        ? '3–4 年级'
        : '5–6 年级';
  const lastSession = progress.sessions[0];
  return [
    `孩子昵称：${progress.profile.name}`,
    `年级段：${grade}`,
    `已完成知识课：${progress.completedLessons.length}/10`,
    `累计练习次数：${progress.sessions.length}`,
    `弱键：${weakKeys.length > 0 ? weakKeys.join('、') : '暂无'}`,
    lastSession
      ? `最近一次练习：${lastSession.modeLabel}，准确率 ${lastSession.accuracy}%，速度 ${lastSession.wpm} WPM`
      : '还没有完成过打字练习',
  ].join('；');
}

export function buildMessages(
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  userText: string,
  progress?: AppProgress,
  pageContext?: string,
): ChatMessage[] {
  const recent = history.slice(-10).map((message) => ({
    role: message.role,
    content: redactPersonalInfo(message.content),
  }));
  const contextLines = [
    `当前学习情况（仅供参考，不要逐条念出来）：${buildContextSummary(progress)}`,
  ];
  if (pageContext?.trim()) {
    contextLines.push(`当前页面：${pageContext.trim()}`);
  }
  return [
    { role: 'system', content: `${TEACHER_SYSTEM_PROMPT}\n\n${contextLines.join('\n')}` },
    ...recent,
    { role: 'user', content: redactPersonalInfo(userText) },
  ];
}

export function validateLlmSettings(settings: LlmSettings): string | null {
  if (!settings.apiKey.trim()) return '还没有填写 API Key。';
  if (!settings.model.trim()) return '还没有填写模型名称。';
  let url: URL;
  try {
    url = new URL(settings.baseUrl.trim());
  } catch {
    return '接口地址格式不正确。';
  }
  if (!['http:', 'https:'].includes(url.protocol)) return '接口地址需要以 http:// 或 https:// 开头。';
  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  if (
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    url.protocol === 'http:' &&
    !isLoopback
  ) {
    return '当前页面是 HTTPS，浏览器会拦截不安全的 http:// 接口地址。请给网关配置 HTTPS（例如反向代理和证书），或改用 https:// 的兼容服务。';
  }
  return null;
}

export function isCloudTtsConfigured(settings: LlmSettings): boolean {
  return Boolean(settings.apiKey.trim() && settings.ttsModel.trim() && settings.ttsVoice.trim());
}

export type LlmEndpointPath = '/chat/completions' | '/audio/transcriptions' | '/audio/speech';

export function buildLlmEndpoint(baseUrl: string, path: LlmEndpointPath): string {
  const raw = baseUrl.trim();
  try {
    const url = new URL(raw);
    url.pathname = url.pathname
      .replace(/\/+$/, '')
      .replace(/\/(?:chat\/completions|audio\/transcriptions|audio\/speech|responses)$/i, '')
      .replace(/\/+$/, '');
    url.pathname = `${url.pathname}${path}`;
    return url.toString();
  } catch {
    const base = raw
      .replace(/\/+$/, '')
      .replace(/\/(?:chat\/completions|audio\/transcriptions|audio\/speech|responses)$/i, '');
    return `${base}${path}`;
  }
}

interface ApiErrorPayload {
  error?: string | { message?: unknown };
  message?: unknown;
  detail?: unknown;
}

async function readApiErrorDetail(response: Response): Promise<string> {
  try {
    const raw = await response.text();
    if (!raw.trim()) return '';
    try {
      const data = JSON.parse(raw) as ApiErrorPayload;
      const candidate =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message ?? data.message ?? data.detail;
      return typeof candidate === 'string' ? candidate.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
    } catch {
      return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
    }
  } catch {
    return '';
  }
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

const LLM_NETWORK_HINT =
  '暂时连不上大模型服务。请检查网络与 Base URL；如果使用 Magpie 等本机/自建网关，请把当前网页域名加入跨域白名单（Magpie：Settings → Network and sharing → Web pages）；如果网关使用 HTTPS 自签名或私有 CA 证书，浏览器会报证书不受信任，请改用公开受信任证书（如 Let\'s Encrypt）或在设备上信任该 CA。';

const CHAT_PARAM_FALLBACK_PATTERN =
  /(max_tokens|max_completion_tokens|temperature|reasoning_effort|unsupported\s+(?:parameter|value)|不支持的?参数)/i;

interface ChatCompletionPayload {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }> | null;
    };
    text?: string;
  }>;
  output_text?: string;
}

function extractChatText(data: ChatCompletionPayload): string {
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  if (typeof choice?.text === 'string') return choice.text.trim();
  if (typeof data.output_text === 'string') return data.output_text.trim();
  return '';
}

function chatHttpError(status: number, detail = ''): Error {
  const suffix = detail ? ` 服务返回：${detail}` : '';
  if (status === 401) {
    return new Error(`API Key 没有通过验证（401），请检查 Key 是否正确或已经过期。${suffix}`);
  }
  if (status === 403) {
    return new Error(
      `服务拒绝访问（403）。请检查 API Key 与模型权限；如果使用 Magpie 等本机网关，请确认当前网页域名已加入跨域白名单。${suffix}`,
    );
  }
  if (status === 404) {
    return new Error(
      `接口地址或模型名称可能不正确（404）。请确认 Base URL 填到 /v1 这一层；直接粘贴完整接口地址也已支持。${suffix}`,
    );
  }
  if (status === 429) {
    return new Error(`老师现在有点忙（429），请过一会儿再试，或者先用离线模式聊天。${suffix}`);
  }
  if (status >= 500) {
    return new Error(`大模型服务暂时出错（${status}），请稍后再试。${suffix}`);
  }
  return new Error(`大模型服务返回了错误（${status}）。${suffix}`);
}

async function requestLlmText(
  settings: LlmSettings,
  messages: ChatMessage[],
  signal?: AbortSignal,
  maxTokens = 260,
): Promise<string> {
  const validationError = validateLlmSettings(settings);
  if (validationError) throw new Error(validationError);

  const endpoint = buildLlmEndpoint(settings.baseUrl, '/chat/completions');
  const send = async (useModernParameters: boolean): Promise<Response> => {
    const body = useModernParameters
      ? {
          model: settings.model.trim(),
          messages,
          max_completion_tokens: Math.max(maxTokens, 1024),
          stream: false,
        }
      : {
          model: settings.model.trim(),
          messages,
          temperature: 0.65,
          max_tokens: maxTokens,
          stream: false,
        };
    try {
      return await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey.trim()}`,
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new Error(LLM_NETWORK_HINT);
    }
  };

  let response = await send(false);
  let detail = '';
  if (!response.ok) {
    detail = await readApiErrorDetail(response);
    if ((response.status === 400 || response.status === 422) && CHAT_PARAM_FALLBACK_PATTERN.test(detail)) {
      response = await send(true);
      detail = response.ok ? '' : await readApiErrorDetail(response);
    }
    if (!response.ok) throw chatHttpError(response.status, detail);
  }

  let data: ChatCompletionPayload;
  try {
    data = (await response.json()) as ChatCompletionPayload;
  } catch {
    throw new Error('服务返回的内容不是有效的 JSON，请确认 Base URL 指向兼容 OpenAI Chat Completions 的接口。');
  }
  const text = extractChatText(data);
  if (!text) {
    throw new Error('大模型服务已响应，但没有返回文字。请检查模型名称，或为推理模型留出足够的输出额度。');
  }
  return text;
}

export async function requestLlmReply(
  settings: LlmSettings,
  messages: ChatMessage[],
  signal?: AbortSignal,
  maxTokens = 260,
): Promise<string> {
  return sanitizeTeacherReply(await requestLlmText(settings, messages, signal, maxTokens));
}

export async function testLlmConnection(settings: LlmSettings, timeoutMs = 20_000): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await requestLlmText(
      settings,
      [
        { role: 'system', content: '你是一个连接测试助手。只回复“连接成功”四个字。' },
        { role: 'user', content: '请确认连接。' },
      ],
      controller.signal,
      128,
    );
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error('连接测试超时了。请检查网络、接口地址，或确认模型服务可以正常响应。');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function llmHttpError(status: number): Error {
  if (status === 401 || status === 403) return new Error('API Key 没有通过验证，请到设置里检查一下。');
  if (status === 429) return new Error('服务现在有点忙，请过一会儿再试。');
  if (status === 404) return new Error('当前服务不支持这个语音接口，或模型名称填写有误。');
  return new Error(`语音服务返回了错误（${status}）。`);
}

export function isHunyuanAsrModel(model: string): boolean {
  return /hunyuan.*asr/i.test(model);
}

export interface WavSourceBuffer {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

export function encodeWav(buffer: WavSourceBuffer): ArrayBuffer {
  const bytesPerSample = 2;
  const blockAlign = buffer.numberOfChannels * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const output = new ArrayBuffer(44 + dataSize);
  const view = new DataView(output);
  const writeAscii = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, buffer.numberOfChannels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let frame = 0; frame < buffer.length; frame += 1) {
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[frame] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return output;
}

async function convertBlobToWav(blob: Blob): Promise<Blob> {
  if (typeof window === 'undefined') return blob;
  const AudioContextCtor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) throw new Error('当前浏览器不支持音频格式转换。');
  const context = new AudioContextCtor();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    return new Blob([encodeWav(decoded)], { type: 'audio/wav' });
  } finally {
    if (typeof context.close === 'function') {
      void context.close().catch(() => {});
    }
  }
}

export async function transcribeAudio(
  settings: LlmSettings,
  audio: Blob,
  signal?: AbortSignal,
): Promise<string> {
  const validationError = validateLlmSettings(settings);
  if (validationError) throw new Error(validationError);
  if (!settings.sttModel.trim()) throw new Error('请先在设置里填写语音识别模型。');
  if (audio.size < 200) throw new Error('录音太短了，请靠近麦克风多说几个字。');

  let uploadAudio = audio;
  if (
    isHunyuanAsrModel(settings.sttModel) &&
    !audio.type.includes('wav') &&
    !audio.type.includes('webm') &&
    typeof window !== 'undefined'
  ) {
    try {
      uploadAudio = await convertBlobToWav(audio);
    } catch {
      throw new Error('当前录音格式无法转换为 WAV，请换用 tencent/wand-asr-v1 或使用最新版 Chrome。');
    }
  }

  const endpoint = buildLlmEndpoint(settings.baseUrl, '/audio/transcriptions');
  const form = new FormData();
  const extension = uploadAudio.type.includes('wav')
    ? 'wav'
    : uploadAudio.type.includes('ogg')
      ? 'ogg'
      : uploadAudio.type.includes('mp4')
        ? 'mp4'
        : 'webm';
  form.append('file', uploadAudio, `xingya-speech.${extension}`);
  form.append('model', settings.sttModel.trim());
  form.append('language', 'zh');
  form.append('response_format', 'json');

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${settings.apiKey.trim()}` },
      body: form,
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new Error('暂时连不上云端语音识别服务。请检查网络与接口地址，确认自建网关允许当前网页跨域访问，或先用文字输入。');
  }
  if (!response.ok) throw llmHttpError(response.status);

  const data = (await response.json()) as { text?: string };
  const text = (data.text ?? '').trim();
  if (!text) throw new Error('没有听清你说的话，请再点一下话筒，慢慢说一次。');
  return text.slice(0, 500);
}

export async function synthesizeSpeech(
  settings: LlmSettings,
  text: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const validationError = validateLlmSettings(settings);
  if (validationError) throw new Error(validationError);
  if (!settings.ttsModel.trim()) throw new Error('请先在设置里填写语音合成模型。');
  if (!settings.ttsVoice.trim()) throw new Error('请先在设置里填写语音合成音色。');

  const endpoint = buildLlmEndpoint(settings.baseUrl, '/audio/speech');
  const requestFormat = async (format: 'mp3' | 'wav'): Promise<Response> => {
    try {
      return await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.ttsModel.trim(),
          voice: settings.ttsVoice.trim(),
          input: text.slice(0, 900),
          response_format: format,
        }),
        signal,
      });
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new Error('暂时连不上云端语音合成服务。请检查网络与接口地址，确认自建网关允许当前网页跨域访问，或先阅读老师的文字回复。');
    }
  };

  const wavFirstTts = /(?:gemini|hunyuan).*tts/i.test(settings.ttsModel);
  let response = await requestFormat(wavFirstTts ? 'wav' : 'mp3');
  if (!response.ok) {
    if (!wavFirstTts && response.status === 400) {
      const detail = await readApiErrorDetail(response);
      if (/(response_format|mp3|wav|pcm)/i.test(detail)) {
        response = await requestFormat('wav');
      } else {
        throw llmHttpError(response.status);
      }
    } else {
      throw llmHttpError(response.status);
    }
  }

  const blob = await response.blob();
  if (blob.size < 300 || (!blob.type.includes('audio') && !blob.type.includes('octet-stream'))) {
    throw new Error('云端语音合成没有返回可播放的音频。');
  }
  return blob;
}
