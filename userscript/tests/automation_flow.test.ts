// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { TaskOrchestrator } from '../src/solvers/orchestrator';
import { solveAudioQuestion, solveVideoQuestion } from '../src/solvers/mediaSolvers';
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

  it('① 纯阅读材料页也等满 1 分钟（停留时长计入学习记录）', async () => {
    const win = createWindow();
    const doc = baseDoc(win);
    doc.body.innerHTML = '<div class="text-material-wrapper"><p>Reading passage only</p></div>';
    const fakeParser = {
      parseAll: () => [],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: false, nonAnswerContainers: 1 }),
    } as never;
    const logs: string[] = [];
    let now = 0;
    const sleeps: number[] = [];
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, aiClient: null, answerProvider: null,
      now: () => now,
      sleepFn: async (ms: number) => {
        sleeps.push(ms);
        now += Math.max(1, ms);
      },
      log: (message: string) => logs.push(message),
    });
    const result = await orch.solveV2Task({
      doc, win, readyTimeoutMs: 0, noQuestionWaitMs: 60000, autoSubmit: false,
    });
    expect(result.outcome).toBe('skipped_no_answer');
    expect(logs.some((message) => message.includes('保持当前界面等待 60s'))).toBe(true);
    // 材料页也不许提前跳过：这一分钟是平台记录学习时长的一部分。
    const waited = sleeps.reduce((sum, ms) => sum + ms, 0);
    expect(waited).toBeGreaterThanOrEqual(59000);
    expect(logs.some((message) => message.includes('直接跳过'))).toBe(false);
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

  it('⑤ 视频任务不再拖动进度条，改为正常播放到结尾', async () => {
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
        maxWaitSeconds: 0.1,
        sleepFn: async () => undefined,
      },
    );

    // 不再 seek：停在原处，也没有 seeked/timeupdate 事件。
    expect(time).toBe(0);
    expect(events).not.toContain('seeked');
    expect(result).toBe(false); // JSDOM 下 ended 恒 false，超时属预期
  });

  it('⑤-b 音频任务不再拖动进度条，逐条从头播放', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML =
      '<div class="layoutBody-container"><audio src="https://cdn/a.mp3"></audio></div>';
    const audio = doc.querySelector('audio') as HTMLAudioElement & {
      duration?: number;
      ended?: boolean;
    };
    let time = 0;
    Object.defineProperty(audio, 'duration', { configurable: true, get: () => 90 });
    Object.defineProperty(audio, 'ended', { configurable: true, get: () => false });
    Object.defineProperty(audio, 'currentTime', {
      configurable: true,
      get: () => time,
      set: (value: number) => {
        time = value;
      },
    });
    audio.play = async () => undefined;

    const logs: string[] = [];
    const result = await solveAudioQuestion(
      {
        number: 1,
        text: '',
        q_type: 'AUDIO',
        element: doc.querySelector('.layoutBody-container')!,
      },
      {
        win,
        maxWaitSeconds: 0.1,
        audioStallSeconds: 1,
        log: (message: string) => logs.push(message),
        sleepFn: async () => undefined,
      },
    );

    expect(time).toBe(0);
    expect(logs.some((message) => message.includes('拖至末尾'))).toBe(false);
    expect(result).toBe(false); // JSDOM 下 ended 恒 false，超时属预期
  });

  it('⑥ 纯音频页按「小题数 × 30s」停留刷时长', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML =
      '<div class="layoutBody-container"><audio src="https://cdn/a1.mp3"></audio>' +
      '<audio src="https://cdn/a2.mp3"></audio></div>';
    const container = doc.querySelector('.layoutBody-container')!;
    const fakeParser = {
      parseAll: () => [{ number: 1, text: '', q_type: 'AUDIO', element: container }],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: true, nonAnswerContainers: 0 }),
    } as never;
    const sleeps: number[] = [];
    const logs: string[] = [];
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, aiClient: null, answerProvider: null,
      media: { solveAudioQuestion: async () => true },
      sleepFn: async (ms: number) => { sleeps.push(ms); },
      log: (message: string) => logs.push(message),
    });

    const result = await orch.solveV2Task({ doc, win, readyTimeoutMs: 0, autoSubmit: false });

    expect(result.outcome).not.toBe('error');
    expect(sleeps.reduce((sum, value) => sum + value, 0)).toBe(60000);
    expect(logs.some((message) => message.includes('2 道小题 × 30s'))).toBe(true);
  });

  it('⑦ 混合页（视频 + 题目）播完后也停留 30s 再作答', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML =
      '<div class="layoutBody-container"><video src="https://cdn/v.mp4"></video>' +
      '<div class="question-common-abs-reply"><p>题干</p><textarea></textarea></div></div>';
    const reply = doc.querySelector('.question-common-abs-reply')!;
    const fakeParser = {
      parseAll: () => [{ number: 1, text: '题干', q_type: 'SELF_CHECK', element: reply }],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: true, nonAnswerContainers: 0 }),
    } as never;
    const sleeps: number[] = [];
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, v2Executor: { execute: async () => true } as never,
      aiClient: null, answerProvider: null,
      media: { solveVideoQuestion: async () => true },
      sleepFn: async (ms: number) => { sleeps.push(ms); },
      log: () => undefined,
    });

    await orch.solveV2Task({ doc, win, readyTimeoutMs: 0, autoSubmit: false });

    // 视频 30s + 本页文字题 30s
    expect(sleeps.reduce((sum, value) => sum + value, 0)).toBe(60000);
  });

  it('⑧ 普通题页也按小题数停留（2 道题 = 60s），不再秒提交', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML = `
      <div class="question-common-abs-reply"><p>第一题</p><textarea></textarea></div>
      <div class="question-common-abs-reply"><p>第二题</p><textarea></textarea></div>`;
    const replies = [...doc.querySelectorAll('.question-common-abs-reply')];
    const questions = replies.map((element, index) => ({
      number: index + 1,
      text: `第${index + 1}题`,
      q_type: 'SELF_CHECK',
      element,
    }));
    const fakeParser = {
      parseAll: () => questions,
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: true, nonAnswerContainers: 0 }),
    } as never;
    const fakeExecutor = { execute: async () => true } as never;
    const sleeps: number[] = [];
    const logs: string[] = [];
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, v2Executor: fakeExecutor,
      aiClient: null, answerProvider: null,
      sleepFn: async (ms: number) => { sleeps.push(ms); },
      log: (message: string) => logs.push(message),
    });

    await orch.solveV2Task({ doc, win, readyTimeoutMs: 0, autoSubmit: false });

    expect(sleeps.reduce((sum, value) => sum + value, 0)).toBe(60000);
    expect(logs.some((message) => message.includes('2 道小题 × 30s'))).toBe(true);
  });

  it('⑨ 听力页会真正播放本页音频（不再一声不响）', async () => {
    const win = createWindow();
    const doc = win.document;
    doc.body.innerHTML =
      '<div class="layoutBody-container"><audio src="https://cdn/listen.mp3"></audio>' +
      '<div class="question-common-abs-reply"><p>听力题</p><input type="text"></div></div>';
    const audio = doc.querySelector('audio') as HTMLAudioElement & { ended?: boolean };
    let ended = false;
    Object.defineProperty(audio, 'ended', { configurable: true, get: () => ended });
    Object.defineProperty(audio, 'duration', { configurable: true, get: () => 8 });
    let plays = 0;
    audio.play = async () => {
      plays += 1;
      ended = true; // 播放开始即视为播完，测试不做真实计时
    };

    const reply = doc.querySelector('.question-common-abs-reply')!;
    const fakeParser = {
      parseAll: () => [{ number: 1, text: '听力题', q_type: 'SELF_CHECK', element: reply }],
      incomplete: false,
      pageNeedsAnswer: () => ({ needsAnswer: true, nonAnswerContainers: 0 }),
    } as never;
    const logs: string[] = [];
    const orch = new TaskOrchestrator({
      doc, win, config: DEFAULT_CONFIG,
      v2Parser: fakeParser, v2Executor: { execute: async () => true } as never,
      aiClient: null, answerProvider: null,
      sleepFn: async () => undefined,
      log: (message: string) => logs.push(message),
    });

    await orch.solveV2Task({ doc, win, readyTimeoutMs: 0, autoSubmit: false });

    expect(plays).toBe(1);
    expect(logs.some((message) => message.includes('本页有 1 段音频'))).toBe(true);
    expect(logs.some((message) => message.includes('播放完成'))).toBe(true);
  });

  it('配置默认开启自动化规则且无题等待为 1 分钟', () => {
    const config = validateConfig({});
    expect(config.no_question_wait_ms).toBe(60000);
    expect(config.random_answer_on_open).toBe(true);
    expect(config.review_check_enabled).toBe(true);
    expect(config.review_check_max_rounds).toBe(3);
    expect(config.question_dwell_seconds).toBe(30);
    // 旧键名仍可读，保证老配置升级后不停留变成 0。
    expect(validateConfig({ media_wait_per_question_seconds: 45 }).question_dwell_seconds).toBe(45);
    // 拖动进度条功能已删除，配置中不再保留该字段。
    expect('seek_media_to_end' in config).toBe(false);
    // 失败弹窗退出功能已取消，配置中不再保留该字段。
    expect('alert_on_failure' in config).toBe(false);
  });
});
