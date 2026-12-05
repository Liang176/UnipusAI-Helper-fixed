/**
 * 学习时长守护：把「平台要求的学习时长」当成一等目标。
 *
 * 背景：U 校园的《视听说》要求累计 2 小时以上，《读写教程》要求 8 小时以上。
 * 脚本把题目做得太快，平台只记录到几分钟，时长考核照样不过。所以这里做三件事：
 *
 * 1. **记账**：以真实墙钟时间为准，按「课程类型 + 本地日期」累计。页面不可见时不计，
 *    页面刷新造成的空洞也有上限，避免把关闭标签页的时间算成学习。
 * 2. **摊时**（`spread`）：每个任务开始前按「剩余目标 ÷ 剩余任务数」停留，任务做完了
 *    时长也差不多到了，不会最后一次性干等 8 小时。
 * 3. **补时**（`tail` / 兜底）：任务全部完成后若仍不达标，停在当前页面挂机计时，
 *    定时做一次无害的轻微活动，并在右下角显示倒计时，可随时手动结束。
 *
 * 计时口径全是「真实经过的时间」，不伪造上报；平台怎么统计就怎么算。
 */

import { gmGetValue, gmSetValue } from './gm';
import type { UserConfig } from '../types/models';

export const STUDY_TIME_STORAGE_KEY = 'unipus.studytime.v1';

export type StudyTier = 'listen_speak' | 'read_write' | 'default';

export const STUDY_TIER_LABELS: Record<StudyTier, string> = {
  listen_speak: '视听说',
  read_write: '读写教程',
  default: '其他课程',
};

/** 课程标题 / 面包屑 → 课程类型。`读写` 必须先判，避免「读写译」被误判。 */
export function detectStudyTier(text: string): StudyTier {
  const value = String(text ?? '');
  if (!value) return 'default';
  if (/读写|读与写|阅读写作|reading\s*(and|&|\/)?\s*writing/i.test(value)) return 'read_write';
  if (/视听说|视与听|听说教程|listening\s*(and|&|\/)?\s*speaking/i.test(value)) {
    return 'listen_speak';
  }
  return 'default';
}

/** `1234567` → `3 小时 25 分`；不足 1 分钟显示秒。 */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} 秒`;
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} 分`;
  return minutes ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`;
}

/** 本地日期（`YYYY-MM-DD`）。跨天自动换新账本，不写死时区。 */
export function localDateKey(now: number): string {
  const date = new Date(now);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

interface StudyEntry {
  /** 本地日期，跨天即清零。 */
  date: string;
  /** 当日已累计毫秒。 */
  usedMs: number;
  /** 上次记账的墙钟时间；用于计算增量。 */
  lastTick: number;
}

interface StudyStoreShape {
  version: number;
  entries: Partial<Record<StudyTier, StudyEntry>>;
}

export interface StudyTimeKeeperOptions {
  config: Partial<UserConfig>;
  win?: Window | null;
  doc?: Document | null;
  now?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
  storageKey?: string;
  /** 单次记账上限，默认 60 秒：切走标签页 / 休眠 / 刷新造成的空洞不计。 */
  maxTickGapMs?: number;
  /** 课程标题来源，默认 `document.title`（U 校园的标题带「视听说教程」「读写教程」）。 */
  title?: () => string;
}

const DEFAULT_MAX_TICK_GAP_MS = 60_000;
/** 记账切片：每片 5 秒刷新一次面板，用户能看到倒计时在走。 */
const TICK_SLICE_MS = 5_000;
const PANEL_ID = 'uph-study-time-panel';

function asNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clampMinutes(value: unknown, fallback: number): number {
  const num = asNumber(value, fallback);
  return Math.min(24 * 60, Math.max(0, Math.round(num)));
}

function resolveDoc(doc: Document | null | undefined, win: Window | null | undefined): Document | null {
  if (doc) return doc;
  return win?.document ?? null;
}

/**
 * 学习时长守护器。
 *
 * 生命周期：`startTicking()` 起一个轻量心跳（默认 10 秒）→ 任务前 `pad()` → 任务后
 * `keepAlive()` → `dispose()`。所有网络/存储操作都是同步的 GM 读写，不引入额外请求。
 */
export class StudyTimeKeeper {
  readonly storageKey: string;
  private _config: Partial<UserConfig>;
  private readonly _doc: Document | null;
  private readonly _win: (Window & typeof globalThis) | null;
  private readonly _nowFn: () => number;
  private readonly _sleepFn: (ms: number) => Promise<void>;
  private readonly _logFn: (message: string) => void;
  private readonly _maxTickGapMs: number;
  private readonly _titleFn: () => string;
  private _timer: ReturnType<typeof setInterval> | null = null;
  private _panel: HTMLElement | null = null;
  private _onStop: (() => void) | null = null;

  constructor(options: StudyTimeKeeperOptions) {
    this.storageKey = options.storageKey ?? STUDY_TIME_STORAGE_KEY;
    this._config = options.config ?? {};
    this._win = (options.win ?? null) as (Window & typeof globalThis) | null;
    this._doc = resolveDoc(options.doc, options.win);
    this._nowFn = options.now ?? (() => Date.now());
    this._sleepFn =
      options.sleepFn ??
      ((ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve()));
    this._logFn = options.log ?? (() => undefined);
    this._maxTickGapMs = Math.max(
      5_000,
      Math.trunc(options.maxTickGapMs ?? DEFAULT_MAX_TICK_GAP_MS),
    );
    this._titleFn = options.title ?? (() => String(this._doc?.title ?? ''));
  }

  /** 配置热更新（工作台保存后立即生效，无需刷新页面）。 */
  setConfig(config: Partial<UserConfig>): void {
    this._config = config ?? {};
  }

  // ----------------------------------------------------------------------- //
  // 目标
  // ----------------------------------------------------------------------- //

  get enabled(): boolean {
    return this._config.study_time_enabled !== false;
  }

  get strategy(): 'spread' | 'tail' {
    return this._config.study_time_strategy === 'tail' ? 'tail' : 'spread';
  }

  get tier(): StudyTier {
    return detectStudyTier(this._titleFn());
  }

  get tierLabel(): string {
    return STUDY_TIER_LABELS[this.tier];
  }

  get targetMinutes(): number {
    const config = this._config;
    if (this.tier === 'listen_speak') {
      return clampMinutes(config.study_time_minutes_listen_speak ?? 120, 120);
    }
    if (this.tier === 'read_write') {
      return clampMinutes(config.study_time_minutes_read_write ?? 480, 480);
    }
    return clampMinutes(config.study_time_minutes_default ?? 0, 0);
  }

  get targetMs(): number {
    return this.targetMinutes * 60_000;
  }

  /** 当日已累计毫秒（会先补一次记账，避免读到上一次心跳之前的旧值）。 */
  get usedMs(): number {
    return this._entry().usedMs;
  }

  get remainingMs(): number {
    if (!this.enabled) return 0;
    this.tick();
    return Math.max(0, this.targetMs - this.usedMs);
  }

  get reached(): boolean {
    return !this.enabled || this.targetMinutes <= 0 || this.remainingMs <= 0;
  }

  /** `视听说 今日 1 小时 3 分 / 2 小时`。 */
  describe(): string {
    const used = formatDuration(this.usedMs);
    if (this.targetMinutes <= 0) return `${this.tierLabel} 今日 ${used}（未设目标）`;
    return `${this.tierLabel} 今日 ${used} / ${formatDuration(this.targetMs)}`;
  }

  // ----------------------------------------------------------------------- //
  // 记账
  // ----------------------------------------------------------------------- //

  /**
   * 记一次账：把「距上次记账的真实经过时间」加到当日累计。
   * 页面不可见时只推进 `lastTick`，不加时间（后台挂着不算学习）。
   */
  tick(): number {
    const now = this._nowFn();
    const entry = this._entry();
    // 首次见到这条账目（lastTick=0）时只记起点，不补记任何时间：
    // 否则第一次心跳会把「上次记账上限」当成真实学习时长白送进去。
    const last = Number.isFinite(entry.lastTick) && entry.lastTick > 0 ? entry.lastTick : now;
    entry.lastTick = now;
    if (!this.enabled) {
      this._writeEntry(entry);
      return 0;
    }
    let delta = now - last;
    if (delta <= 0) {
      this._writeEntry(entry);
      return 0;
    }
    if (delta > this._maxTickGapMs) delta = this._maxTickGapMs;
    if (this._doc?.visibilityState === 'hidden') delta = 0;
    if (delta > 0) {
      entry.usedMs += delta;
      this._writeEntry(entry);
    }
    return delta;
  }

  /** 起一个心跳，把「页面开着」的时间持续记账（默认 10 秒一次）。 */
  startTicking(intervalMs = 10_000): void {
    if (this._timer !== null) return;
    const timerFn = this._win?.setInterval ?? setInterval;
    this._timer = timerFn(() => {
      this.tick();
      this.updatePanel();
    }, Math.max(1_000, intervalMs)) as ReturnType<typeof setInterval>;
  }

  stopTicking(): void {
    if (this._timer === null) return;
    const clearFn = this._win?.clearInterval ?? clearInterval;
    clearFn(this._timer);
    this._timer = null;
  }

  dispose(): void {
    this.stopTicking();
    this.destroyPanel();
  }

  // ----------------------------------------------------------------------- //
  // 摊时 / 补时
  // ----------------------------------------------------------------------- //

  /**
   * 这个任务开始前该停多久。
   * `spread`：剩余目标 ÷ 剩余任务数（含当前任务），上限 `study_time_max_pad_min`。
   * `tail`：不摊，全部留到任务做完后挂机。
   */
  planPadMs(remainingTasks: number): number {
    if (!this.enabled || this.strategy !== 'spread') return 0;
    const remaining = this.remainingMs;
    if (remaining <= 0) return 0;
    const tasks = Math.max(1, Math.trunc(remainingTasks) || 1);
    const share = Math.ceil(remaining / tasks);
    const cap = Math.max(0, asNumber(this._config.study_time_max_pad_min, 15)) * 60_000;
    return Math.max(0, Math.min(share, cap, remaining));
  }

  /**
   * 停留指定时长并按片记账；`signal` 中断时立即返回已停留的毫秒数。
   * 每片都会刷新右下角面板，用户知道「在补学习时长」而不是卡住了。
   */
  async pad(
    ms: number,
    options: { signal?: AbortSignal; phase?: string } = {},
  ): Promise<number> {
    const total = Math.max(0, Math.trunc(ms));
    if (total <= 0) return 0;
    if (total >= 60_000) {
      this._logFn(
        `学习时长守护：本任务前停留 ${formatDuration(total)}（${this.describe()}）`,
      );
    }
    const started = this._nowFn();
    this.mountPanel();
    // 按「已睡过的切片」累计，而不是只看墙钟：注入的 sleepFn 不推进时钟时也不会空转。
    let slept = 0;
    while (slept < total) {
      if (options.signal?.aborted) break;
      const slice = Math.min(TICK_SLICE_MS, Math.max(0, total - slept));
      if (slice <= 0) break;
      await this._sleepFn(slice);
      slept += slice;
      this.tick();
      this.updatePanel(options.phase ?? '补学习时长');
    }
    this.updatePanel();
    return Math.max(slept, this._nowFn() - started);
  }

  /**
   * 任务全部做完但仍不达标时挂机补时，直到达标 / 手动停止 / 被中断。
   * 返回是否真的补足了。
   */
  async keepAlive(signal?: AbortSignal): Promise<boolean> {
    if (!this.enabled) return true;
    if (this.remainingMs <= 0) {
      this.destroyPanel();
      return true;
    }
    this.mountPanel();
    this._logFn(
      `学习时长未达标：${this.describe()}，开始挂机补时（可在右下角随时结束）`,
    );
    let lastLog = this._nowFn();
    let lastNudge = 0;
    // 兜底：注入的 sleepFn 不推进时钟时，避免死循环空转（正常情况靠 remaining 收敛）。
    let guard = 0;
    while (!signal?.aborted) {
      guard += 1;
      if (guard > 200_000) break;
      this.tick();
      this.updatePanel('挂机补时中');
      if (this.remainingMs <= 0) break;
      if (this._nowFn() - lastNudge >= 60_000) {
        lastNudge = this._nowFn();
        this._nudge();
      }
      if (this._nowFn() - lastLog >= 5 * 60_000) {
        lastLog = this._nowFn();
        this._logFn(`学习时长守护：还需 ${formatDuration(this.remainingMs)}（${this.describe()}）`);
      }
      await this._sleepFn(TICK_SLICE_MS);
    }
    const done = this.remainingMs <= 0;
    this.updatePanel(done ? '已达标' : '已暂停');
    if (done) {
      this._logFn(`学习时长已达标：${this.describe()}`);
      this.destroyPanel();
    }
    return done;
  }

  // ----------------------------------------------------------------------- //
  // 面板
  // ----------------------------------------------------------------------- //

  /** 右下角进度卡片：显示今天累计 / 目标 / 剩余，带「结束补时」。 */
  mountPanel(onStop?: () => void): void {
    if (onStop) this._onStop = onStop;
    const doc = this._doc;
    const body = doc?.body;
    if (!doc || !body || !this.enabled || this.targetMinutes <= 0) return;
    if (this._panel && body.contains(this._panel)) {
      this.updatePanel();
      return;
    }
    const panel = doc.createElement('div');
    panel.id = PANEL_ID;
    panel.setAttribute('data-role', 'study-time-panel');
    Object.assign(panel.style, {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      zIndex: '2147483000',
      minWidth: '212px',
      padding: '10px 12px',
      borderRadius: '10px',
      background: 'rgba(17, 24, 39, 0.94)',
      color: '#f9fafb',
      font: '12px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
      pointerEvents: 'auto',
    } as Partial<CSSStyleDeclaration>);

    const title = doc.createElement('div');
    title.dataset.role = 'study-title';
    Object.assign(title.style, { fontWeight: '600', marginBottom: '2px' } as Partial<CSSStyleDeclaration>);

    const detail = doc.createElement('div');
    detail.dataset.role = 'study-detail';
    Object.assign(detail.style, { opacity: '0.85' } as Partial<CSSStyleDeclaration>);

    const bar = doc.createElement('div');
    Object.assign(bar.style, {
      height: '4px',
      borderRadius: '2px',
      background: 'rgba(255,255,255,0.18)',
      margin: '6px 0 0',
      overflow: 'hidden',
    } as Partial<CSSStyleDeclaration>);
    const fill = doc.createElement('div');
    fill.dataset.role = 'study-fill';
    Object.assign(fill.style, {
      height: '100%',
      width: '0%',
      background: '#34d399',
      transition: 'width 0.4s ease',
    } as Partial<CSSStyleDeclaration>);
    bar.appendChild(fill);

    const stop = doc.createElement('button');
    stop.type = 'button';
    stop.textContent = '结束补时';
    stop.dataset.role = 'study-stop';
    Object.assign(stop.style, {
      marginTop: '8px',
      padding: '3px 10px',
      border: '1px solid rgba(255,255,255,0.28)',
      borderRadius: '6px',
      background: 'transparent',
      color: '#f9fafb',
      font: 'inherit',
      cursor: 'pointer',
    } as Partial<CSSStyleDeclaration>);
    stop.addEventListener('click', () => {
      this._onStop?.();
      this.destroyPanel();
    });

    panel.append(title, detail, bar, stop);
    body.appendChild(panel);
    this._panel = panel;
    this.updatePanel();
  }

  updatePanel(phase = ''): void {
    const panel = this._panel;
    if (!panel) return;
    const title = panel.querySelector('[data-role="study-title"]');
    const detail = panel.querySelector('[data-role="study-detail"]');
    const fill = panel.querySelector('[data-role="study-fill"]') as HTMLElement | null;
    const target = this.targetMs;
    const used = this.usedMs;
    const percent = target > 0 ? Math.min(100, Math.round((used / target) * 100)) : 100;
    if (title) title.textContent = `学习时长 · ${this.tierLabel}${phase ? ` · ${phase}` : ''}`;
    if (detail) {
      detail.textContent =
        target > 0
          ? `今日 ${formatDuration(used)} / ${formatDuration(target)}，剩 ${formatDuration(Math.max(0, target - used))}`
          : `今日 ${formatDuration(used)}`;
    }
    if (fill) fill.style.width = `${percent}%`;
  }

  destroyPanel(): void {
    this._panel?.remove();
    this._panel = null;
  }

  // ----------------------------------------------------------------------- //
  // 内部
  // ----------------------------------------------------------------------- //

  /** 挂机时的无害活动：轻微移动 + 1px 滚动，规避「无操作」判定，不改动页面内容。 */
  private _nudge(): void {
    const doc = this._doc;
    const win = this._win;
    if (!doc) return;
    try {
      doc.dispatchEvent(new Event('mousemove'));
      win?.dispatchEvent(new Event('mousemove'));
      // 用 scrollTop 抖 1px 代替 `scrollBy`：语义相同，jsdom 下也不会打「未实现」告警。
      const root = doc.documentElement;
      if (root) root.scrollTop = root.scrollTop === 0 ? 1 : 0;
    } catch {
      // 页面禁用相关 API 时忽略：补时本身还在走
    }
  }

  private _readStore(): StudyStoreShape {
    const raw = gmGetValue<unknown>(this.storageKey, null);
    let parsed: unknown = raw;
    if (typeof raw === 'string') {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }
    const record = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
    const entries =
      record.entries && typeof record.entries === 'object'
        ? (record.entries as Partial<Record<StudyTier, StudyEntry>>)
        : {};
    return { version: 1, entries };
  }

  /** 取当日该课程类型的账目；跨天自动清零（不把昨天的时间算到今天）。 */
  private _entry(): StudyEntry {
    const store = this._readStore();
    const today = localDateKey(this._nowFn());
    const tier = this.tier;
    const existing = store.entries[tier];
    if (existing && existing.date === today && Number.isFinite(existing.usedMs)) {
      return {
        date: today,
        usedMs: Math.max(0, Math.trunc(existing.usedMs)),
        lastTick: Math.max(0, Math.trunc(existing.lastTick)),
      };
    }
    return { date: today, usedMs: 0, lastTick: 0 };
  }

  private _writeEntry(entry: StudyEntry): void {
    const store = this._readStore();
    store.entries[this.tier] = {
      date: entry.date,
      usedMs: Math.max(0, Math.trunc(entry.usedMs)),
      lastTick: Math.max(0, Math.trunc(entry.lastTick)),
    };
    gmSetValue(this.storageKey, { version: 1, entries: store.entries });
  }
}
