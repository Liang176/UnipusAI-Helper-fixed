/**
 * 核心数据模型：与 Python 侧 `UnipusAI_Helper.py` / `unipus_helper/*` 的字段语义保持一致。
 *
 * 命名说明：这里刻意沿用 Python 侧的 snake_case 字段名（`q_type`、`banked_options`、
 * `l1_title` …），因为大量纯逻辑函数是按这些字段逐行移植的，保持一致可以避免
 * 移植时的字段映射错误；油猴 UI 层可以在自己的视图模型里再做 camelCase 转换。
 */

/** 22 种 Python 题型 + `CHECKLIST`（Python 里是独立策略而不是 QuestionType）。 */
export enum QuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  LISTENING_CHOICE = 'LISTENING_CHOICE',
  VIDEO_CHOICE = 'VIDEO_CHOICE',
  VOCABULARY_TEST = 'VOCABULARY_TEST',
  FILL_IN = 'FILL_IN',
  BANKED_CLOZE = 'BANKED_CLOZE',
  LISTENING_FILL_IN = 'LISTENING_FILL_IN',
  DROPDOWN_SELECT = 'DROPDOWN_SELECT',
  MATCHING = 'MATCHING',
  PARAGRAPH_MATCH = 'PARAGRAPH_MATCH',
  SORTING = 'SORTING',
  LINK_MATCH = 'LINK_MATCH',
  TEXT = 'TEXT',
  MY_VOICE_TEXT = 'MY_VOICE_TEXT',
  DISCUSSION_BOARD = 'DISCUSSION_BOARD',
  SELF_CHECK = 'SELF_CHECK',
  CHECKLIST = 'CHECKLIST',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO',
  RECORD = 'RECORD',
  ORAL_ALOUD = 'ORAL_ALOUD',
  VOCABULARY_FLASHCARD = 'VOCABULARY_FLASHCARD',
}

/** 题型名（兼容 `q_type` 为枚举值、字符串或 { name } 对象三种形态）。 */
export function questionTypeName(question: unknown): string {
  if (!question || typeof question !== 'object') return '';
  const raw = (question as { q_type?: unknown }).q_type;
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object' && raw !== null) {
    const name = (raw as { name?: unknown }).name;
    if (typeof name === 'string') return name;
  }
  return String(raw);
}

export function isQuestionType(question: unknown, ...types: QuestionType[]): boolean {
  const name = questionTypeName(question);
  return types.some((type) => type === name);
}

export interface OptionItem {
  letter: string;
  text: string;
  element?: Element | null;
  is_selected?: boolean;
}

export interface BlankItem {
  index?: number;
  /** 题干已给出的前缀（如 `im`），答案需要剥掉。 */
  hint?: string;
  /** 空位附近上下文（可能含 HTML，展示前会清标签）。 */
  context?: string;
  left_context?: string;
  right_context?: string;
  /** 下拉题每个空各自的候选。 */
  options?: string[];
  /** 匹配题的陈述文本。 */
  statement?: string;
  /** 听力填表题的整句。 */
  sentence?: string;
  /** 听力填表题的行标题。 */
  label?: string;
  /** Vocabulary 页里以给定前缀开头的候选词。 */
  candidates?: string[];
  [key: string]: unknown;
}

export interface LinkItem {
  id?: string;
  /** React Flow `data-handlepos`：right = 提示，left = 选项。 */
  side: 'left' | 'right' | string;
  text: string;
  [key: string]: unknown;
}

export interface RecordItem {
  url?: string;
  text?: string;
  src?: string;
  name?: string;
  prompt?: string;
  lines?: string[];
  vocab?: boolean;
  role_play?: boolean;
  /** 角色扮演里这条台词属于哪个角色（A / B）；只有本人角色的行才念。 */
  role?: string;
  /** 该条已批改（页面上已有准确度/流利度/完整度分数），求解器应跳过不重复录制。 */
  scored?: boolean;
  /** 该条已得分（用于跳过判断与日志）。 */
  score?: number;
  group_type?: string;
  duration?: number;
  [key: string]: unknown;
}

export interface Question {
  number: number;
  text: string;
  q_type: QuestionType | string;
  element?: Element | null;
  options?: OptionItem[];
  inputs?: unknown[];
  banked_options?: string[];
  banked_blanks?: BlankItem[];
  directions?: string;
  group?: Element | null;
  needs_upload?: boolean;
  blank_count?: number;
  record_items?: RecordItem[];
  link_items?: LinkItem[];
  is_evaluation?: boolean;
  /** Python property：任一录音条目既无 url 也无 text 时需要 AI 写稿。 */
  needs_speech_script?: boolean;
  /** 已生成的口语稿：同一题重录/补录时复用，避免重复请求 AI。 */
  speech_script?: string;
  /** Python 侧是 property；TS 侧允许显式覆盖（不填时按 blank_count/inputs 推导）。 */
  answer_count?: number;
}

/** `Question.answer_count` 的 Python 语义：`blank_count or len(inputs)`。 */
export function questionAnswerCount(question: Question | null | undefined): number {
  if (!question) return 0;
  if (typeof question.answer_count === 'number' && Number.isFinite(question.answer_count)) {
    return Math.trunc(question.answer_count);
  }
  const blankCount = typeof question.blank_count === 'number' ? question.blank_count : 0;
  if (blankCount) return Math.trunc(blankCount);
  return Array.isArray(question.inputs) ? question.inputs.length : 0;
}

/** 词库为空时为 false；短语（含空格或长度 > 15）占比 > 0.3。 */
export function isPhraseMode(question: Question | null | undefined): boolean {
  const options = question?.banked_options ?? [];
  if (!options.length) return false;
  const phrases = options.filter((opt) => {
    const text = String(opt ?? '').trim();
    return text.includes(' ') || text.length > 15;
  }).length;
  return phrases / options.length > 0.3;
}

export type TaskStatus = 'doing' | 'todo' | 'done' | 'unknown';
export type TaskOutcome =
  | 'done'
  | 'skipped'
  | 'skipped_record'
  | 'skipped_no_ai'
  | 'skipped_no_answer'
  | 'rejected'
  | 'error'
  | 'pending';

export interface CatalogTask {
  /** 面板内稳定 id（`task-<index>`）。 */
  id?: string;
  l1_idx: number;
  l2_idx: number;
  l1_title: string;
  l2_title: string;
  display: string;
  is_l2: boolean;
  is_compulsory: boolean;
  unit_label?: string;
  unit_is_preview?: boolean;
  section: string;
  status: TaskStatus;
  status_text?: string;
  _element?: Element | null;
  _unit_idx?: number;
  _unit_id?: string;
  _section_title?: string;
  _name_occurrence?: number;
  _directory_url?: string;
  is_scored?: boolean | null;
  score?: number | null;
  progress?: number | null;
  score_abnormal?: boolean;
  unit_name?: string;
  skip_reason?: string;
  session_score?: number | null;
}

export interface UnitInfo {
  unit_id: string;
  index?: number;
  label?: string;
  display?: string;
  is_preview?: boolean;
  element?: Element | null;
  tree?: GradingNode[];
}

export interface GradingNode {
  nodeId?: string;
  role?: string;
  name?: string;
  caption?: string;
  scoreTaskFlag?: boolean;
  score?: number;
  finishProgress?: number;
  taskQuesTotalScore?: number;
  children?: GradingNode[];
  [key: string]: unknown;
}

export interface UnitGradingResult {
  unit_id: string;
  tree: GradingNode[];
}

export interface GradingRecord {
  scored: boolean | null;
  score: number | null;
  progress: number | null;
}

export type SkipRecordMode = 'off' | 'follow_aloud' | 'all';
export type TtsEngine = 'openai' | 'baidu' | 'custom' | 'youdao' | 'off';

export interface UserConfig {
  api_key: string;
  base_url: string;
  model: string;
  max_tokens: number;
  temperature: number;
  record_score_threshold: number;
  score_threshold: number;
  target_accuracy: number | string;
  skip_record_mode: SkipRecordMode;
  token_full: string;
  debug_mode: boolean;
  screenshot: boolean;
  answer_api_enabled: boolean;
  answer_api_cache: boolean;
  answer_api_host: string;
  answer_api_secret: string;
  answer_api_open_id: string;
  answer_api_timeout: number;

  // 浏览器原生增强字段（Python 侧无对应项）
  stt_enabled: boolean;
  stt_base_url: string;
  stt_api_key: string;
  stt_model: string;
  tts_engine: TtsEngine;
  tts_base_url: string;
  tts_api_key: string;
  tts_model: string;
  tts_voice: string;
  tts_custom_url: string;
  /**
   * TTS 引擎为 `off` 时，朗读类题目是否自动改用「百度发音（失败退回有道）」（免密钥）。
   * 默认开启：否则逐条朗读题永远拿不到音频。
   */
  tts_auto_youdao: boolean;
  auto_submit: boolean;
  video_playback_rate: number;
  exclude_ungraded: boolean;
  /** 扫描时是否剔除「已完成」任务（低分待重做的仍保留）。 */
  exclude_completed: boolean;
  /** 词汇跟读题是否逐词录音；关闭时直接翻到最后一词（不录音）。 */
  vocab_record_enabled: boolean;

  // 录音评分门禁（提交前逐条自检）
  /** 提交前是否自动检测每条录音的评分，未达标不提交。 */
  record_score_gate: boolean;
  /** 录音题通过线（0–100），低于该分数的条目必须重录。 */
  record_pass_score: number;
  /** 自动重录轮数（每轮只重录未达标条目）。 */
  record_gate_rounds: number;
  /** 自动重录仍不达标时，等待人工重录的最长毫秒数。 */
  record_gate_wait_ms: number;
  /** 角色扮演默认扮演哪个角色（A / B）：只念该角色的台词。 */
  role_play_prefer_role: 'A' | 'B';

  // 自动化任务流程规则
  /** 未检测到题目时保持当前界面等待的毫秒数（默认 60000 = 1 分钟）。 */
  no_question_wait_ms: number;
  /** 开放题无确定答案时，是否从可用答案池随机选取一个提交。 */
  random_answer_on_open: boolean;
  /** 提交后是否进入 Review & check 逐项复核。 */
  review_check_enabled: boolean;
  /** Review & check 发现异常后允许的最大修正轮数。 */
  review_check_max_rounds: number;
  /** 每道小题的停留秒数：所有作答页按小题数真实停留，用于累计学习时长。 */
  question_dwell_seconds: number;
  /** 听力题是否把本页 `<audio>` 真正播放一遍。 */
  play_page_audio: boolean;
  /** 是否处理平台「请休息一会儿再学习」的提醒弹窗。 */
  rest_reminder_enabled: boolean;
  /** 点掉「我已知晓」后停手的分钟数（默认 5）。 */
  rest_pause_minutes: number;

  // 学习时长守护（平台按累计在线时长考核：视听说 2 小时、读写 8 小时）
  /** 是否统计并按目标补足学习时长。 */
  study_time_enabled: boolean;
  /** 《视听说》每日目标分钟数（默认 120）。 */
  study_time_minutes_listen_speak: number;
  /** 《读写教程》每日目标分钟数（默认 480）。 */
  study_time_minutes_read_write: number;
  /** 其他课程每日目标分钟数（默认 0 = 不设目标）。 */
  study_time_minutes_default: number;
  /** `spread`：摊到每个任务前停留；`tail`：任务做完后挂机补时。 */
  study_time_strategy: 'spread' | 'tail';
  /** 单个任务前最多停留的分钟数（防止任务很少时一次等几小时）。 */
  study_time_max_pad_min: number;
  /** 任务全部完成后仍不达标时，是否继续挂机补时。 */
  study_time_keepalive: boolean;
}

export type LogLevel = 'debug' | 'info' | 'success' | 'warning' | 'error';

export interface LogEntry {
  id: number;
  /** `HH:MM:SS`。 */
  time: string;
  /** `YYYY-MM-DD`（可选，用于导出日志展示完整时间戳）。 */
  date?: string;
  message: string;
  level: LogLevel;
}

export type WorkbenchOperation = 'scan' | 'scan_unit' | 'run' | 'quick' | 'restart' | null;

export interface RunSessionState {
  ready: boolean;
  status: string;
  operation: WorkbenchOperation;
  error: string;
  completed: number;
  total: number;
  stop_requested: boolean;
  started_at: number | null;
  finished_at: number | null;
  /** 当前批次内每个任务的最终去向。 */
  outcomes: Record<string, TaskOutcome>;
}

export interface PanelLayoutState {
  collapsed: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 当前激活的页签（logs / tasks / settings / api …）。 */
  tab: string;
  visible: boolean;
}

export interface AnswerItem {
  id?: number | string;
  quesId?: string;
  content?: string;
  /** 双层编码：字符串里的 JSON，小题答案在 `children[].answers`。 */
  answer?: string | Record<string, unknown> | null;
  analysis?: string;
  [key: string]: unknown;
}

export const ANSWER_API_ITEM_KINDS = new Set([
  'choice',
  'true_false',
  'fill',
  'dropdown',
  'sorting',
  'link_match',
  'text',
]);
