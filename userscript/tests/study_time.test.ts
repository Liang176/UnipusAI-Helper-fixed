// @ts-expect-error jsdom 没有类型声明
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/core/config';
import { resetGmMemoryForTest, setGmAdapterForTest } from '../src/core/gm';
import {
  STUDY_TIME_STORAGE_KEY,
  StudyTimeKeeper,
  detectStudyTier,
  formatDuration,
  localDateKey,
} from '../src/core/studyTime';
import type { UserConfig } from '../src/types/models';
import { AppRunner } from '../src/engine/runner';
import { SessionStore } from '../src/engine/sessionStore';

function createWindow(title: string, url = 'https://ucontent.unipus.cn/pc.html#/course-v2:abc') {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>${title}</title></head><body></body></html>`,
    { url },
  );
  const win = dom.window as unknown as Window & typeof globalThis;
  return { win, doc: win.document, dom };
}

/** 固定起点（本地时间 2026-12-05 09:00），sleep 推进时钟，便于验证记账。 */
function fakeClock(startMs = new Date(2026, 11, 5, 9, 0, 0).getTime()) {
  let current = startMs;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
    set: (ms: number) => {
      current = ms;
    },
    sleepFn: async (ms: number) => {
      current += ms;
    },
  };
}

/** 模拟真实心跳：按 10 秒一步推进并记账（单次间隔上限 60 秒）。 */
function runFor(clock: ReturnType<typeof fakeClock>, keeper: StudyTimeKeeper, ms: number): void {
  let left = ms;
  while (left > 0) {
    const step = Math.min(10_000, left);
    clock.advance(step);
    keeper.tick();
    left -= step;
  }
}

function makeKeeper(
  options: {
    title?: string;
    config?: Partial<UserConfig>;
    clock?: ReturnType<typeof fakeClock>;
    doc?: Document;
    win?: Window & typeof globalThis;
  } = {},
) {
  const context = options.doc && options.win ? { doc: options.doc, win: options.win } : createWindow(options.title ?? '视听说教程');
  const clock = options.clock ?? fakeClock();
  const logs: string[] = [];
  const keeper = new StudyTimeKeeper({
    config: { ...DEFAULT_CONFIG, ...(options.config ?? {}) },
    win: context.win,
    doc: context.doc,
    now: clock.now,
    sleepFn: clock.sleepFn,
    log: (message) => logs.push(message),
  });
  return { keeper, clock, logs, ...context };
}

beforeEach(() => {
  setGmAdapterForTest(null);
  resetGmMemoryForTest();
});

afterEach(() => {
  setGmAdapterForTest(null);
  resetGmMemoryForTest();
});

describe('课程类型识别', () => {
  it('按标题区分视听说 / 读写 / 其他', () => {
    expect(detectStudyTier('新视野大学英语（第四版）视听说教程1')).toBe('listen_speak');
    expect(detectStudyTier('新视野大学英语（第四版）读写教程1')).toBe('read_write');
    expect(detectStudyTier('大学英语读写译教程')).toBe('read_write');
    expect(detectStudyTier('Listening and Speaking 2')).toBe('listen_speak');
    expect(detectStudyTier('综合教程 1')).toBe('default');
    expect(detectStudyTier('')).toBe('default');
  });

  it('默认目标：视听说 120 分钟、读写 480 分钟、其他 0', () => {
    const ls = makeKeeper({ title: '视听说教程' });
    expect(ls.keeper.targetMinutes).toBe(120);
    expect(ls.keeper.tierLabel).toBe('视听说');
    const rw = makeKeeper({ title: '读写教程' });
    expect(rw.keeper.targetMinutes).toBe(480);
    const other = makeKeeper({ title: '综合教程' });
    expect(other.keeper.targetMinutes).toBe(0);
  });
});

describe('时长格式化', () => {
  it('秒 / 分 / 时', () => {
    expect(formatDuration(0)).toBe('0 秒');
    expect(formatDuration(90_000)).toBe('2 分');
    expect(formatDuration(3_900_000)).toBe('1 小时 5 分');
    expect(formatDuration(7_200_000)).toBe('2 小时');
  });

  it('本地日期不受 UTC 影响', () => {
    expect(localDateKey(new Date(2026, 11, 5, 23, 30).getTime())).toBe('2026-12-05');
    expect(localDateKey(new Date(2026, 11, 5, 0, 10).getTime())).toBe('2026-12-05');
  });
});

describe('计时口径', () => {
  it('首次记账不白送时间，之后按真实间隔累计', () => {
    const { keeper, clock } = makeKeeper();
    expect(keeper.tick()).toBe(0);
    clock.advance(10_000);
    expect(keeper.tick()).toBe(10_000);
    expect(keeper.usedMs).toBe(10_000);
  });

  it('单次间隔超过上限时按上限记（切走标签页/休眠不算学习）', () => {
    const { keeper, clock } = makeKeeper();
    keeper.tick();
    clock.advance(3 * 60 * 60 * 1000);
    expect(keeper.tick()).toBe(60_000);
  });

  it('页面不可见时只推进时间点，不累计', () => {
    const { keeper, clock, doc } = makeKeeper();
    keeper.tick();
    Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    clock.advance(30_000);
    expect(keeper.tick()).toBe(0);
    expect(keeper.usedMs).toBe(0);
  });

  it('跨天自动清零（昨天的时间不算今天）', () => {
    const { keeper, clock } = makeKeeper();
    keeper.tick();
    runFor(clock, keeper, 30 * 60 * 1000);
    expect(keeper.usedMs).toBe(30 * 60 * 1000);

    clock.advance(24 * 60 * 60 * 1000);
    keeper.tick();
    expect(keeper.usedMs).toBe(0);
  });

  it('关闭守护时不累计', () => {
    const { keeper, clock } = makeKeeper({ config: { study_time_enabled: false } });
    keeper.tick();
    clock.advance(60_000);
    keeper.tick();
    expect(keeper.usedMs).toBe(0);
    expect(keeper.remainingMs).toBe(0);
  });

  it('不同课程类型各自记账', () => {
    const { keeper, clock, doc, win } = makeKeeper({ title: '视听说教程' });
    keeper.tick();
    runFor(clock, keeper, 20 * 60 * 1000);
    expect(keeper.usedMs).toBe(20 * 60 * 1000);

    doc.title = '读写教程';
    expect(keeper.tier).toBe('read_write');
    keeper.tick();
    expect(keeper.usedMs).toBe(0);
    expect(win.document.title).toBe('读写教程');
  });
});

describe('摊时', () => {
  it('剩余目标 ÷ 剩余任务数，并受单任务上限约束', () => {
    const { keeper } = makeKeeper({
      config: { study_time_minutes_listen_speak: 120, study_time_max_pad_min: 15 },
    });
    keeper.tick();
    // 120 分钟 ÷ 4 个任务 = 30 分钟，但单任务上限 15 分钟
    expect(keeper.planPadMs(4)).toBe(15 * 60_000);
    // 上限放开后按平均分
    keeper.setConfig({
      ...DEFAULT_CONFIG,
      study_time_minutes_listen_speak: 120,
      study_time_max_pad_min: 60,
    });
    expect(keeper.planPadMs(4)).toBe(30 * 60_000);
  });

  it('任务越多单次停留越短；已达标不再停留', () => {
    const { keeper, clock } = makeKeeper({
      config: { study_time_minutes_listen_speak: 60, study_time_max_pad_min: 60 },
    });
    keeper.tick();
    expect(keeper.planPadMs(6)).toBe(10 * 60_000);
    expect(keeper.planPadMs(60)).toBe(60_000);
    runFor(clock, keeper, 60 * 60_000);
    expect(keeper.remainingMs).toBe(0);
    expect(keeper.planPadMs(3)).toBe(0);
  });

  it('tail 策略不在任务前停留', () => {
    const { keeper } = makeKeeper({ config: { study_time_strategy: 'tail' } });
    keeper.tick();
    expect(keeper.planPadMs(4)).toBe(0);
  });

  it('pad 会真的占用时间并记账，可被中断', async () => {
    const { keeper, clock } = makeKeeper();
    keeper.tick();
    const spent = await keeper.pad(12_000);
    expect(spent).toBe(12_000);
    expect(clock.now()).toBe(new Date(2026, 11, 5, 9, 0, 12).getTime());
    expect(keeper.usedMs).toBe(12_000);

    const controller = new AbortController();
    const total = await keeper.pad(60_000, { signal: controller.signal });
    expect(total).toBeGreaterThan(0);
    controller.abort();
    const interrupted = await keeper.pad(60_000, { signal: controller.signal });
    expect(interrupted).toBe(0);
  });
});

describe('补时', () => {
  it('未达标时挂机到目标，达标返回 true 并收起面板', async () => {
    const { keeper, clock, logs } = makeKeeper({
      config: { study_time_minutes_listen_speak: 1 },
    });
    keeper.tick();
    expect(keeper.remainingMs).toBe(60_000);
    const ok = await keeper.keepAlive();
    expect(ok).toBe(true);
    expect(keeper.remainingMs).toBe(0);
    expect(clock.now()).toBeGreaterThan(new Date(2026, 11, 5, 9, 0, 59).getTime());
    expect(logs.some((line) => line.includes('学习时长未达标'))).toBe(true);
    expect(logs.some((line) => line.includes('学习时长已达标'))).toBe(true);
  });

  it('已被中断时立即返回 false', async () => {
    const { keeper } = makeKeeper({ config: { study_time_minutes_listen_speak: 120 } });
    keeper.tick();
    const controller = new AbortController();
    controller.abort();
    const ok = await keeper.keepAlive(controller.signal);
    expect(ok).toBe(false);
    expect(keeper.remainingMs).toBeGreaterThan(0);
  });

  it('已达标时直接返回 true，不挂机', async () => {
    const { keeper, clock } = makeKeeper({ config: { study_time_minutes_listen_speak: 1 } });
    keeper.tick();
    runFor(clock, keeper, 2 * 60_000);
    const before = clock.now();
    await expect(keeper.keepAlive()).resolves.toBe(true);
    expect(clock.now()).toBe(before);
  });
});

describe('进度面板', () => {
  it('显示课程类型、今日累计与目标，并随进度增长', () => {
    const { keeper, clock, doc } = makeKeeper({
      config: { study_time_minutes_listen_speak: 120 },
    });
    keeper.tick();
    keeper.mountPanel();
    const panel = doc.getElementById('uph-study-time-panel');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain('视听说');
    expect(panel!.textContent).toContain('2 小时');

    runFor(clock, keeper, 60 * 60_000);
    keeper.updatePanel();
    const fill = panel!.querySelector('[data-role="study-fill"]') as HTMLElement;
    expect(fill.style.width).toBe('50%');

    keeper.destroyPanel();
    expect(doc.getElementById('uph-study-time-panel')).toBeNull();
  });

  it('点「结束补时」会回调并移除面板', () => {
    const { keeper, doc } = makeKeeper();
    keeper.tick();
    let stopped = 0;
    keeper.mountPanel(() => {
      stopped += 1;
    });
    const button = doc.querySelector('[data-role="study-stop"]') as HTMLElement;
    button.dispatchEvent(new doc.defaultView!.Event('click', { bubbles: true }));
    expect(stopped).toBe(1);
    expect(doc.getElementById('uph-study-time-panel')).toBeNull();
  });
});

describe('持久化', () => {
  it('写入 GM 存储，key 固定，刷新页面后继续累计', () => {
    const { keeper, clock } = makeKeeper();
    keeper.tick();
    runFor(clock, keeper, 25 * 60_000);
    expect(keeper.usedMs).toBe(25 * 60_000);

    // 模拟整页刷新：新建 keeper，读同一份存储
    const next = makeKeeper({ clock });
    next.keeper.tick();
    expect(next.keeper.usedMs).toBe(25 * 60_000);
    expect(STUDY_TIME_STORAGE_KEY).toBe('unipus.studytime.v1');
  });
});

// --------------------------------------------------------------------------- //
// AppRunner 接线：任务前摊时 + 任务后补时
// --------------------------------------------------------------------------- //

function makeTask(partial: Record<string, unknown> = {}) {
  return {
    id: 'task-0',
    l1_idx: 0,
    l2_idx: -1,
    l1_title: 'Task',
    l2_title: '',
    display: 'Task',
    is_l2: false,
    is_compulsory: true,
    section: 'Section',
    status: 'todo',
    ...partial,
  } as never;
}

/** 只实现 AppRunner 会用到的两个方法的编排器桩。 */
function stubOrchestrator() {
  return {
    solveV2Task: async () => ({
      outcome: 'done',
      score: 96,
      question_types: ['SINGLE_CHOICE'],
    }),
    solveV2ThroughBridge: async () => ({ outcome: 'done', score: 96 }),
    solveV3InDocument: async () => ({ outcome: 'done', groups: 1 }),
    solvePublishQuizInDocument: async () => true,
  } as never;
}

describe('AppRunner 接线', () => {
  async function runBatch(
    config: Partial<UserConfig>,
    options: { keepAlive?: boolean } = {},
  ) {
    const { win, doc, dom } = createWindow(
      '视听说教程',
      'https://ucontent.unipus.cn/pc.html?courseResourceId=555#/course-v2:abc',
    );
    const clock = fakeClock();
    const logs: string[] = [];
    const session = new SessionStore({ now: clock.now });
    session.setTasks([makeTask({ id: 'task-0' })]);
    session.startBatch('https://ucloud.unipus.cn/app/cmgt/resource-detail/1');
    session.setActiveTask('task-0');
    session.save();
    const runner = new AppRunner({
      win,
      doc,
      config: {
        ...DEFAULT_CONFIG,
        base_url: 'https://api.test/v1',
        api_key: 'sk-test',
        model: 'test-model',
        ...config,
      },
      session,
      tabId: 'tab-a',
      now: clock.now,
      sleepFn: clock.sleepFn,
      navigate: () => undefined,
      orchestratorFactory: () => stubOrchestrator(),
      heartbeatMs: 0,
      relayPollMs: 0,
      playerReadyDelayMs: 0,
      logger: {
        info: (message: string) => logs.push(message),
        warn: (message: string) => logs.push(message),
        error: (message: string) => logs.push(message),
        success: (message: string) => logs.push(message),
        log: (message: string) => logs.push(message),
        debug: (message: string) => logs.push(message),
        setConfig: () => undefined,
        subscribe: () => () => undefined,
        snapshot: () => [],
        entries: [],
        clear: () => undefined,
      } as never,
    });
    await runner.onPageReady();
    return { runner, clock, logs, doc, win, dom };
  }

  it('任务开始前按「剩余目标 ÷ 剩余任务」停留并记账', async () => {
    const { runner, clock, logs, dom } = await runBatch({
      study_time_minutes_listen_speak: 1,
      study_time_max_pad_min: 1,
      study_time_keepalive: false,
    });

    expect(logs.some((line) => line.includes('学习时长目标：视听说'))).toBe(true);
    expect(logs.some((line) => line.includes('本任务前停留 1 分'))).toBe(true);
    // 停留真的占用了时间（真实墙钟口径，不是伪造上报）
    const used = new StudyTimeKeeper({
      config: { ...DEFAULT_CONFIG, study_time_minutes_listen_speak: 1 },
      win: undefined,
      now: clock.now,
      title: () => '视听说教程',
    }).usedMs;
    expect(used).toBeGreaterThanOrEqual(60_000);
    expect(runner.snapshot().status).toBe('就绪');
    runner.dispose();
    dom.window.close();
  });

  it('任务做完仍不达标时挂机补时到达标', async () => {
    const { runner, logs, dom } = await runBatch({
      study_time_minutes_listen_speak: 2,
      study_time_max_pad_min: 1,
      study_time_keepalive: true,
    });

    for (let i = 0; i < 200; i += 1) {
      if (logs.some((line) => line.includes('今日学习时长已达标'))) break;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(logs.some((line) => line.includes('学习时长未达标'))).toBe(true);
    expect(logs.some((line) => line.includes('今日学习时长已达标'))).toBe(true);
    runner.dispose();
    dom.window.close();
  });

  it('关闭守护时不做任何停留', async () => {
    const { runner, clock, logs, dom } = await runBatch({
      study_time_enabled: false,
    });
    expect(logs.some((line) => line.includes('学习时长守护已关闭'))).toBe(true);
    expect(clock.now()).toBe(new Date(2026, 11, 5, 9, 0, 0).getTime());
    runner.dispose();
    dom.window.close();
  });
});
