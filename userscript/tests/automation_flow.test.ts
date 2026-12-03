// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { TaskOrchestrator } from '../src/solvers/orchestrator';
import { solveVideoQuestion } from '../src/solvers/mediaSolvers';
import { DEFAULT_CONFIG, validateConfig } from '../src/core/config';

function createWindow(): Window & typeof globalThis {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.com' });
  return dom.window as unknown as Window & typeof globalThis;
}

function baseDoc(win: Window): Document {
  const doc = win.document;
  doc.body.innerHTML = `
    <div class="question-common-abs-reply">
      <div class="question-wrap"><p>Open question text</p></div>
      <div class="question-reply"><textarea></textarea></div>
    </div>`;
  return doc;
}

describe('自动化任务流程规则', () => {
  it('① 未检测到题目时保持当前界面等待指定时长后再检测', async () => {
    const win = createWindow();
    const doc = baseDoc(win);
    doc.body.innerHTML = '<div class="empty-page">loading</div>';

    let parses = 0;
    const fakeParser = {
      parseAll: () => {
        parses += 1;
        if (parses >= 2) {
          doc.body.innerHTML = `
            <div class="question-common-abs-reply">
              <div class="question-wrap"><p>题目出现了</p></div>
              <div class="question-reply"><textarea></textarea></div>
            </div>`;
          return [{
            number: 1, text: '题目出现了', q_type: 'TEXT',
            element: doc.querySelector('.question-common-abs-reply')!,
          }];
        }
        return [];
      },
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: false, nonAnswerContainers: 0 }),
    } as never;

    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser,
      aiClient: null,
      answerProvider: null,
      sleepFn: async () => undefined,
      log: () => undefined,
    });
    const result = await orch.solveV2Task({
      doc, win, readyTimeoutMs: 0, noQuestionWaitMs: 2000, autoSubmit: false,
    });
    expect(parses).toBeGreaterThanOrEqual(2);
    expect(result.outcome).not.toBe('error');
  });

  it('① 等待超时仍无题时按原有 skipped_no_answer 处理', async () => {
    const win = createWindow();
    const doc = baseDoc(win);
    doc.body.innerHTML = '<div class="empty-page">display only</div>';
    const fakeParser = {
      parseAll: () => [],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: false, nonAnswerContainers: 1 }),
    } as never;
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, aiClient: null, answerProvider: null,
      sleepFn: async () => undefined, log: () => undefined,
    });
    const result = await orch.solveV2Task({
      doc, win, readyTimeoutMs: 0, noQuestionWaitMs: 10, autoSubmit: false,
    });
    expect(result.outcome).toBe('skipped_no_answer');
  });

  it('② 开放题答案为空时随机填入可用答案池中的项', async () => {
    const win = createWindow();
    const doc = baseDoc(win);
    const textarea = doc.querySelector('textarea')!;

    const question = {
      number: 1, text: 'Open question text', q_type: 'TEXT',
      element: doc.querySelector('.question-common-abs-reply')!,
    };
    let submitted = false;
    const fakeParser = {
      parseAll: () => [question],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: true, nonAnswerContainers: 0 }),
    } as never;
    const fakeExecutor = {
      execute: async (_q: unknown, answer: string) => {
        (textarea as HTMLTextAreaElement).value = answer;
        return true;
      },
    } as never;
    const provider = {
      active: true, abandoned: false,
      peekAligned: () => [0, [['候选答案甲', '候选答案乙']]],
      answersFor: () => [0, [['候选答案甲', '候选答案乙']]],
    } as never;

    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const orch = new TaskOrchestrator({
        doc, win, config: DEFAULT_CONFIG,
        v2Parser: fakeParser, v2Executor: fakeExecutor,
        aiClient: null, answerProvider: provider,
        sleepFn: async () => undefined, log: () => undefined,
      });
      const result = await orch.solveV2Task({
        doc, win, readyTimeoutMs: 0, autoSubmit: false,
      });
      expect(result.outcome).toBe('done');
      expect(textarea.value).toBe('候选答案甲');
      submitted = true;
    } finally {
      randomSpy.mockRestore();
    }
    expect(submitted).toBe(true);
  });

  it('⑤ 播放任务把进度条拖到末尾并派发 seeked/timeupdate', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML = '<div class="layoutBody-container"><video src="https://cdn/v.mp4"></video></div>';
    const video = doc.querySelector('video') as HTMLVideoElement & {
      duration?: number;
      ended?: boolean;
    };
    Object.defineProperty(video, 'duration', { configurable: true, value: 120 });
    Object.defineProperty(video, 'ended', { configurable: true, get: () => false });
    video.play = async () => undefined;

    const events: string[] = [];
    video.addEventListener('seeked', () => events.push('seeked'));
    video.addEventListener('timeupdate', () => events.push('timeupdate'));

    let time = 0;
    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      get: () => time,
      set: (value: number) => { time = value; },
    });

    const result = await solveVideoQuestion(
      {
        number: 1, text: '', q_type: 'VIDEO',
        element: doc.querySelector('.layoutBody-container')!,
      },
      {
        win,
        seekToEnd: true,
        maxWaitSeconds: 0.1,
        sleepFn: async () => undefined,
      },
    );

    expect(time).toBeGreaterThan(119);
    expect(events).toContain('seeked');
    expect(events).toContain('timeupdate');
    expect(result).toBe(false); // JSDOM 下 ended 恒 false，超时属预期
  });

  it('配置默认开启自动化规则且无题等待为 1 分钟', () => {
    const config = validateConfig({});
    expect(config.no_question_wait_ms).toBe(60000);
    expect(config.random_answer_on_open).toBe(true);
    expect(config.review_check_enabled).toBe(true);
    expect(config.review_check_max_rounds).toBe(3);
    expect(config.seek_media_to_end).toBe(true);
    // 失败弹窗退出功能已取消，配置中不再保留该字段。
    expect('alert_on_failure' in config).toBe(false);
  });
});
