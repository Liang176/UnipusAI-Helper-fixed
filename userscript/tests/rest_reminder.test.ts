// 平台「请休息一会儿再学习」提醒：认出弹窗 → 点「我已知晓」→ 停手 5 分钟。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import {
  acknowledgeRestReminder,
  detectRestReminder,
} from '../src/core/restReminder';
import { DEFAULT_CONFIG, validateConfig } from '../src/core/config';
import { TaskOrchestrator } from '../src/solvers/orchestrator';

function createWindow(html: string) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/_explorationpc_default/pc.html',
  });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

const restDialog = (text = '你已连续学习 2 小时，请休息一会儿再学习') => `
  <div class="el-dialog__wrapper">
    <div class="el-dialog">
      <div class="el-dialog__body"><p>${text}</p></div>
      <div class="el-dialog__footer">
        <button class="el-button">我已知晓</button>
      </div>
    </div>
  </div>`;

describe('休息提醒弹窗', () => {
  it('认出「请休息一会儿」弹窗与「我已知晓」按钮', () => {
    const { win, doc } = createWindow(restDialog());
    const hit = detectRestReminder(doc, win);
    expect(hit).not.toBeNull();
    expect(hit?.buttonText).toBe('我已知晓');
    expect(hit?.text).toContain('休息');
  });

  it('普通确认框（无休息文案）不点', () => {
    const { win, doc } = createWindow(`
      <div class="el-dialog__wrapper"><div class="el-dialog">
        <div class="el-dialog__body">确认提交本次作业？</div>
        <button>确定</button>
      </div></div>`);
    expect(detectRestReminder(doc, win)).toBeNull();
  });

  it('隐藏的弹窗不算', () => {
    const { win, doc } = createWindow(
      `<div class="el-dialog__wrapper" style="display:none">${restDialog()}</div>`,
    );
    expect(detectRestReminder(doc, win)).toBeNull();
  });

  it('点击「我已知晓」会触发页面上的处理逻辑', () => {
    const { win, doc } = createWindow(restDialog());
    let clicked = 0;
    doc.querySelector('button')?.addEventListener('click', () => {
      clicked += 1;
    });
    const hit = detectRestReminder(doc, win);
    expect(acknowledgeRestReminder(hit, win)).toBe(true);
    expect(clicked).toBe(1);
  });

  it('候选弹窗里没有确认按钮时不返回，避免乱点', () => {
    const { win, doc } = createWindow(
      `<div class="el-dialog__wrapper"><div class="el-dialog">
        <p>连续学习提醒：请休息一会儿</p>
      </div></div>`,
    );
    expect(detectRestReminder(doc, win)).toBeNull();
  });

  it('配置默认开启休息提醒且休息 5 分钟', () => {
    const config = validateConfig({});
    expect(config.rest_reminder_enabled).toBe(true);
    expect(config.rest_pause_minutes).toBe(5);
    expect(validateConfig({ rest_pause_minutes: 999 }).rest_pause_minutes).toBe(60);
  });

  it('编排器点掉提醒后停手 5 分钟再继续', async () => {
    const { win, doc } = createWindow(restDialog());
    // 真实平台上点完弹窗就消失，这里同步移除，避免休息结束又被识别一次。
    doc.querySelector('button')?.addEventListener('click', () => {
      doc.querySelector('.el-dialog__wrapper')?.remove();
    });
    const sleeps: number[] = [];
    const logs: string[] = [];
    const fakeParser = {
      parseAll: () => [],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: false, nonAnswerContainers: 1 }),
    } as never;
    const orch = new TaskOrchestrator({
      doc,
      win,
      config: DEFAULT_CONFIG,
      v2Parser: fakeParser,
      aiClient: null,
      answerProvider: null,
      sleepFn: async (ms: number) => {
        sleeps.push(ms);
      },
      log: (message: string) => logs.push(message),
    });

    const result = await orch.solveV2Task({
      doc,
      win,
      readyTimeoutMs: 0,
      noQuestionWaitMs: 0,
      autoSubmit: false,
    });

    expect(sleeps.reduce((sum, value) => sum + value, 0)).toBe(300000);
    expect(logs.some((message) => message.includes('已点击「我已知晓」'))).toBe(true);
    expect(logs.some((message) => message.includes('休息 5 分钟'))).toBe(true);
    // 休息完继续走正常流程（这一页本身没有题目）。
    expect(result.outcome).toBe('skipped_no_answer');
  });

  it('关闭休息提醒后直接跳过，不等待', async () => {
    const { win, doc } = createWindow(restDialog());
    const sleeps: number[] = [];
    const fakeParser = {
      parseAll: () => [],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: false, nonAnswerContainers: 1 }),
    } as never;
    const orch = new TaskOrchestrator({
      doc,
      win,
      config: { ...DEFAULT_CONFIG, rest_reminder_enabled: false },
      v2Parser: fakeParser,
      aiClient: null,
      answerProvider: null,
      sleepFn: async (ms: number) => {
        sleeps.push(ms);
      },
      log: () => undefined,
    });

    await orch.solveV2Task({ doc, win, readyTimeoutMs: 0, noQuestionWaitMs: 0, autoSubmit: false });
    expect(sleeps.reduce((sum, value) => sum + value, 0)).toBe(0);
  });
});
