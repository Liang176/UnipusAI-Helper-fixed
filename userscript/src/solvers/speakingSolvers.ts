/**
 * 口语 / 录音作答器（`speakingSolvers`）。
 *
 * 浏览器原生虚拟麦克风：
 * - `installVirtualMicHook` 在 document-start 阶段覆写 `getUserMedia`；
 * - 本模块负责把音频字节 decode 后写入 `win.__ucRec`、`arm(true)`，结束后 **必须**
 *   在 `finally` 中 `arm(false)` 恢复真实麦克风。
 *
 * 所有等待都通过注入的 `now` / `sleepFn` 驱动，便于离线验证重试、超时与跳过语义。
 */

import type { Question, RecordItem, UserConfig } from '../types/models';
import { questionTypeName } from '../types/models';
import { PromptBuilder } from '../api/aiClient';
import { installVirtualMicHook, type VirtualMicController } from '../browser/bootstrap';
import {
  cleanText,
  elementText,
  extractImagesAsDataUrls,
  isReallyVisible,
  jsMouseClick,
  resolveDocument,
  safeClick,
} from '../browser/domUtils';
import { cleanSpeechScript } from '../core/answerParser';
import { getPageWindow, gmRequestPromise } from '../core/gm';
import { clamp, sleep } from '../core/py';
import { shouldSkipRecordQuestion } from '../core/recordSkip';
import {
  chooseRole,
  isRolePlayPage,
  needsRoleChoice,
  roleChoicesOf,
  rolePlayRecordEntryOf,
  rolePlayRootOf,
  rolePlayTargetsOf,
  selectedRoleOf,
} from '../core/rolePlayDom';
import {
  RECORD_BUTTON_SELECTOR,
  isRecordControlText,
  readAloudScoreOf,
  readRecordScore,
  recordRowOf,
  stripRecordScoreLabels,
} from '../core/recordScores';

export { readAloudScoreOf } from '../core/recordScores';

// --------------------------------------------------------------------------- //
// 音频下载（LRU 64）
// --------------------------------------------------------------------------- //

const AUDIO_REFERER = 'https://ucontent.unipus.cn/';
export const AUDIO_CACHE_LIMIT = 64;
export const RECORD_LEAD_PAD = 0.8;
export const RECORD_RETRY_PAD = 1.3;
export const RECORD_MAX_SECONDS = 105;

const audioCache = new Map<string, ArrayBuffer>();

/** 测试隔离用；生产不调用。 */
export function clearAudioBytesCache(): void {
  audioCache.clear();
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

function rememberAudio(key: string, buffer: ArrayBuffer): void {
  audioCache.delete(key);
  audioCache.set(key, buffer);
  while (audioCache.size > AUDIO_CACHE_LIMIT) {
    const oldest = audioCache.keys().next().value as string | undefined;
    if (oldest === undefined) break;
    audioCache.delete(oldest);
  }
}

export interface AudioFetchDeps {
  /** 测试注入：直接返回字节，不再走网络。 */
  fetcher?: (url: string, headers: Record<string, string>) => Promise<ArrayBuffer | null>;
  cache?: Map<string, ArrayBuffer>;
}

/** `_download_record_audio`：带 Referer 下载音频，按 URL（去 fragment）LRU 缓存。 */
export async function fetchAudioBytes(
  url: string,
  deps: AudioFetchDeps = {},
): Promise<ArrayBuffer | null> {
  const source = String(url ?? '').trim();
  if (!source) return null;
  if (!/^https?:\/\//i.test(source) && !source.startsWith('data:')) return null;
  const key = source.split('#')[0];
  const cache = deps.cache ?? audioCache;
  const cached = cache.get(key);
  if (cached) {
    if (cache !== audioCache) {
      cache.delete(key);
      cache.set(key, cached);
    } else {
      rememberAudio(key, cached);
    }
    return cached;
  }

  if (source.startsWith('data:')) {
    const match = /^data:[^;]*;base64,(.*)$/i.exec(source);
    if (!match) return null;
    try {
      const binary = atob(match[1]);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const buffer = bytes.buffer;
      cache.set(key, buffer);
      return buffer;
    } catch {
      return null;
    }
  }

  try {
    let buffer: ArrayBuffer | null = null;
    if (deps.fetcher) {
      buffer = await deps.fetcher(key, { Referer: AUDIO_REFERER });
    } else {
      const response = await gmRequestPromise({
        method: 'GET',
        url: key,
        headers: { Referer: AUDIO_REFERER },
        responseType: 'arraybuffer',
        timeout: 30000,
      });
      if (response.status >= 200 && response.status < 300) {
        buffer = toArrayBuffer(response.response);
      }
    }
    if (!buffer || buffer.byteLength === 0) return null;
    if (cache !== audioCache) cache.set(key, buffer);
    else rememberAudio(key, buffer);
    return buffer;
  } catch {
    return null;
  }
}

// --------------------------------------------------------------------------- //
// 虚拟麦克风
// --------------------------------------------------------------------------- //

export interface VirtualMicLoadResult {
  ok: boolean;
  dur?: number;
  srcDur?: number;
  error?: string;
}

function pageWindow(win?: Window | null): (Window & typeof globalThis) | null {
  // P0-1：未显式传入时必须先取页面真实窗口（`unsafeWindow`），再回退沙箱 `window`。
  if (win) return win as Window & typeof globalThis;
  const page = getPageWindow();
  if (page) return page;
  if (typeof window !== 'undefined') return window as Window & typeof globalThis;
  return null;
}

export function virtualMicOf(win?: Window | null): VirtualMicController | null {
  const page = pageWindow(win) as
    | (Window & typeof globalThis & { __ucRec?: VirtualMicController })
    | null;
  if (!page) return null;
  if (page.__ucRec) return page.__ucRec;
  return installVirtualMicHook(page);
}

/**
 * 把音频写入虚拟麦克风并武装。返回的 `dur` 是「前置 pad + 可用音频长度」，
 * 调用方应使用它在录音时等待 `dur` 秒再停止。
 *
 * 注意：本函数只负责 arm(true)；调用方必须在 `finally` 中调用
 * `disarmVirtualMic(win)`（各 solve* 已内置）。
 */
export async function loadAudioIntoVirtualMic(
  win: Window | null | undefined,
  bytes: ArrayBuffer | Uint8Array,
  pad = 0.8,
  maxDur = 0,
): Promise<VirtualMicLoadResult> {
  const mic = virtualMicOf(win);
  if (!mic) return { ok: false, error: '虚拟麦克风不可用' };
  const result = await mic.loadAudioBytes(bytes, pad, maxDur);
  if (!result.ok) return { ok: false, error: result.error };
  mic.arm(true);
  return { ok: true, dur: result.dur, srcDur: result.srcDur };
}

export function disarmVirtualMic(win?: Window | null): void {
  try {
    virtualMicOf(win)?.arm(false);
  } catch {
    // ignore
  }
}

async function decodeBuffers(
  win: Window | null | undefined,
  buffers: ArrayBuffer[],
): Promise<AudioBuffer[]> {
  const mic = virtualMicOf(win);
  const out: AudioBuffer[] = [];
  for (const buffer of buffers) {
    try {
      const ctx = mic?.ctxOf();
      if (!ctx || typeof ctx.decodeAudioData !== 'function') continue;
      const decoded = await new Promise<AudioBuffer | null>((resolve) => {
        let settled = false;
        const done = (value: AudioBuffer | null): void => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        try {
          const maybe = ctx.decodeAudioData(
            buffer.slice(0),
            (value) => done(value),
            () => done(null),
          );
          if (maybe && typeof (maybe as Promise<AudioBuffer>).then === 'function') {
            (maybe as Promise<AudioBuffer>).then(
              (value) => done(value),
              () => done(null),
            );
          }
        } catch {
          done(null);
        }
      });
      if (decoded) out.push(decoded);
    } catch {
      // ignore
    }
  }
  return out;
}

// --------------------------------------------------------------------------- //
// 通用
// --------------------------------------------------------------------------- //

export type SpeakingOutcome = 'done' | 'failed' | 'skipped_record' | 'skipped_no_ai';

export interface SpeakingAiDeps {
  enabled?: boolean;
  ask?(prompt: string, options?: { screenshot?: string | null }): Promise<string | null>;
}

export interface SpeakingSynthDeps {
  synthesize?(text: string, options?: { voice?: string; model?: string }): Promise<ArrayBuffer | null>;
}

export type SolverLogLike =
  | ((message: string) => void)
  | { log(message: string): unknown };

function loggerOf(
  log?: (message: string) => void,
  logger?: SolverLogLike | null,
): (message: string) => void {
  if (log) return log;
  if (typeof logger === 'function') return logger;
  if (logger && typeof logger.log === 'function') return (message) => logger.log(message);
  return () => undefined;
}

export interface SpeakingDeps {
  doc?: Document | null;
  logger?: SolverLogLike | null;
  win?: Window | null;
  config?: Partial<UserConfig>;
  aiClient?: SpeakingAiDeps | null;
  synthesizer?: SpeakingSynthDeps | null;
  promptBuilder?: PromptBuilder;
  log?: (message: string) => void;
  now?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
  fetchAudio?: (url: string) => Promise<ArrayBuffer | null>;
  imageExtractor?: (elements: Element[]) => Promise<string[]>;
  /** 测试 / 真实场景可缩短的等待上限。 */
  recordUploadTimeoutMs?: number;
  recordFinishTimeoutMs?: number;
  oralTimeoutMs?: number;
  rolePlayTimeoutMs?: number;
  cardTimeoutMs?: number;
  /** 自由口语的朗读目标秒数（与 RECORD_MAX_SECONDS * 0.85 对齐）。 */
  targetSeconds?: number;
}

function resolveWin(deps: SpeakingDeps): Window & typeof globalThis | null {
  if (deps.win) return deps.win as Window & typeof globalThis;
  if (typeof window !== 'undefined') return window as Window & typeof globalThis;
  return null;
}

function textOf(element: Element | null | undefined): string {
  return element ? cleanText(elementText(element) || element.textContent || '') : '';
}

function queryAll(root: ParentNode, selector: string, win?: Window | null): Element[] {
  try {
    return [...root.querySelectorAll(selector)].filter((element) =>
      isReallyVisible(element, win),
    );
  } catch {
    return [];
  }
}

function first(root: ParentNode | null, selectors: readonly string[], win?: Window | null): Element | null {
  if (!root) return null;
  for (const selector of selectors) {
    for (const element of queryAll(root, selector, win)) return element;
  }
  return null;
}

/**
 * B-8：参考音频发现（Python `RECORD_ITEMS_JS.audioOf`）。
 * - `.audio-replay` 里的是「我的录音」，绝不能当原声；
 * - 只接受 http(s) / data URL；
 * - 优先 `.question-audio` 内的 audio，最后回退 `.question-audio.audio-origin[title]`。
 */
const ORIGIN_HINT = '.question-audio, .soundWrap, [class*="audio-origin"], [class*="audioOrigin"]';
const RECORDER_HINT = '.ucomp-recorder, .record-button-wrap, [class*="recorder"], [class*="Recorder"]';

function audioSrc(root: Element | null | undefined): string {
  if (!root) return '';
  const seen = new Set<Element>();
  const usable: Array<{ element: Element; src: string }> = [];
  for (const node of root.querySelectorAll('audio[src], audio[data-src], source[src]')) {
    if (seen.has(node)) continue;
    seen.add(node);
    if (node.closest('.audio-replay')) continue;
    // 录音区里的音频是「我的录音」，不是原声；除非它同时带原声标记
    if (node.closest(RECORDER_HINT) && !node.closest(ORIGIN_HINT)) continue;
    const src = String(node.getAttribute('src') ?? node.getAttribute('data-src') ?? '').trim();
    if (!/^(https?:|data:)/i.test(src)) continue;
    usable.push({ element: node, src });
  }
  const origin = usable.find((item) => Boolean(item.element.closest('.question-audio')));
  if (origin) return origin.src;
  if (usable.length) return usable[0].src;
  const originNode = root.querySelector('.question-audio.audio-origin[title]');
  const title = String(originNode?.getAttribute('title') ?? '').trim();
  if (/^(https?:|data:)/i.test(title)) return title;
  return '';
}

function scoreOf(root: Element | null | undefined): number | null {
  if (!root) return null;
  const own =
    root.matches('.score_layout, .score, [class*="score"]') ? textOf(root) : '';
  const hit = (own || textOf(root.querySelector('.score_layout, .score, [class*="score"]'))).match(
    /(\d{1,3}(?:\.\d+)?)/,
  );
  if (!hit) return null;
  const value = Number(hit[1]);
  return Number.isFinite(value) ? value : null;
}

/** 行分数：行本身读不到就向父级上溯（Score 常挂在兄弟/父节点上）。 */
function rowScoreNear(row: Element | null | undefined): number | null {
  if (!row) return null;
  // 角色扮演每行右侧就是一个 `.score` 数字，不是逐词朗读那套 `准确度：93`。
  const direct = row.querySelector('.score, .score_layout, [class*="score"]');
  if (direct) {
    const value = scoreOf(direct);
    if (value !== null && value >= 0 && value <= 100) return value;
  }
  const own = readRecordScore(row);
  if (own !== null) return own;
  let node: Element | null = row.parentElement;
  for (let depth = 0; node && depth < 2; depth += 1) {
    // 上溯时只认「行自己那一段」的分数，避免把别的行的分数算进来。
    const candidates = Array.from(node.children).filter((child) => child !== row);
    if (candidates.length > 1) break;
    const value = readRecordScore(node);
    if (value !== null) return value;
    node = node.parentElement;
  }
  return null;
}

function sleepDeps(deps: SpeakingDeps): (ms: number) => Promise<void> {
  return deps.sleepFn ?? ((ms: number) => (ms > 0 ? sleep(ms, deps.signal) : Promise.resolve()));
}

function nowDeps(deps: SpeakingDeps): () => number {
  return deps.now ?? (() => Date.now());
}

async function waitFor(
  deps: SpeakingDeps,
  check: () => boolean,
  timeoutMs: number,
  intervalMs = 250,
): Promise<boolean> {
  const now = nowDeps(deps);
  const sleepFn = sleepDeps(deps);
  const start = now();
  let attempts = 0;
  for (;;) {
    attempts += 1;
    if (deps.signal?.aborted) return false;
    if (check()) return true;
    if (attempts > 10000 || now() - start >= timeoutMs) return false;
    try {
      await sleepFn(intervalMs);
    } catch {
      return false;
    }
  }
}

function recordItems(question: Question): RecordItem[] {
  return Array.isArray(question.record_items) ? question.record_items : [];
}

function itemText(item: RecordItem, question: Question): string {
  return cleanText(
    String(item.text ?? item.prompt ?? (item.lines ?? []).join(' ') ?? question.text ?? ''),
  );
}

function isVocabularyItem(question: Question): boolean {
  // P1-12：只有真存在 `.vocabulary-wrapper`（或 parser 明确标了 `vocab`）才算 swiper
  // 词汇卡；仅凭 class 名含 vocabulary 会把普通句子跟读误判成词汇题。
  if (question.element?.querySelector('.vocabulary-wrapper')) return true;
  return recordItems(question).some((item) => item.vocab === true);
}

function isRolePlayQuestion(question: Question): boolean {
  if (question.element?.querySelector('.role-play-wrapper')) return true;
  // Step 1（Choose a role）没有任何录音控件，只有 A/B 两个圆钮：
  // 只认 `.role-play-wrapper` 会让这一屏落到普通录音/选择题路径上，永远做不完。
  if (question.element && isRolePlayPage(question.element)) return true;
  return recordItems(question).some((item) => item.role_play === true);
}

function isOralAloudQuestion(question: Question): boolean {
  return (
    questionTypeName(question) === 'ORAL_ALOUD' ||
    Boolean(question.element?.querySelector('.p-oral-aloud'))
  );
}

// --------------------------------------------------------------------------- //
// 词汇跟读（Swiper）
// --------------------------------------------------------------------------- //

interface SwiperLike {
  slideTo?(index: number, speed?: number): void;
  slideNext?(speed?: number): void;
  activeIndex?: number;
}

type SwiperContainer = Element & { swiper?: SwiperLike };

interface VocabCardInfo {
  word: string;
  definition: string;
  audio: string;
  duration: number;
  name: string;
  index: number;
  total: number;
  slideCount: number;
  hasButton: boolean;
  recording: boolean;
  recordings: string[];
}

const VOCAB_WRAPPER_SELECTOR = '.vocabulary-wrapper';
const VOCAB_BUTTON_SELECTOR = '.ucomp-recorder .button-record, .button-record';
const VOCAB_NEXT_SELECTORS = [
  '.swiper-button-next',
  '.action.next',
  '[class*="vocNext"]',
  '[class*="next-btn"]',
  '[class*="nextBtn"]',
];

/** 找到 `.vocabulary-wrapper`（root 自身或后代）。 */
function vocabularyWrapperOf(root: Element | null): Element | null {
  if (!root) return null;
  if (root.matches(VOCAB_WRAPPER_SELECTOR)) return root;
  return root.querySelector(VOCAB_WRAPPER_SELECTOR);
}

/** 当前活动卡片（排除 swiper 用于循环克隆的 duplicate slide）。 */
function vocabSlideOf(wrapper: Element): Element | null {
  const active = wrapper.querySelector('.swiper-slide-active');
  if (active && !active.classList.contains('swiper-slide-duplicate')) return active;
  const vocabSlide = wrapper.querySelector('.swiper-vocabulary-slide');
  if (vocabSlide && !vocabSlide.classList.contains('swiper-slide-duplicate')) {
    return vocabSlide;
  }
  return wrapper.querySelector('.swiper-slide:not(.swiper-slide-duplicate)');
}

function vocabRecordButton(wrapper: Element, slide: Element | null): Element | null {
  const local = slide?.querySelector(VOCAB_BUTTON_SELECTOR) ?? null;
  if (local) return local;
  return wrapper.querySelector(VOCAB_BUTTON_SELECTOR);
}

/** 非 duplicate 卡片数量（优先 `.swiper-slide`，兼容只有 `.swiper-vocabulary-slide` 的旧 DOM）。 */
function vocabSlideCount(wrapper: Element): number {
  const slides = wrapper.querySelectorAll('.swiper-slide:not(.swiper-slide-duplicate)');
  if (slides.length) return slides.length;
  return wrapper.querySelectorAll('.swiper-vocabulary-slide:not(.swiper-slide-duplicate)').length;
}

/** 1:1 移植 Python `VOCAB_CARD_JS`。 */
export function readVocabCardInfo(wrapper: Element): VocabCardInfo {
  const slide = vocabSlideOf(wrapper);
  const textIn = (root: Element | null, selector: string): string =>
    root ? textOf(root.querySelector(selector)) : '';
  const audioNode = slide?.querySelector('.soundWrap .question-audio audio, .soundWrap audio');
  const raw = String(
    audioNode?.getAttribute('src') ?? audioNode?.getAttribute('title') ?? '',
  ).trim();
  const durationMatch = /duration=([0-9.]+)/.exec(raw);
  const duration = durationMatch ? Number(durationMatch[1]) || 0 : 0;
  const nameMatch = /name=([^&]*)/.exec(raw);
  let name = '';
  if (nameMatch) {
    try {
      name = decodeURIComponent(nameMatch[1]);
    } catch {
      name = nameMatch[1];
    }
  }
  let index = 0;
  let total = 0;
  const spans = wrapper.querySelectorAll('.progressBar .ratio span');
  if (spans.length >= 2) {
    index = Number.parseInt(textOf(spans[0]), 10) || 0;
    total = Number.parseInt(textOf(spans[1]).replace(/[^0-9]/g, ''), 10) || 0;
  }
  const slideCount = vocabSlideCount(wrapper);
  // 单卡牌组偶尔不渲染 progressBar：把 index 当作 1，避免永远等不到目标卡
  if (index <= 0 && slideCount === 1) index = 1;
  const button = vocabRecordButton(wrapper, slide);
  const recordings: string[] = [];
  for (const scope of [slide, wrapper]) {
    if (!scope) continue;
    for (const audio of scope.querySelectorAll('.practice-recorder audio')) {
      const src = String(audio.getAttribute('src') ?? '');
      if (src && !recordings.includes(src)) recordings.push(src);
    }
  }
  return {
    word: textIn(slide, '.vocWord .component-htmlview'),
    definition: textIn(slide, '.explanations'),
    audio: raw,
    duration,
    name,
    index,
    total,
    slideCount,
    hasButton: Boolean(button),
    recording: Boolean(button?.querySelector('svg rect[fill="currentColor"]')),
    recordings,
  };
}

function swiperInstance(wrapper: Element): SwiperLike | null {
  try {
    // 注意方向：`.swiper-container` 是 wrapper 的**后代**，不是祖先
    const container = wrapper.querySelector(
      '.swiper-container, [class*="swiper-container"]',
    ) as SwiperContainer | null;
    if (container?.swiper) return container.swiper;
  } catch {
    // ignore
  }
  return null;
}

function windowSwiper(win: Window | null, key: string): SwiperLike | null {
  const page = win as (Window & Record<string, unknown>) | null;
  const value = page?.[key];
  return value && typeof value === 'object' ? (value as SwiperLike) : null;
}

/** 1:1 移植 Python `VOCAB_NEXT_JS`（`reset=true` 回到第 1 张）。 */
export function moveVocabSlide(
  wrapper: Element,
  win: Window | null,
  reset = false,
): 'swiper' | 'button' | 'window' | '' {
  const move = (instance: SwiperLike | null): boolean => {
    if (!instance) return false;
    if (reset) {
      if (typeof instance.slideTo !== 'function') return false;
      instance.slideTo(0, 0);
      return true;
    }
    if (typeof instance.slideNext !== 'function') return false;
    instance.slideNext(0);
    return true;
  };
  if (move(swiperInstance(wrapper))) return 'swiper';
  if (!reset) {
    for (const selector of VOCAB_NEXT_SELECTORS) {
      const button = wrapper.querySelector(selector);
      if (!button) continue;
      safeClick(button, win) || jsMouseClick(button, win);
      return 'button';
    }
  }
  for (const key of ['vocSwiper', 'swiper', 'mySwiper']) {
    if (move(windowSwiper(win, key))) return 'window';
  }
  return '';
}

/**
 * 等目标卡片就绪：`index` 必须等于目标值、单词非空；录音模式下还要求有录音按钮。
 * 最多 24 次轮询（合计 `cardTimeoutMs`，默认 6s）。
 */
async function waitVocabCard(
  wrapper: Element,
  targetIndex: number,
  deps: SpeakingDeps,
  requireButton: boolean,
): Promise<VocabCardInfo | null> {
  const now = nowDeps(deps);
  const sleepFn = sleepDeps(deps);
  const timeout = Math.max(250, deps.cardTimeoutMs ?? 6000);
  const interval = Math.max(50, Math.round(timeout / 24));
  const start = now();
  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (deps.signal?.aborted) return null;
    const info = readVocabCardInfo(wrapper);
    const indexReady = info.index === targetIndex || (info.index <= 0 && info.slideCount <= 1);
    if (indexReady && info.word && (!requireButton || info.hasButton)) return info;
    if (now() - start >= timeout) break;
    try {
      await sleepFn(interval);
    } catch {
      return null;
    }
  }
  return null;
}

/** `_wait_vocab_upload`：确认本次录音出现了新的非 blob 上传地址。 */
async function waitVocabUpload(
  wrapper: Element,
  baseline: VocabCardInfo,
  deps: SpeakingDeps,
): Promise<boolean> {
  const previous = new Set(baseline.recordings);
  return waitFor(
    deps,
    () => {
      const info = readVocabCardInfo(wrapper);
      if (info.index !== baseline.index || info.word !== baseline.word) return false;
      const uploaded = info.recordings.some(
        (src) => /^https?:\/\//i.test(src) && !previous.has(src),
      );
      return uploaded && !info.recording;
    },
    deps.recordUploadTimeoutMs ?? 30000,
    250,
  );
}

/** `_stop_vocab_recording_if_active`：残留录音状态先停再重试。 */
async function stopVocabRecordingIfActive(
  wrapper: Element,
  info: VocabCardInfo,
  deps: SpeakingDeps,
): Promise<VocabCardInfo | null> {
  if (!info.recording) return info;
  const win = resolveWin(deps);
  const button = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
  if (button) safeClick(button, win) || jsMouseClick(button, win);
  await waitFor(deps, () => !readVocabCardInfo(wrapper).recording, 3000, 250);
  return readVocabCardInfo(wrapper);
}

/** `_record_vocab_card`：注入卡片原声（或 TTS）→ 开始/停止录音 → 等上传。 */
async function recordVocabCard(
  wrapper: Element,
  info: VocabCardInfo,
  deps: SpeakingDeps,
): Promise<boolean> {
  const log = loggerOf(deps.log, deps.logger);
  const win = resolveWin(deps);
  const sleepFn = sleepDeps(deps);
  const word = info.word;
  const url = info.audio.split('#')[0].trim();
  const bytes = url
    ? await (deps.fetchAudio ?? ((value: string) => fetchAudioBytes(value)))(url)
    : await synthesizeBytes(word, deps);
  if (!bytes) {
    log(`   ${word}: ${url ? '原声下载失败' : 'TTS 生成失败'}`);
    return false;
  }
  const baseline = readVocabCardInfo(wrapper);
  if (baseline.index !== info.index || baseline.word !== word) return false;
  const button = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
  if (!button) {
    log(`   ${word}: 没找到录音按钮`);
    return false;
  }
  const pad = RECORD_LEAD_PAD;
  const loaded = await loadAudioIntoVirtualMic(win, bytes, pad, 0);
  if (!loaded.ok) {
    log(`   ${word}: 音频注入失败`);
    return false;
  }
  const clip = loaded.dur || info.duration + pad;
  try {
    safeClick(button, win);
    await sleepFn(Math.max(0, clip + 0.8) * 1000);
    const stopButton = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
    if (!stopButton || !(safeClick(stopButton, win) || jsMouseClick(stopButton, win))) {
      log(`   ${word}: 点击停止失败`);
      return false;
    }
    if (deps.signal?.aborted) return false;
    if (!(await waitVocabUpload(wrapper, baseline, deps))) {
      log(`   ${word}: 未确认本次录音上传完成`);
      return false;
    }
    return true;
  } finally {
    disarmVirtualMic(win);
  }
}

/**
 * 词汇跟读：`vocab_total` 驱动逐张翻页（录音后可配置为只遍历不录音）。
 *
 * 严格返回 `done === total`：只录了 1 张就报完成会把整题当作已完成，
 * 导致剩余单词全部漏答。
 */
export async function solveVocabularyReadAloud(
  question: Question,
  deps: SpeakingDeps = {},
): Promise<boolean> {
  const log = loggerOf(deps.log, deps.logger);
  const win = resolveWin(deps);
  const wrapper = vocabularyWrapperOf(question.element ?? null);
  if (!wrapper) return false;
  const sleepFn = sleepDeps(deps);
  const recordEnabled = (deps.config ?? {}).vocab_record_enabled !== false;
  const firstItem = recordItems(question)[0] ?? {};
  const initial = readVocabCardInfo(wrapper);
  let total = Number(firstItem.vocab_total ?? 0) || 0;
  if (total <= 0) total = initial.total > 0 ? initial.total : initial.slideCount;
  if (total <= 0) {
    log('   未读到词汇卡片总数，停止以免遗漏卡片');
    return false;
  }
  log(
    `   词汇跟读：共 ${total} 张卡片，${
      recordEnabled ? '使用页面原声逐张跟读（不调用 AI）' : '已关闭词汇录音，仅遍历卡片'
    }`,
  );

  try {
    if (initial.index !== 1) {
      if (!moveVocabSlide(wrapper, win, true)) {
        log('   无法返回第一张词汇卡片，停止');
        return false;
      }
    }
  } catch {
    return false;
  }

  let done = 0;
  try {
    for (let targetIndex = 1; targetIndex <= total; targetIndex += 1) {
      if (deps.signal?.aborted) return false;
      let info = await waitVocabCard(wrapper, targetIndex, deps, recordEnabled);
      if (!info) {
        log(`   第 ${targetIndex} 张卡片尚未就绪，停止`);
        break;
      }
      const word = info.word;
      if (!recordEnabled) {
        log(`   词汇学习 [${targetIndex}/${total}] ${word}（已关闭词汇录音，直接切换下一词）`);
        await sleepFn(400);
        done += 1;
      } else {
        let ok = await recordVocabCard(wrapper, info, deps);
        if (!ok && !deps.signal?.aborted) {
          log(`   词汇跟读 [${targetIndex}/${total}] ${word} 首次失败，重试一次...`);
          await sleepFn(500);
          let retryInfo = await waitVocabCard(wrapper, targetIndex, deps, true);
          if (retryInfo?.recording) {
            retryInfo = await stopVocabRecordingIfActive(wrapper, retryInfo, deps);
          }
          if (retryInfo && !retryInfo.recording) {
            ok = await recordVocabCard(wrapper, retryInfo, deps);
            info = retryInfo;
          }
        }
        log(`   词汇跟读 [${targetIndex}/${total}] ${word} -> ${ok ? 'OK' : '失败'}`);
        if (!ok || deps.signal?.aborted) return false;
        done += 1;
      }

      if (targetIndex === total) {
        // Python：末页另有总结卡（slideCount > total）时再翻一页并短暂停留
        if (info.slideCount > total) {
          try {
            moveVocabSlide(wrapper, win, false);
          } catch {
            // ignore
          }
          await sleepFn(1500);
        }
        break;
      }
      const moved = moveVocabSlide(wrapper, win, false);
      if (!moved) {
        log('   找不到下一张卡片的切换方式，停止');
        break;
      }
    }
  } catch {
    // 中止（sleep 被 reject）或卡片 DOM 异常：一律按未完成处理
    return false;
  }
  log(`   词汇跟读完成 ${done}/${total} 张`);
  return done === total && !deps.signal?.aborted;
}

async function synthesizeBytes(text: string, deps: SpeakingDeps): Promise<ArrayBuffer | null> {
  const spoken = cleanSpeechScript(text);
  if (!spoken || !deps.synthesizer?.synthesize) return null;
  try {
    return await deps.synthesizer.synthesize(spoken);
  } catch {
    return null;
  }
}

// --------------------------------------------------------------------------- //
// 段落朗读
// --------------------------------------------------------------------------- //

/** 段落朗读：TTS 注入 → `.button-start` → 倒计时到达 `dur+1` 停止 → 等分数。 */
export async function solveOralAloud(
  question: Question,
  deps: SpeakingDeps = {},
): Promise<boolean> {
  const log = loggerOf(deps.log, deps.logger);
  const win = resolveWin(deps);
  const root =
    question.element?.querySelector('.p-oral-aloud') ?? question.element ?? null;
  if (!root) return false;
  if (scoreOf(root) !== null) {
    log('   段落朗读已有分数，跳过');
    return true;
  }
  const sentences = queryAll(root, '.p-oral-aloud-sentence .component-htmlview', win)
    .map((node) => textOf(node))
    .filter((text) => text.length > 40);
  const text = cleanText(
    (sentences.length ? sentences.join(' ') : textOf(root) || String(question.text ?? '')).slice(0, 900),
  );
  const bytes = await synthesizeBytes(text, deps);
  if (!bytes) {
    log('   段落朗读缺少 TTS 音频，跳过本题');
    return false;
  }
  const button =
    first(root, ['.p-oral-aloud-button .button-start', '.button-start'], win) ??
    first(root, ['.button-start', 'button'], win);
  if (!button) return false;

  const now = nowDeps(deps);
  const sleepFn = sleepDeps(deps);
  const start = now();
  let stopAfter = 0;
  /** 倒计时首次出现非零（真正开始计时）的时刻；停止基准必须从它起算。 */
  let activeStart: number | null = null;
  try {
    const loaded = await loadAudioIntoVirtualMic(win, bytes, 0.8, 105);
    if (!loaded.ok) return false;
    stopAfter = (loaded.dur ?? 0) + 1.0;
    safeClick(button, win);

    const timeout = deps.oralTimeoutMs ?? 420000;
    let stopped = false;
    for (;;) {
      if (deps.signal?.aborted) return false;
      if (scoreOf(root) !== null) return true;
      const countdown = textOf(root.querySelector('.count-down-time'));
      const match = /(\d{1,2}):(\d{2})/.exec(countdown);
      const active = Boolean(match && (Number(match[1]) > 0 || Number(match[2]) > 0));
      if (active) {
        if (activeStart === null) activeStart = now();
        if (
          !stopped &&
          stopAfter > 0 &&
          now() - activeStart >= stopAfter * 1000
        ) {
          const stopButton = first(
            root,
            ['.record-icon.button-record', RECORD_BUTTON_SELECTOR],
            win,
          );
          if (stopButton) safeClick(stopButton, win) || jsMouseClick(stopButton, win);
          stopped = true;
        }
      }
      if (now() - start >= timeout) {
        log('   段落朗读等待分数超时');
        return false;
      }
      try {
        await sleepFn(2000);
      } catch {
        return false;
      }
    }
  } finally {
    disarmVirtualMic(win);
  }
}

// --------------------------------------------------------------------------- //
// 角色扮演
// --------------------------------------------------------------------------- //

interface RolePlayChild {
  role?: unknown;
  name?: unknown;
  roleName?: unknown;
  contents?: unknown;
  content?: unknown;
  [key: string]: unknown;
}

function rolePlayAudioUrls(root: Element, roleName: string, recordTimeMs: number): string[] {
  const urls: string[] = [];
  for (const fiber of fiberWalk(root)) {
    const props = fiber.memoizedProps as { question?: { children?: unknown } } | undefined;
    const question = props?.question;
    const children = question?.children;
    if (!Array.isArray(children)) continue;
    const nodes = children as RolePlayChild[];
    const target = roleName.trim().toLowerCase();
    const matching = nodes.filter((node) => {
      const label = String(node.role ?? node.name ?? node.roleName ?? '')
        .trim()
        .toLowerCase();
      if (!target || !label) return false;
      // 收紧匹配：`includes('a')` 会把 "female" 也算成 A 角色。
      return label === target || label.startsWith(`${target} `) || label.includes(`role ${target}`);
    });
    const selected = matching.length ? matching : nodes;
    for (const node of selected) {
      const contents = (node.contents ?? node.content ?? []) as unknown;
      if (!Array.isArray(contents)) continue;
      for (const content of contents) {
        if (!content || typeof content !== 'object') continue;
        const record = content as Record<string, unknown>;
        if (record.type !== 1) continue;
        const url = String(record.path ?? record.url ?? record.src ?? '').trim();
        if (/^https?:\/\//i.test(url)) urls.push(url);
      }
    }
    if (urls.length) break;
  }
  // 兜底：页面上可见的原声 URL（仅当 fiber 不可用时）。
  if (!urls.length) {
    for (const audio of root.querySelectorAll('audio[src]')) {
      const src = String(audio.getAttribute('src') ?? '');
      if (/^https?:\/\//i.test(src)) urls.push(src);
    }
  }
  const limit = recordTimeMs > 0 ? Math.ceil(recordTimeMs / 3000) : urls.length;
  return urls.slice(0, Math.max(1, limit));
}

function* fiberWalk(element: Element): Generator<Record<string, unknown>> {
  const record = element as unknown as Record<string, unknown>;
  let fiber: unknown = null;
  for (const key of Object.keys(record)) {
    if (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$')) {
      fiber = record[key];
      break;
    }
  }
  let depth = 0;
  while (fiber && typeof fiber === 'object' && depth < 12) {
    yield fiber as Record<string, unknown>;
    fiber = (fiber as { return?: unknown }).return;
    depth += 1;
  }
}

function rolePlayRecordTimeMs(root: Element): number {
  for (const fiber of fiberWalk(root)) {
    const props = fiber.memoizedProps as { question?: { children?: unknown } } | undefined;
    const children = props?.question?.children;
    if (!Array.isArray(children)) continue;
    let total = 0;
    for (const child of children) {
      if (!child || typeof child !== 'object') continue;
      const config = (child as { config?: { recordTime?: unknown } }).config;
      const value = Number(config?.recordTime ?? 0);
      if (Number.isFinite(value) && value > 0) total += value;
    }
    if (total > 0) return total;
  }
  return 0;
}

/** 角色扮演：选角色 → 读原声 → 队列注入 → 点座位 → 等全部得分。 */
export async function solveRolePlay(
  question: Question,
  deps: SpeakingDeps = {},
): Promise<boolean> {
  const log = loggerOf(deps.log, deps.logger);
  const win = resolveWin(deps);
  const scope = question.element ?? null;
  const root = rolePlayRootOf(scope) ?? scope;
  if (!root) return false;
  const doc = root.ownerDocument ?? scope?.ownerDocument ?? null;
  const liveRoot = (): Element | null => {
    if (root.isConnected) return rolePlayRootOf(root) ?? root;
    if (scope?.isConnected) return rolePlayRootOf(scope) ?? scope;
    return doc ? rolePlayRootOf(doc.body) : null;
  };

  // ① 选角色。Step 1 没有任何录音控件，必须先点掉，否则后面所有等待都会超时。
  const prefer = String(
    (deps.config as { role_play_prefer_role?: unknown } | undefined)?.role_play_prefer_role ?? 'A',
  );
  let roleName = '';
  if (!rolePlayRecordEntryOf(root, win) && needsRoleChoice(root, win)) {
    const picked = chooseRole(root, prefer, win);
    if (picked) {
      roleName = picked.role;
      log(`   角色扮演：选择角色 ${roleName}`);
    }
  }
  if (!roleName) roleName = selectedRoleOf(liveRoot() ?? root) ?? '';
  // 刚点完角色时页面可能还没把选中态渲染出来：按配置兜底，
  // 否则 roleName 为空会退化成「A/B 全部台词都念」。
  if (!roleName) roleName = prefer.trim().toUpperCase();

  // ② 等 Step 2 的录音入口（选角后 React 会整体重渲染，旧节点可能已脱离文档）。
  const entry = await waitFor(
    deps,
    () => Boolean(rolePlayRecordEntryOf(liveRoot() ?? root, win)),
    deps.cardTimeoutMs ?? 12000,
    250,
  )
    ? rolePlayRecordEntryOf(liveRoot() ?? root, win)
    : null;
  if (!entry) {
    log(
      `   角色扮演：未出现录音入口（当前角色 ${roleName || '未知'}，可选 ${roleChoicesOf(
        liveRoot() ?? root,
        win,
      )
        .map((item) => item.role)
        .join('/')}）`,
    );
    return false;
  }

  // ③ 本人台词：只念自己这个角色，绝不把对方台词一起念。
  const targets = rolePlayTargetsOf(liveRoot() ?? root, roleName, win);
  if (targets.length) {
    log(`   角色扮演：角色 ${roleName || '全部'}，本人台词 ${targets.length} 句`);
  }

  const recordTimeMs =
    rolePlayRecordTimeMs(root) ||
    Number((deps.config as { recordTime?: unknown })?.recordTime ?? 0) ||
    0;
  const urls = rolePlayAudioUrls(root, roleName, recordTimeMs);
  const audioBuffers: ArrayBuffer[] = [];
  for (const url of urls) {
    const bytes = await (deps.fetchAudio ?? ((value) => fetchAudioBytes(value)))(url);
    if (bytes) audioBuffers.push(bytes);
  }
  // 拿不到原声就自己念：台词已经有，TTS 比「未找到原声台词」直接失败更有用。
  if (!audioBuffers.length && targets.length && deps.synthesizer?.synthesize) {
    for (const target of targets) {
      let bytes: ArrayBuffer | null = null;
      try {
        bytes = await deps.synthesizer.synthesize(target.text);
      } catch {
        bytes = null;
      }
      if (bytes) audioBuffers.push(bytes);
    }
    if (audioBuffers.length) {
      log(`   角色扮演：原声缺失，改用 TTS 朗读 ${audioBuffers.length} 句`);
    }
  }
  if (!audioBuffers.length) {
    log('   角色扮演未找到原声台词，TTS 也不可用');
    return false;
  }

  const mic = virtualMicOf(win);
  if (!mic) return false;
  const decoded = await decodeBuffers(win, audioBuffers);
  if (!decoded.length) {
    log('   角色扮演音频解码失败');
    return false;
  }
  const now = nowDeps(deps);
  const start = now();
  const timeout = deps.rolePlayTimeoutMs ?? clamp(recordTimeMs * 2 + 120000, 120000, 600000);
  let clicked = false;
  try {
    if (mic.pushRolePlayBuffers) mic.pushRolePlayBuffers(decoded);
    mic.arm(true);
    safeClick(entry, win) || jsMouseClick(entry, win);
    clicked = true;
    for (;;) {
      if (deps.signal?.aborted) return false;
      const live = liveRoot() ?? root;
      const rows = rolePlayTargetsOf(live, roleName, win);
      const numeric = rows
        .map((row) => rowScoreNear(row.element))
        .filter((value): value is number => value !== null);
      if (rows.length && numeric.length >= rows.length) return true;
      if (!rows.length) {
        // 行解析不到时退回原来的分数节点判定。
        const scores = queryAll(live, '.role-reply .score:not(.hide)', win)
          .map((score) => scoreOf(score))
          .filter((value): value is number => value !== null);
        if (scores.length >= decoded.length) return true;
      }
      const elapsed = now() - start;
      if (elapsed >= timeout) {
        log(`   角色扮演等待得分超时（${Math.round(elapsed / 1000)}s）`);
        return false;
      }
      // 点一次没进入录音态（按钮是「开始/结束」切换）时补点一次，别死等到超时。
      if (clicked && elapsed > 15000 && numeric.length === 0) {
        log('   角色扮演 15s 无评分，补点一次录音入口');
        safeClick(entry, win) || jsMouseClick(entry, win);
        clicked = false;
      }
      try {
        await sleepDeps(deps)(500);
      } catch {
        return false;
      }
    }
  } finally {
    try {
      mic.clearRolePlayQueue?.();
    } catch {
      // ignore
    }
    disarmVirtualMic(win);
  }
}

// --------------------------------------------------------------------------- //
// 逐句跟读 / 视频配音 / 自由口语
// --------------------------------------------------------------------------- //

function buildScriptPrompt(question: Question, item: RecordItem, deps: SpeakingDeps): string {
  const builder = deps.promptBuilder ?? new PromptBuilder();
  const target = Number(deps.targetSeconds ?? 89);
  const base = builder.buildSpeakingScript(
    { ...question, text: itemText(item, question) || question.text },
    String(question.directions ?? ''),
    target,
  );
  return base;
}

async function speakingScript(
  question: Question,
  item: RecordItem,
  deps: SpeakingDeps,
): Promise<string | null> {
  const ai = deps.aiClient;
  if (!ai || ai.enabled === false || typeof ai.ask !== 'function') return null;
  const prompt = buildScriptPrompt(question, item, deps);
  let screenshot: string | null = null;
  const config = deps.config ?? {};
  const root = question.element;
  if (config.screenshot && root?.querySelector('img[src], img[data-src]')) {
    try {
      const extractor = deps.imageExtractor ?? ((elements: Element[]) => extractImagesAsDataUrls(elements));
      const images = await extractor([root]);
      screenshot = images[0] ?? null;
    } catch {
      screenshot = null;
    }
  }
  try {
    const answer = await ai.ask(prompt, { screenshot });
    const script = cleanSpeechScript(answer ?? '');
    return script || null;
  } catch {
    return null;
  }
}

interface RecordRowState {
  score: number | null;
  /** 仍在录音（停图标在录音按钮内部，不是整行任意 svg）。 */
  stop: boolean;
  /** 非 blob/data 的 http 音频数（上传成功的录音 + 样音）。 */
  uploaded: number;
  /** blob/data 音频数（本地已录但未上传）。 */
  blob: number;
}

function audioSrcOf(audio: Element): string {
  return String(audio.getAttribute('src') ?? '').trim();
}

/**
 * 1:1 移植 Python `RECORD_ROW_STATE_JS`：
 * - 行选择三级回退（句子行 → 配音行 → record-button-group）；
 * - 分数取 `.score_layout`，必要时把 scope 扩到外层容器；
 * - 排除 `.paragraphPlayerContainer` 与 `.record-button-wrap`（除 `.audio-replay`）的样音；
 * - `uploaded` / `blob` 分开统计，避免「本来就有样音」被当成已录音。
 */
function rowState(row: Element): RecordRowState {
  const blank: RecordRowState = { score: null, stop: false, uploaded: 0, blob: 0 };
  if (!row) return blank;
  let scope: Element = row;
  try {
    const outer = row.closest('.oral-paragraph-container, .p-oral-personal-state');
    if (
      outer &&
      !row.querySelector('.score_layout') &&
      outer.querySelectorAll(RECORD_BUTTON_SELECTOR).length === 1
    ) {
      scope = outer;
    }
  } catch {
    scope = row;
  }
  const scoreNode =
    row.querySelector('.score_layout') ??
    (row.matches('.item') ? row.querySelector('.score') : null) ??
    scope.querySelector('.score_layout');
  const scoreText = scoreNode ? textOf(scoreNode) : '';
  const scoreMatch = /(\d{1,3})/.exec(scoreText);
  const icon = row.querySelector(RECORD_BUTTON_SELECTOR);
  const stop = Boolean(icon?.querySelector('svg rect[fill="currentColor"]'));
  const audios = [...scope.querySelectorAll('audio')].filter((audio) => {
    if (audio.closest('.paragraphPlayerContainer')) return false;
    if (audio.closest('.record-button-wrap') && !audio.closest('.audio-replay')) return false;
    return audioSrcOf(audio).length > 0;
  });
  const blob = audios.filter((audio) => /^(?:blob:|data:)/i.test(audioSrcOf(audio))).length;
  return {
    score: scoreMatch ? Number(scoreMatch[1]) : null,
    stop,
    uploaded: audios.length - blob,
    blob,
  };
}

/** 行分数：`.score_layout` 优先，其次「准确度/流利度/完整度」标签。 */
function rowScoreOf(row: Element): number | null {
  const state = rowState(row);
  if (state.score !== null) return state.score;
  return readRecordScore(row);
}

/**
 * 朗读文本清洗：
 * - 去掉「准确度：93」这类评分标签（读出来会被识别成无关内容）；
 * - 中英混排（英文表达 + 中文释义）时只保留英文，中文释义不参与朗读。
 */
export function speechReadyText(raw: string): string {
  const text = stripRecordScoreLabels(String(raw ?? ''));
  if (!text) return '';
  if (!/[A-Za-z]{2}/.test(text)) return text;
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  if (cjk === 0) return text;
  if (cjk / text.length >= 0.5) return text;
  return cleanText(text.replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, ' '));
}

/** 逐句跟读 / 视频配音 / 自由口语：逐行虚拟麦克风录音（首轮 + 缺失行补录）。 */
export async function solveRecordItems(
  question: Question,
  deps: SpeakingDeps = {},
): Promise<SpeakingOutcome> {
  const log = loggerOf(deps.log, deps.logger);
  const win = resolveWin(deps);
  const root = question.element;
  if (!root) return 'failed';
  const buttons = queryAll(root, RECORD_BUTTON_SELECTOR, win);
  if (!buttons.length) return 'failed';
  const items = recordItems(question);
  const hasOwnText = (item: RecordItem): boolean => {
    const text = cleanText(String(item.text ?? item.prompt ?? ''));
    return Boolean(text) && !isRecordControlText(text);
  };
  // B-3/B-4：只有「既无原声又无台词」才需要 AI 写稿；有台词的题直接 TTS 读原文
  const needsScript =
    question.needs_speech_script === true ||
    (items.length > 0 && items.some((item) => !String(item.url ?? '').trim() && !hasOwnText(item)));
  if (needsScript && (!deps.aiClient || deps.aiClient.enabled === false || typeof deps.aiClient.ask !== 'function')) {
    log('   主观口语题需要 AI 写稿，但未配置 AI 接口，跳过该任务');
    return 'skipped_no_ai';
  }

  // B-16：解析阶段去重了同行的多个录音按钮，必须用 `row_index` 找回对应按钮，
  // 而不是用 item 下标去点 buttons 数组。
  interface RecordTarget {
    button: Element;
    item: RecordItem;
  }
  const targets: RecordTarget[] = [];
  if (items.length) {
    for (const [itemIndex, item] of items.entries()) {
      const rawIndex = Number(item.row_index);
      const button =
        Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < buttons.length
          ? buttons[rawIndex]
          : buttons[itemIndex];
      if (button) targets.push({ button, item });
    }
  } else {
    for (const [index, button] of buttons.entries()) targets.push({ button, item: {} });
  }
  if (!targets.length) return 'failed';
  if (items.length && targets.length !== items.length) {
    log('   录音条目与录音按钮数量不匹配，保留未完成');
    return 'failed';
  }

  const sleepFn = sleepDeps(deps);
  // 通过线同时决定「跳过已录条目」与「提交前自检」：低于通过线的必须重录
  const passScore = clamp(Number(deps.config?.record_pass_score ?? 80), 0, 100);
  const preScored = targets.filter((target) => {
    const score = rowScoreOf(recordRowOf(target.button, String(target.item.text ?? '')));
    return score !== null && score >= passScore;
  }).length;
  log(
    `   逐条录音：共 ${targets.length} 条${preScored ? `，其中 ${preScored} 条已有分数（跳过）` : ''}`,
  );

  const recordRow = async (index: number): Promise<boolean> => {
    if (deps.signal?.aborted) return false;
    const target = targets[index];
    const button = target.button;
    const item = target.item;
    const row = recordRowOf(button, String(item.text ?? ''));
    // 逐条朗读题：已打过分的条目不重录，避免把 93/92/100 的成绩刷掉
    const existingScore = rowScoreOf(row);
    if (existingScore !== null && existingScore >= passScore) {
      log(`   第 ${index + 1} 条已有分数 ${existingScore}（≥${passScore}），跳过`);
      return true;
    }
    if (existingScore !== null) {
      log(`   第 ${index + 1} 条仅 ${existingScore} 分（需 ≥${passScore}），重新录制`);
    }
    const mediaUrl = String(item.url ?? '') || audioSrc(row);
    const rawOwnText = mediaUrl ? '' : speechReadyText(String(item.text ?? item.prompt ?? ''));
    // 「02:00 点击按钮，结束录音」是控件提示，不是台词：宁可让 AI 写稿也不能 TTS 它
    const ownText = isRecordControlText(rawOwnText) ? '' : rawOwnText;
    if (rawOwnText && !ownText) {
      log(`   第 ${index + 1} 条只有录音按钮提示（「${rawOwnText.slice(0, 30)}」），改由 AI 写稿`);
    }
    let bytes: ArrayBuffer | null = null;

    if (mediaUrl) {
      bytes = await (deps.fetchAudio ?? ((url) => fetchAudioBytes(url)))(mediaUrl);
    } else if (ownText) {
      // B-3：自带台词 → 直接 TTS 读原文，绝不调用 AI 编造 150 词独白
      if (!deps.synthesizer?.synthesize) {
        log('   TTS 已关闭且未找到原声，跳过该题（设置 →「朗读题免密钥发音」打开即可用百度发音）');
        return false;
      }
      log(`   朗读「${ownText.slice(0, 60)}」`);
      try {
        bytes = await deps.synthesizer.synthesize(ownText);
      } catch {
        bytes = null;
      }
      if (!bytes) {
        log('   TTS 合成失败，跳过该题');
        return false;
      }
    } else {
      // 编排器已经写过稿时直接复用，避免同一题重复请求 AI（还能省 token）；
      // 多条目题不共用一份稿，否则两句会念同一段。
      const cachedScript =
        targets.length === 1 ? cleanSpeechScript(String(question.speech_script ?? '')) : '';
      const script = cachedScript || (await speakingScript(question, item, deps));
      if (needsScript && !script) {
        log(`   第 ${index + 1} 句口语稿生成失败，跳过该句`);
        return false;
      }
      if (script) {
        question.speech_script = script;
        if (!deps.synthesizer?.synthesize) {
          log('   TTS 已关闭，跳过该题');
          return false;
        }
        try {
          bytes = await deps.synthesizer.synthesize(script);
        } catch {
          bytes = null;
        }
        if (!bytes) {
          log('   TTS 合成失败，跳过该题');
          return false;
        }
      }
    }
    if (!bytes) {
      log(`   第 ${index + 1} 句缺少音频，跳过该句`);
      return false;
    }

    const baseline = rowState(row);
    const pads = mediaUrl ? [RECORD_LEAD_PAD, RECORD_RETRY_PAD] : [RECORD_LEAD_PAD];
    let ok = false;
    for (const pad of pads) {
      if (deps.signal?.aborted) return false;
      let clip = 0;
      try {
        const loaded = await loadAudioIntoVirtualMic(
          win,
          bytes,
          pad,
          mediaUrl ? 0 : RECORD_MAX_SECONDS,
        );
        if (!loaded.ok) return false;
        clip = loaded.dur ?? 0;
        safeClick(button, win);
        await sleepFn(Math.max(0, clip + 1.0) * 1000);
        // 仅当仍在录音态时才点停止（避免把第二次点击当成新的开始录音）
        if (rowState(row).stop) safeClick(button, win) || jsMouseClick(button, win);

        const timeout = deps.recordFinishTimeoutMs ?? clamp(clip * 1.2, 30, 120) * 1000;
        const finished = await waitFor(
          deps,
          () => {
            const current = rowState(row);
            if (current.score !== null) return current.score >= 60;
            // 逐条朗读题没有 `.score_layout`，分数以「准确度：93」文本出现
            const textScore = readAloudScoreOf(row);
            if (textScore !== null) return textScore >= 60;
            // 必须看到**新的**上传/新录音：行内原本就有样音 audio 不算成功
            return (
              current.uploaded > baseline.uploaded || current.blob > baseline.blob
            );
          },
          timeout,
          500,
        );
        const finalScore = rowScoreOf(row);
        ok = finished && (finalScore === null || finalScore >= 60);
      } catch {
        // 中止 / sleep 被 reject：本行按失败处理，不抛出
        ok = false;
      } finally {
        disarmVirtualMic(win);
      }
      if (ok) break;
      log(`   第 ${index + 1} 句录音未通过（pad=${pad}s），${pad === RECORD_LEAD_PAD ? '换 1.3s 重试' : '放弃'}`);
    }
    return ok;
  };

  const results: boolean[] = new Array(targets.length).fill(false);
  try {
    for (let index = 0; index < targets.length; index += 1) {
      if (deps.signal?.aborted) return 'failed';
      results[index] = await recordRow(index);
    }
    // P2-6：首轮结束后扫一遍，对未录成功 / 缺失分数的行补录一轮
    const missing = results
      .map((value, index) => (value ? -1 : index))
      .filter((index) => index >= 0);
    if (missing.length) {
      log(`   有 ${missing.length} 条没有录制结果，补录: ${missing.map((i) => i + 1).join(',')}`);
      for (const index of missing) {
        if (deps.signal?.aborted) return 'failed';
        results[index] = await recordRow(index);
      }
    }
  } finally {
    disarmVirtualMic(win);
  }
  return results.every(Boolean) ? 'done' : 'failed';
}

// --------------------------------------------------------------------------- //
// 入口分发
// --------------------------------------------------------------------------- //

/** 录音/口语题总入口；命中 `skip_record_mode` 时返回 `skipped_record`。 */
export async function solveRecordQuestion(
  question: Question,
  deps: SpeakingDeps = {},
): Promise<SpeakingOutcome> {
  const config = deps.config ?? {};
  if (shouldSkipRecordQuestion(question, config.skip_record_mode ?? 'off')) {
    (deps.log ?? (() => undefined))('   命中 skip_record_mode，跳过录音题');
    return 'skipped_record';
  }
  if (isVocabularyItem(question)) {
    return (await solveVocabularyReadAloud(question, deps)) ? 'done' : 'failed';
  }
  if (isOralAloudQuestion(question)) {
    return (await solveOralAloud(question, deps)) ? 'done' : 'failed';
  }
  if (isRolePlayQuestion(question)) {
    return (await solveRolePlay(question, deps)) ? 'done' : 'failed';
  }
  return solveRecordItems(question, deps);
}

/** 兼容导出：供测试直接检查当前窗口的虚拟麦状态。 */
export function virtualMicState(win?: Window | null): {
  armed: boolean;
  calls: number;
  dur: number;
  queued: number;
} | null {
  const mic = virtualMicOf(win);
  if (!mic) return null;
  const state = mic.getState();
  return { armed: state.armed, calls: state.calls, dur: state.dur, queued: state.queued };
}

export { resolveDocument as resolveSpeakingDocument };
