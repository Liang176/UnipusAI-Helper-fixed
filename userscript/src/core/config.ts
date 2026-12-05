/**
 * 配置契约：字段与 Python `Config` 对齐 + 浏览器原生增强字段。
 * 存取走 `gm.ts` 抽象层，Vitest 下自动使用内存存储。
 */

import type { TtsEngine, UserConfig } from '../types/models';
import { parseTargetAccuracy } from './accuracyControl';
import { gmGetValue, gmSetValue } from './gm';
import { truthy } from './py';
import { normalizeSkipRecordMode } from './recordSkip';

export const CONFIG_STORAGE_KEY = 'unipus.config.v1';

export const DEFAULT_CONFIG: UserConfig = {
  api_key: '',
  base_url: '',
  model: '',
  max_tokens: 32768,
  temperature: 0.3,
  record_score_threshold: 70,
  score_threshold: 80,
  target_accuracy: '100',
  skip_record_mode: 'off',
  token_full: '',
  debug_mode: false,
  screenshot: false,
  answer_api_enabled: true,
  answer_api_cache: true,
  answer_api_host: '',
  answer_api_secret: '',
  answer_api_open_id: '',
  answer_api_timeout: 30,

  stt_enabled: false,
  stt_base_url: '',
  stt_api_key: '',
  stt_model: 'whisper-1',
  tts_engine: 'off',
  tts_base_url: '',
  tts_api_key: '',
  tts_model: 'tts-1',
  tts_voice: 'alloy',
  tts_custom_url: '',
  tts_auto_youdao: true,
  auto_submit: true,
  video_playback_rate: 2,
  exclude_ungraded: false,
  exclude_completed: true,
  vocab_record_enabled: true,
  record_score_gate: true,
  record_pass_score: 80,
  record_gate_rounds: 3,
  record_gate_wait_ms: 90000,
  role_play_prefer_role: 'A',

  no_question_wait_ms: 60000,
  random_answer_on_open: true,
  review_check_enabled: true,
  review_check_max_rounds: 3,
  /** 每道小题的停留秒数：所有作答页按小题数真实停留，靠停留累计学习时长。 */
  question_dwell_seconds: 30,
  /** 听力题是否把本页 `<audio>` 真正播放一遍（平台按音频时长记听力时长）。 */
  play_page_audio: true,
  /** 平台弹「请休息一会儿」提醒时，点掉「我已知晓」后停手多久。 */
  rest_reminder_enabled: true,
  rest_pause_minutes: 5,

  study_time_enabled: true,
  study_time_minutes_listen_speak: 120,
  study_time_minutes_read_write: 480,
  study_time_minutes_default: 0,
  study_time_strategy: 'spread',
  study_time_max_pad_min: 15,
  study_time_keepalive: true,
};

const STUDY_TIME_STRATEGIES = ['spread', 'tail'] as const;

const TTS_ENGINES: readonly TtsEngine[] = ['baidu', 'openai', 'custom', 'youdao', 'off'];

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback: string): string {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

function asNumber(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function asScore(value: unknown, fallback: number, key: string): number {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new Error(`${key} 必须是 0–100 之间的分数`);
  }
  return num;
}

/**
 * 归一化并校验配置。非法值会抛中文错误（与 Python `ValueError` 文案一致），
 * 调用方（`loadConfig`）可选择降级到默认值。
 */
export function validateConfig(raw: unknown): UserConfig {
  const data = asRecord(raw);

  const targetAccuracy = parseTargetAccuracy(data.target_accuracy ?? DEFAULT_CONFIG.target_accuracy)[2];
  const skipMode = normalizeSkipRecordMode(data.skip_record_mode ?? DEFAULT_CONFIG.skip_record_mode);

  const ttsEngineRaw = asString(data.tts_engine, DEFAULT_CONFIG.tts_engine).toLowerCase();
  const ttsEngine = (TTS_ENGINES as readonly string[]).includes(ttsEngineRaw)
    ? (ttsEngineRaw as TtsEngine)
    : DEFAULT_CONFIG.tts_engine;

  const timeoutRaw = asNumber(data.answer_api_timeout, DEFAULT_CONFIG.answer_api_timeout);
  const answerApiTimeout = Math.min(120, Math.max(5, timeoutRaw || DEFAULT_CONFIG.answer_api_timeout));

  const maxTokensRaw = asNumber(data.max_tokens, DEFAULT_CONFIG.max_tokens);
  const maxTokens = maxTokensRaw > 0 ? Math.trunc(maxTokensRaw) : DEFAULT_CONFIG.max_tokens;

  const playbackRaw = asNumber(data.video_playback_rate, DEFAULT_CONFIG.video_playback_rate);
  const playbackRate = Math.min(4, Math.max(0.25, playbackRaw > 0 ? playbackRaw : DEFAULT_CONFIG.video_playback_rate));

  return {
    api_key: asString(data.api_key, DEFAULT_CONFIG.api_key),
    base_url: asString(data.base_url, DEFAULT_CONFIG.base_url),
    model: asString(data.model, DEFAULT_CONFIG.model),
    max_tokens: maxTokens,
    temperature: Math.min(2, Math.max(0, asNumber(data.temperature, DEFAULT_CONFIG.temperature))),
    record_score_threshold: asScore(
      data.record_score_threshold,
      DEFAULT_CONFIG.record_score_threshold,
      'record_score_threshold',
    ),
    score_threshold: asScore(data.score_threshold, DEFAULT_CONFIG.score_threshold, 'score_threshold'),
    target_accuracy: targetAccuracy,
    skip_record_mode: skipMode,
    token_full: asString(data.token_full, DEFAULT_CONFIG.token_full),
    debug_mode: truthy(data.debug_mode ?? DEFAULT_CONFIG.debug_mode, DEFAULT_CONFIG.debug_mode),
    screenshot: truthy(data.screenshot ?? DEFAULT_CONFIG.screenshot, DEFAULT_CONFIG.screenshot),
    answer_api_enabled: truthy(
      data.answer_api_enabled ?? DEFAULT_CONFIG.answer_api_enabled,
      DEFAULT_CONFIG.answer_api_enabled,
    ),
    answer_api_cache: truthy(
      data.answer_api_cache ?? DEFAULT_CONFIG.answer_api_cache,
      DEFAULT_CONFIG.answer_api_cache,
    ),
    answer_api_host: asString(data.answer_api_host, DEFAULT_CONFIG.answer_api_host),
    answer_api_secret: asString(data.answer_api_secret, DEFAULT_CONFIG.answer_api_secret),
    answer_api_open_id: asString(data.answer_api_open_id, DEFAULT_CONFIG.answer_api_open_id),
    answer_api_timeout: answerApiTimeout,

    stt_enabled: truthy(data.stt_enabled ?? DEFAULT_CONFIG.stt_enabled, DEFAULT_CONFIG.stt_enabled),
    stt_base_url: asString(data.stt_base_url, DEFAULT_CONFIG.stt_base_url),
    stt_api_key: asString(data.stt_api_key, DEFAULT_CONFIG.stt_api_key),
    stt_model: asString(data.stt_model, DEFAULT_CONFIG.stt_model),
    tts_engine: ttsEngine,
    tts_base_url: asString(data.tts_base_url, DEFAULT_CONFIG.tts_base_url),
    tts_api_key: asString(data.tts_api_key, DEFAULT_CONFIG.tts_api_key),
    tts_model: asString(data.tts_model, DEFAULT_CONFIG.tts_model),
    tts_voice: asString(data.tts_voice, DEFAULT_CONFIG.tts_voice),
    tts_custom_url: asString(data.tts_custom_url, DEFAULT_CONFIG.tts_custom_url),
    record_score_gate: truthy(
      data.record_score_gate ?? DEFAULT_CONFIG.record_score_gate,
      DEFAULT_CONFIG.record_score_gate,
    ),
    record_pass_score: Math.min(
      100,
      Math.max(0, Math.round(asNumber(data.record_pass_score, DEFAULT_CONFIG.record_pass_score))),
    ),
    record_gate_rounds: Math.min(
      10,
      Math.max(0, Math.round(asNumber(data.record_gate_rounds, DEFAULT_CONFIG.record_gate_rounds))),
    ),
    record_gate_wait_ms: Math.min(
      600000,
      Math.max(5000, Math.round(asNumber(data.record_gate_wait_ms, DEFAULT_CONFIG.record_gate_wait_ms))),
    ),
    role_play_prefer_role: /^b$/i.test(
      asString(data.role_play_prefer_role, DEFAULT_CONFIG.role_play_prefer_role),
    )
      ? 'B'
      : 'A',
    tts_auto_youdao: truthy(
      data.tts_auto_youdao ?? DEFAULT_CONFIG.tts_auto_youdao,
      DEFAULT_CONFIG.tts_auto_youdao,
    ),
    auto_submit: truthy(data.auto_submit ?? DEFAULT_CONFIG.auto_submit, DEFAULT_CONFIG.auto_submit),
    video_playback_rate: playbackRate,
    exclude_ungraded: truthy(
      data.exclude_ungraded ?? DEFAULT_CONFIG.exclude_ungraded,
      DEFAULT_CONFIG.exclude_ungraded,
    ),
    exclude_completed: truthy(
      data.exclude_completed ?? DEFAULT_CONFIG.exclude_completed,
      DEFAULT_CONFIG.exclude_completed,
    ),
    vocab_record_enabled: truthy(
      data.vocab_record_enabled ?? DEFAULT_CONFIG.vocab_record_enabled,
      DEFAULT_CONFIG.vocab_record_enabled,
    ),

    no_question_wait_ms: Math.max(
      0,
      Math.trunc(asNumber(data.no_question_wait_ms, DEFAULT_CONFIG.no_question_wait_ms)),
    ),
    random_answer_on_open: truthy(
      data.random_answer_on_open ?? DEFAULT_CONFIG.random_answer_on_open,
      DEFAULT_CONFIG.random_answer_on_open,
    ),
    review_check_enabled: truthy(
      data.review_check_enabled ?? DEFAULT_CONFIG.review_check_enabled,
      DEFAULT_CONFIG.review_check_enabled,
    ),
    review_check_max_rounds: Math.min(
      10,
      Math.max(0, Math.trunc(asNumber(data.review_check_max_rounds, DEFAULT_CONFIG.review_check_max_rounds))),
    ),
    question_dwell_seconds: Math.min(
      600,
      Math.max(
        0,
        Math.trunc(
          asNumber(
            data.question_dwell_seconds ?? data.media_wait_per_question_seconds,
            DEFAULT_CONFIG.question_dwell_seconds,
          ),
        ),
      ),
    ),
    play_page_audio: truthy(
      data.play_page_audio ?? DEFAULT_CONFIG.play_page_audio,
      DEFAULT_CONFIG.play_page_audio,
    ),
    rest_reminder_enabled: truthy(
      data.rest_reminder_enabled ?? DEFAULT_CONFIG.rest_reminder_enabled,
      DEFAULT_CONFIG.rest_reminder_enabled,
    ),
    rest_pause_minutes: Math.min(
      60,
      Math.max(
        0,
        Math.trunc(asNumber(data.rest_pause_minutes, DEFAULT_CONFIG.rest_pause_minutes)),
      ),
    ),

    study_time_enabled: truthy(
      data.study_time_enabled ?? DEFAULT_CONFIG.study_time_enabled,
      DEFAULT_CONFIG.study_time_enabled,
    ),
    study_time_minutes_listen_speak: Math.min(
      24 * 60,
      Math.max(0, Math.trunc(asNumber(data.study_time_minutes_listen_speak, DEFAULT_CONFIG.study_time_minutes_listen_speak))),
    ),
    study_time_minutes_read_write: Math.min(
      24 * 60,
      Math.max(0, Math.trunc(asNumber(data.study_time_minutes_read_write, DEFAULT_CONFIG.study_time_minutes_read_write))),
    ),
    study_time_minutes_default: Math.min(
      24 * 60,
      Math.max(0, Math.trunc(asNumber(data.study_time_minutes_default, DEFAULT_CONFIG.study_time_minutes_default))),
    ),
    study_time_strategy: STUDY_TIME_STRATEGIES.includes(
      String(data.study_time_strategy) as (typeof STUDY_TIME_STRATEGIES)[number],
    )
      ? (String(data.study_time_strategy) as 'spread' | 'tail')
      : DEFAULT_CONFIG.study_time_strategy,
    study_time_max_pad_min: Math.min(
      240,
      Math.max(0, Math.trunc(asNumber(data.study_time_max_pad_min, DEFAULT_CONFIG.study_time_max_pad_min))),
    ),
    study_time_keepalive: truthy(
      data.study_time_keepalive ?? DEFAULT_CONFIG.study_time_keepalive,
      DEFAULT_CONFIG.study_time_keepalive,
    ),
  };
}

export function cloneConfig(config: UserConfig = DEFAULT_CONFIG): UserConfig {
  return { ...config };
}

/** 读取配置；存储内容损坏/非法时静默回落到默认值（不阻断启动）。 */
export function loadConfig(): UserConfig {
  const raw = gmGetValue<unknown>(CONFIG_STORAGE_KEY, null);
  if (raw === null || raw === undefined) return cloneConfig();
  if (typeof raw === 'string') {
    try {
      return validateConfig(JSON.parse(raw));
    } catch {
      return cloneConfig();
    }
  }
  try {
    return validateConfig(raw);
  } catch {
    return cloneConfig();
  }
}

export function saveConfig(config: UserConfig): UserConfig {
  const normalized = validateConfig(config);
  gmSetValue(CONFIG_STORAGE_KEY, normalized);
  return normalized;
}

/** 与 Python `Config.ai_configured` 一致：三者 trim 后均非空。 */
export function isAiConfigured(config: Partial<UserConfig> | null | undefined): boolean {
  if (!config) return false;
  return Boolean(
    String(config.base_url ?? '').trim() &&
      String(config.api_key ?? '').trim() &&
      String(config.model ?? '').trim(),
  );
}

export function exportConfigJson(config: UserConfig): string {
  return JSON.stringify(validateConfig(config), null, 2);
}

export function importConfigJson(json: string): UserConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(json ?? ''));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`配置 JSON 解析失败：${message}`);
  }
  return validateConfig(parsed);
}
