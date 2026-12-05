/**
 * 浏览器侧语音能力：
 * - `AudioTranscriber`：下载页面音频 → 上传到 OpenAI 兼容 `/audio/transcriptions`；
 * - `SpeechSynthesizer`：OpenAI 兼容 `/audio/speech` 或自定义 TTS URL。
 *
 * 两者都通过可注入的 transport 工作，Vitest 下无需网络；未配置/失败时返回
 * 空字符串 / null（保留 Python「失败即阻断」的调用方语义）。
 */

import type { UserConfig } from '../types/models';
import { gmRequestPromise } from '../core/gm';

export interface SpeechTransportRequest {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  data?: string | FormData | ArrayBuffer | Blob;
  responseType?: 'text' | 'arraybuffer';
  timeout?: number;
}

export interface SpeechTransportResponse {
  status: number;
  text: string;
  response?: unknown;
  finalUrl?: string;
}

export type SpeechTransport = (
  request: SpeechTransportRequest,
) => Promise<SpeechTransportResponse>;

export interface SpeechDeps {
  transport?: SpeechTransport;
  log?: (message: string) => void;
  cache?: Map<string, string>;
}

export interface SynthDeps {
  transport?: SpeechTransport;
  log?: (message: string) => void;
  cache?: Map<string, ArrayBuffer>;
  /** 分片请求之间的间隔（毫秒）：百度发音有速率限制，连发会被回空音频。 */
  chunkGapMs?: number;
}

const AUDIO_REFERER = 'https://ucontent.unipus.cn/';

function defaultSpeechTransport(): SpeechTransport {
  return async (request) => {
    const response = await gmRequestPromise({
      method: request.method,
      url: request.url,
      headers: request.headers,
      data: request.data,
      timeout: Math.max(1, Math.round((request.timeout ?? 60) * 1000)),
      responseType: request.responseType ?? 'text',
    });
    return {
      status: response.status,
      text: response.text,
      response: response.response,
      finalUrl: response.finalUrl,
    };
  };
}

function toArrayBuffer(value: unknown): ArrayBuffer | null {
  if (ArrayBuffer.isView(value)) {
    return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
  }
  if (value && Object.prototype.toString.call(value) === '[object ArrayBuffer]') {
    return value as ArrayBuffer;
  }
  return null;
}

function baseUrlOf(value: unknown): string {
  return String(value ?? '').replace(/\/+$/, '');
}

function authHeaders(apiKey: unknown): Record<string, string> {
  const key = String(apiKey ?? '').trim();
  return key ? { Authorization: `Bearer ${key}` } : {};
}

export class AudioTranscriber {
  readonly transcriptCache: Map<string, string>;
  readonly enabled: boolean;
  private readonly _config: Partial<UserConfig>;
  private readonly _transport: SpeechTransport;
  private readonly _log: (message: string) => void;

  constructor(config: Partial<UserConfig>, deps: SpeechDeps = {}) {
    this._config = config;
    this._transport = deps.transport ?? defaultSpeechTransport();
    this._log = deps.log ?? (() => undefined);
    this.transcriptCache = deps.cache ?? new Map<string, string>();
    this.enabled = Boolean(
      config.stt_enabled &&
        baseUrlOf(config.stt_base_url) &&
        String(config.stt_api_key ?? '').trim() &&
        String(config.stt_model ?? '').trim(),
    );
  }

  clearCache(): void {
    this.transcriptCache.clear();
  }

  private _cacheKey(audioUrl: string): string {
    return String(audioUrl ?? '').split('#')[0];
  }

  private async _download(url: string): Promise<ArrayBuffer | null> {
    const response = await this._transport({
      url,
      method: 'GET',
      headers: { Referer: AUDIO_REFERER },
      responseType: 'arraybuffer',
      timeout: 30,
    });
    if (response.status < 200 || response.status >= 300) return null;
    return toArrayBuffer(response.response);
  }

  private _buildFormData(bytes: ArrayBuffer, language: string): FormData {
    if (typeof FormData === 'undefined') {
      throw new Error('当前环境不支持 multipart/form-data');
    }
    const form = new FormData();
    form.append('model', String(this._config.stt_model ?? 'whisper-1'));
    form.append('language', language || 'en');
    const blob =
      typeof Blob !== 'undefined'
        ? new Blob([bytes], { type: 'audio/mpeg' })
        : (bytes as unknown as Blob);
    form.append('file', blob, 'audio.mp3');
    return form;
  }

  /** 未启用/失败 → `''`（调用方据此阻断提交），成功 → 文本并写缓存。 */
  async transcribe(audioUrl: string, language = 'en'): Promise<string> {
    const key = this._cacheKey(audioUrl);
    if (key && this.transcriptCache.has(key)) {
      this._log('       使用缓存的识别结果');
      return this.transcriptCache.get(key) ?? '';
    }
    if (!this.enabled) {
      this._log('       未启用在线音频转写（stt_enabled / stt_base_url / stt_api_key 未配置）');
      return '';
    }

    try {
      const bytes = await this._download(key);
      if (!bytes) {
        this._log('       下载音频失败');
        return '';
      }
      const form = this._buildFormData(bytes, language);
      const response = await this._transport({
        url: `${baseUrlOf(this._config.stt_base_url)}/audio/transcriptions`,
        method: 'POST',
        headers: authHeaders(this._config.stt_api_key),
        data: form,
        timeout: 120,
      });
      if (response.status < 200 || response.status >= 300) {
        this._log(`       识别失败（HTTP ${response.status}）`);
        return '';
      }
      let text = '';
      try {
        const payload = JSON.parse(response.text) as { text?: unknown; transcription?: unknown };
        const raw = payload.text ?? payload.transcription;
        text = typeof raw === 'string' ? raw.trim() : '';
      } catch {
        this._log('       识别失败（响应不是 JSON）');
        return '';
      }
      if (!text) {
        this._log('       音频转写为空');
        return '';
      }
      if (key) this.transcriptCache.set(key, text);
      this._log(`       识别成功 (${text.length} 字符)`);
      this._log(`       音频识别结果${text}`);
      return text;
    } catch (error) {
      this._log(`       识别失败：${error instanceof Error ? error.message : String(error)}`);
      return '';
    }
  }
}

export interface SpeechSynthesizeOptions {
  voice?: string;
  model?: string;
}

// --------------------------------------------------------------------------- //
// 免密钥发音：百度翻译 TTS（整句/整段） + 有道词典发音（单词）
// --------------------------------------------------------------------------- //

/**
 * 百度翻译发音：`GET /gettts?lan=en&text=<text>&spd=3&source=web`，免密钥、可念整句整段。
 * 12-05 实测：`dict.youdao.com/dictvoice` 只认单词（整句直接 HTTP 500 / 空音频），
 * 朗读题与自由口语必须走百度这条。
 */
export const BAIDU_TTS_URL = 'https://fanyi.baidu.com/gettts';
/** 百度发音单次请求的安全文本长度（超长会被截断）。 */
export const BAIDU_CHUNK_LIMIT = 300;
/** 小于这个字节数视为「空音频/错误 JSON」。 */
const MIN_AUDIO_BYTES = 512;

export const YOUDAO_TTS_URL = 'https://dict.youdao.com/dictvoice';
/** 有道备用发音接口（`dictvoice` 返回 5xx 时改走这里）。 */
export const YOUDAO_FANYI_URL = 'https://tts.youdao.com/fanyivoice';
/** 有道词典发音单次请求的安全文本长度（超出会被截断）。 */
export const YOUDAO_CHUNK_LIMIT = 170;

/**
 * 判断该走中文还是英文发音。
 * 有道用 `type=1|2` 播英文、`le=zh` 播中文；百度用 `lan=en|zh`。
 */
export function youdaoIsChinese(text: string): boolean {
  const value = String(text ?? '');
  const cjk = (value.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (value.match(/[A-Za-z]/g) ?? []).length;
  if (!cjk) return false;
  return cjk >= latin * 0.6;
}

/** 百度发音 URL。 */
export function baiduUrl(text: string, chinese: boolean, speed = 3): string {
  return `${BAIDU_TTS_URL}?lan=${chinese ? 'zh' : 'en'}&text=${encodeURIComponent(
    text,
  )}&spd=${speed}&source=web`;
}

/** 有道发音 URL；`endpoint=1` 为备用接口 `fanyivoice`。 */
export function youdaoUrl(
  text: string,
  british: boolean,
  chinese: boolean,
  endpoint: 0 | 1 = 0,
): string {
  if (endpoint === 1) {
    return `${YOUDAO_FANYI_URL}?word=${encodeURIComponent(text)}&le=${
      chinese ? 'zh' : 'eng'
    }&keyfrom=speaker-target`;
  }
  const tail = chinese ? '&le=zh' : `&type=${british ? 1 : 2}`;
  return `${YOUDAO_TTS_URL}?audio=${encodeURIComponent(text)}${tail}`;
}

/**
 * 把长文本切成 ≤`limit` 的片段：优先在句末标点切，其次在逗号/空格切。
 * 有道发音对超长文本会静默截断，段落朗读必须分片后再拼接。
 */
export function youdaoChunks(text: string, limit = YOUDAO_CHUNK_LIMIT): string[] {
  const value = String(text ?? '').trim();
  if (!value) return [];
  if (value.length <= limit) return [value];
  const sentences = value.split(/(?<=[.!?;:])\s+/);
  const chunks: string[] = [];
  let current = '';
  const push = (piece: string): void => {
    const trimmed = piece.trim();
    if (trimmed) chunks.push(trimmed);
  };
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length > limit) {
      if (current) {
        push(current);
        current = '';
      }
      // 先找逗号/空格，再退化为硬切
      let cut = rest.lastIndexOf(',', limit);
      if (cut < limit * 0.5) cut = rest.lastIndexOf(' ', limit);
      if (cut < limit * 0.5) cut = limit;
      push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
    if (!rest) continue;
    if ((current ? `${current} ${rest}` : rest).length <= limit) {
      current = current ? `${current} ${rest}` : rest;
    } else {
      push(current);
      current = rest;
    }
  }
  push(current);
  return chunks;
}

function concatBuffers(buffers: ArrayBuffer[]): ArrayBuffer {
  if (buffers.length === 1) return buffers[0];
  const total = buffers.reduce((sum, item) => sum + item.byteLength, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const buffer of buffers) {
    merged.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  return merged.buffer;
}

export class SpeechSynthesizer {
  static readonly CACHE_LIMIT = 16;
  readonly cache: Map<string, ArrayBuffer>;
  private readonly _config: Partial<UserConfig>;
  private readonly _transport: SpeechTransport;
  private readonly _log: (message: string) => void;
  private readonly _chunkGapMs: number;

  constructor(config: Partial<UserConfig>, deps: SynthDeps = {}) {
    this._config = config;
    this._transport = deps.transport ?? defaultSpeechTransport();
    this._log = deps.log ?? (() => undefined);
    this.cache = deps.cache ?? new Map<string, ArrayBuffer>();
    this._chunkGapMs = Math.max(0, Number(deps.chunkGapMs ?? 350));
  }

  get size(): number {
    return this.cache.size;
  }

  clearCache(): void {
    this.cache.clear();
  }

  private _cacheKey(text: string, voice: string, model: string): string {
    return `${String(this._config.tts_engine ?? 'off')}|${model}|${voice}|${text}`;
  }

  private _remember(key: string, buffer: ArrayBuffer): void {
    if (!this.cache.has(key) && this.cache.size >= SpeechSynthesizer.CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value as string | undefined;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, buffer);
  }

  /** 未配置/失败 → `null`。 */
  async synthesize(text: string, options: SpeechSynthesizeOptions = {}): Promise<ArrayBuffer | null> {
    const value = String(text ?? '').trim();
    if (!value) return null;
    let engine = String(this._config.tts_engine ?? 'off');
    if (engine === 'off') {
      if (this._config.tts_auto_youdao !== true) {
        this._log('       TTS 已关闭，跳过合成');
        return null;
      }
      // 朗读题没有音频就必然失败：未配置引擎时自动改用免密钥发音（百度整句 → 有道单词）
      engine = 'baidu';
      this._log('       TTS 未配置，自动改用百度免密钥发音');
    }

    const model = String(options.model ?? this._config.tts_model ?? 'tts-1');
    const voice = String(options.voice ?? this._config.tts_voice ?? 'alloy');
    const key = this._cacheKey(value, voice, model);
    const cached = this.cache.get(key);
    if (cached) return cached;

    if (engine === 'baidu' || engine === 'youdao') {
      let buffer = engine === 'baidu' ? await this._baidu(value) : await this._youdao(value, voice);
      // 百度念不了时退到有道（单词场景有道更稳），反之亦然
      if (!buffer && this._config.tts_auto_youdao === true) {
        this._log(`       ${engine === 'baidu' ? '有道' : '百度'}发音兜底重试`);
        buffer = engine === 'baidu' ? await this._youdao(value, voice) : await this._baidu(value);
      }
      if (buffer) this._remember(key, buffer);
      return buffer;
    }

    let url = '';
    let body: Record<string, unknown> | null = null;
    if (engine === 'custom') {
      url = String(this._config.tts_custom_url ?? '').trim();
      if (!url) {
        this._log('       自定义 TTS 地址为空，跳过合成');
        return null;
      }
      body = { text: value, voice, model };
    } else if (engine === 'openai') {
      const base = baseUrlOf(this._config.tts_base_url);
      if (!base || !String(this._config.tts_api_key ?? '').trim()) {
        this._log('       OpenAI TTS 未配置 base_url / api_key，跳过合成');
        return null;
      }
      url = `${base}/audio/speech`;
      body = { model, input: value, voice, response_format: 'mp3' };
    } else {
      this._log(`       未知 TTS 引擎：${engine}`);
      return null;
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...authHeaders(this._config.tts_api_key),
      };
      const response = await this._transport({
        url,
        method: 'POST',
        headers,
        data: JSON.stringify(body),
        responseType: 'arraybuffer',
        timeout: 120,
      });
      if (response.status < 200 || response.status >= 300) {
        this._log(`       TTS 合成失败（HTTP ${response.status}）`);
        return null;
      }
      const buffer = toArrayBuffer(response.response);
      if (!buffer || buffer.byteLength === 0) {
        this._log('       TTS 返回空音频');
        return null;
      }
      this._remember(key, buffer);
      return buffer;
    } catch (error) {
      this._log(`       TTS 合成失败：${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * 百度翻译发音：整句整段都念，免密钥。
   * 分片请求（≤300 字）并按 MP3 帧拼接；片间留 `chunkGapMs` 间隔，避免被限速回空音频。
   */
  private async _baidu(text: string): Promise<ArrayBuffer | null> {
    const chinese = youdaoIsChinese(text);
    const chunks = youdaoChunks(text, BAIDU_CHUNK_LIMIT);
    if (!chunks.length) return null;
    const buffers: ArrayBuffer[] = [];
    for (const [index, chunk] of chunks.entries()) {
      if (index > 0) await this._sleep(this._chunkGapMs);
      const buffer = await this._baiduChunk(chunk, chinese);
      if (!buffer) {
        this._log(`       百度发音失败（第 ${index + 1}/${chunks.length} 段）`);
        return null;
      }
      buffers.push(buffer);
    }
    return concatBuffers(buffers);
  }

  /** 单片：空音频/5xx 时再试一次（百度限速时首个请求常常直接回 0 字节）。 */
  private async _baiduChunk(chunk: string, chinese: boolean): Promise<ArrayBuffer | null> {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      if (attempt > 1) await this._sleep(Math.max(300, this._chunkGapMs));
      try {
        const response = await this._transport({
          url: baiduUrl(chunk, chinese),
          method: 'GET',
          headers: {},
          responseType: 'arraybuffer',
          timeout: 30,
        });
        if (response.status >= 200 && response.status < 300) {
          const buffer = toArrayBuffer(response.response);
          if (buffer && buffer.byteLength >= MIN_AUDIO_BYTES) return buffer;
          this._log(`       百度发音返回空音频（第 ${attempt} 次，${chunk.length} 字）`);
        } else {
          this._log(`       百度发音失败（HTTP ${response.status}，第 ${attempt} 次）`);
        }
      } catch (error) {
        this._log(
          `       百度发音失败：${error instanceof Error ? error.message : String(error)}（第 ${attempt} 次）`,
        );
      }
    }
    return null;
  }

  private _sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  /**
   * 有道词典发音：`GET /dictvoice?audio=<text>&type=1|2|le=zh`，免密钥。
   * 只适合单词/短语（整句会 500），整句请走百度。
   */
  private async _youdao(text: string, voice: string): Promise<ArrayBuffer | null> {
    const british = /^(uk|gb|en-gb|british)$/i.test(voice.trim());
    const chinese = youdaoIsChinese(text);
    const chunks = youdaoChunks(text);
    if (!chunks.length) return null;
    const buffers: ArrayBuffer[] = [];
    for (const chunk of chunks) {
      const buffer = await this._youdaoChunk(chunk, british, chinese);
      if (!buffer) return null;
      buffers.push(buffer);
    }
    return concatBuffers(buffers);
  }

  /** 单片请求：主接口 → 备用接口 → 主接口重试一次。 */
  private async _youdaoChunk(
    chunk: string,
    british: boolean,
    chinese: boolean,
  ): Promise<ArrayBuffer | null> {
    const plan: Array<0 | 1> = [0, 1, 0];
    for (const [attempt, endpoint] of plan.entries()) {
      const url = youdaoUrl(chunk, british, chinese, endpoint);
      const label = endpoint === 1 ? '备用接口' : '主接口';
      try {
        const response = await this._transport({
          url,
          method: 'GET',
          headers: { Referer: 'https://dict.youdao.com/' },
          responseType: 'arraybuffer',
          timeout: 30,
        });
        if (response.status >= 200 && response.status < 300) {
          const buffer = toArrayBuffer(response.response);
          if (buffer && buffer.byteLength >= 512) return buffer;
          this._log(`       有道发音返回空音频（${label}）`);
        } else {
          this._log(`       有道发音失败（HTTP ${response.status}，${label}）`);
        }
      } catch (error) {
        this._log(
          `       有道发音失败：${error instanceof Error ? error.message : String(error)}（${label}）`,
        );
      }
      if (attempt + 1 < plan.length) {
        this._log(`       换${endpoint === 1 ? '主' : '备用'}接口重试`);
      }
    }
    return null;
  }
}
