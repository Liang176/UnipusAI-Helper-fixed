// @ts-expect-error jsdom 不附带 TypeScript 声明（项目约束：零新增依赖）
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';

import {
  excludeCompletedTasks,
  isCompletedTask,
  scanTasks,
  type CatalogLogger,
} from '../src/browser/courseCatalog';
import { DEFAULT_CONFIG, validateConfig } from '../src/core/config';
import { SessionStore } from '../src/engine/sessionStore';
import { resetGmMemoryForTest } from '../src/core/gm';
import type { CatalogTask } from '../src/types/models';

function makeTask(partial: Partial<CatalogTask> = {}): CatalogTask {
  return {
    l1_idx: 0,
    l2_idx: -1,
    l1_title: 'Task',
    l2_title: '',
    display: 'Task',
    is_l2: false,
    is_compulsory: true,
    section: '',
    status: 'todo',
    ...partial,
  };
}

function makeLogger(): { messages: string[]; logger: CatalogLogger } {
  const messages: string[] = [];
  return { messages, logger: (message: string) => messages.push(message) };
}

function createWindow(html: string) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucloud.unipus.cn/app/cmgt/resource-detail/20000980824',
  });
  const win = dom.window as unknown as Window & typeof globalThis;
  return { win, doc: win.document };
}

// --------------------------------------------------------------------------- //
// 判定
// --------------------------------------------------------------------------- //

describe('isCompletedTask', () => {
  it('只认 done 与进度 100 两种硬信号', () => {
    expect(isCompletedTask({ status: 'done' })).toBe(true);
    expect(isCompletedTask({ status: 'unknown', progress: 100 })).toBe(true);
    expect(isCompletedTask({ status: 'unknown', progress: 99 })).toBe(false);
    expect(isCompletedTask({ status: 'doing', progress: 40 })).toBe(false);
    expect(isCompletedTask({ status: 'todo' })).toBe(false);
    expect(isCompletedTask({ status: 'unknown' })).toBe(false);
    // 进度是脏数据时不能误判
    expect(isCompletedTask({ status: 'unknown', progress: Number.NaN })).toBe(false);
  });

  it('「未通过 / 重做」这类文案解析成 doing，不会被当成已完成', () => {
    expect(isCompletedTask({ status: 'doing', progress: 100 })).toBe(true); // 进度满仍算完成
    expect(isCompletedTask({ status: 'doing' })).toBe(false);
  });
});

// --------------------------------------------------------------------------- //
// 过滤
// --------------------------------------------------------------------------- //

describe('excludeCompletedTasks', () => {
  const tasks: CatalogTask[] = [
    makeTask({ l1_title: 'Done', status: 'done', score: 95, progress: 100 }),
    makeTask({ l1_title: 'DoneLow', status: 'done', score: 55, progress: 100 }),
    makeTask({ l1_title: 'Doing', status: 'doing', progress: 40 }),
    makeTask({ l1_title: 'Todo', status: 'todo' }),
    makeTask({ l1_title: 'ProgressFull', status: 'unknown', progress: 100 }),
  ];

  it('关闭时原样返回且不丢任务', () => {
    const result = excludeCompletedTasks(tasks, { enabled: false });
    expect(result.tasks).toHaveLength(5);
    expect(result.dropped).toHaveLength(0);
    expect(result.tasks).not.toBe(tasks); // 返回副本，调用方改动不影响入参
  });

  it('开启时剔除 done / 进度 100', () => {
    const result = excludeCompletedTasks(tasks, { enabled: true });
    expect(result.tasks.map((task) => task.l1_title)).toEqual(['Doing', 'Todo']);
    expect(result.dropped.map((task) => task.l1_title)).toEqual([
      'Done',
      'DoneLow',
      'ProgressFull',
    ]);
  });

  it('低分已完成任务保留以便重做', () => {
    const result = excludeCompletedTasks(tasks, { enabled: true, keepBelowScore: 80 });
    expect(result.tasks.map((task) => task.l1_title)).toEqual([
      'DoneLow',
      'Doing',
      'Todo',
    ]);
    expect(result.dropped.map((task) => task.l1_title)).toEqual(['Done', 'ProgressFull']);
  });

  it('分数未知时按已完成处理（状态文本更可信）', () => {
    const result = excludeCompletedTasks(
      [makeTask({ l1_title: 'NoScore', status: 'done', score: null })],
      { enabled: true, keepBelowScore: 80 },
    );
    expect(result.tasks).toHaveLength(0);
    expect(result.dropped).toHaveLength(1);
  });
});

// --------------------------------------------------------------------------- //
// 扫描链路
// --------------------------------------------------------------------------- //

describe('scanTasks 剔除已完成', () => {
  const html = `
    <div class="unitTabScrollContainer">
      <div id="id-unit-1-tab" class="tab" aria-selected="true"><span class="unitName">Unit 1</span></div>
    </div>
    <div class="unitTitle">Unit 1</div>
    <div class="taskItemInnerLayout">
      <span class="taskTypeName">Reading Task</span>
      <span class="taskPassStateTip">已完成</span>
      <span class="taskRequireIcon"></span>
    </div>
    <div class="taskItemInnerLayout">
      <span class="taskTypeName">Writing Task</span>
      <span class="taskPassStateTip">未开始</span>
    </div>
  `;

  it('开启后只剩未完成项，并记录剔除日志', async () => {
    const { win, doc } = createWindow(html);
    const { logger, messages } = makeLogger();
    const tasks = await scanTasks({
      doc,
      win,
      logger,
      excludeCompleted: true,
      enrich: false,
    });
    expect(tasks.map((task) => task.l1_title)).toEqual(['Writing Task']);
    expect(messages.some((message) => message.includes('已剔除 1 个已完成任务'))).toBe(
      true,
    );
  });

  it('关闭时保持原样', async () => {
    const { win, doc } = createWindow(html);
    const tasks = await scanTasks({ doc, win, enrich: false });
    expect(tasks.map((task) => task.l1_title)).toEqual(['Reading Task', 'Writing Task']);
  });

  it('全部已完成时返回空列表（不抛错）', async () => {
    const { win, doc } = createWindow(`
      <div class="unitTabScrollContainer">
        <div id="id-unit-1-tab" class="tab" aria-selected="true">Unit 1</div>
      </div>
      <div class="unitTitle">Unit 1</div>
      <div class="taskItemInnerLayout">
        <span class="taskTypeName">Only Task</span>
        <span class="taskPassStateTip">已完成</span>
      </div>
    `);
    const tasks = await scanTasks({ doc, win, excludeCompleted: true, enrich: false });
    expect(tasks).toEqual([]);
  });
});

// --------------------------------------------------------------------------- //
// 配置默认值
// --------------------------------------------------------------------------- //

describe('exclude_completed 配置', () => {
  it('默认开启，显式 false 可关闭', () => {
    expect(DEFAULT_CONFIG.exclude_completed).toBe(true);
    expect(validateConfig({}).exclude_completed).toBe(true);
    expect(validateConfig({ exclude_completed: false }).exclude_completed).toBe(false);
    expect(validateConfig({ exclude_completed: 'off' }).exclude_completed).toBe(false);
  });
});

// --------------------------------------------------------------------------- //
// 会话：剔除后不会因为「已完成」被默认勾选
// --------------------------------------------------------------------------- //

describe('会话任务列表', () => {
  it('被剔除的任务不进入列表，剩余项按规则默认勾选', () => {
    resetGmMemoryForTest();
    const store = new SessionStore({ storageKey: 'test-exclude-completed' });
    const { tasks } = excludeCompletedTasks(
      [
        makeTask({ id: 'a', l1_title: 'Done', status: 'done' }),
        makeTask({ id: 'b', l1_title: 'Todo', status: 'todo' }),
        makeTask({ id: 'c', l1_title: 'Elective', status: 'todo', is_compulsory: false }),
      ],
      { enabled: true },
    );
    store.setTasks(tasks);
    expect(store.state.tasks.map((task) => task.id)).toEqual(['b', 'c']);
    expect(store.state.selectedIds).toEqual(['b']);
    expect(vi.isMockFunction(store.setTasks)).toBe(false);
  });
});
