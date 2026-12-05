// 录音评分门禁（提交前自检 → 未达标重录 → 复检 → 拦住提交）回归测试。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { DEFAULT_CONFIG } from '../src/core/config';
import {
  clearRecordMarks,
  markRecordRow,
  readRecordScore,
  recordGateReport,
  recordRowsOf,
  showRecordGateNotice,
  GATE_NOTICE_ID,
} from '../src/core/recordScores';
import { TaskOrchestrator } from '../src/solvers/orchestrator';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import { QuestionType, type UserConfig } from '../src/types/models';

function createWindow(html: string): { win: Window & typeof globalThis; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/pc.html#/course-v2:abc/courseware/unit1/task1',
  });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

function fakeClock(start = 0): {
  now: () => number;
  sleepFn: (ms: number) => Promise<void>;
} {
  let time = start;
  return {
    now: () => time,
    sleepFn: async (ms: number) => {
      time += ms;
      await Promise.resolve();
    },
  };
}

function fakeVirtualMic(dur = 1.2): Record<string, unknown> {
  const mic = {
    armed: false,
    loadAudioBytes: async () => ({ ok: true, dur, srcDur: dur }),
    arm(flag: boolean) {
      mic.armed = flag;
      return { armed: flag, hasBuffer: true, calls: 0, dur, srcDur: dur, pad: 0, maxDur: 0, queued: 0 };
    },
    ctxOf: () => ({ decodeAudioData: () => null }),
    pushRolePlayBuffers: () => undefined,
    clearRolePlayQueue: () => undefined,
    getState: () => ({ armed: mic.armed, calls: 0, dur, srcDur: dur, pad: 0, maxDur: 0, queued: 0 }),
  };
  return mic;
}

const ROW_BUTTON = `<button class="record-icon button-record"><svg><rect fill="currentColor"></rect></svg></button>`;

/** 两条朗读 + 页面提交按钮；分数由测试决定。 */
function pageWithScores(scores: Array<number | null>): string {
  const rows = scores
    .map((score, index) => {
      const scoreLine =
        score === null
          ? ''
          : `<div class="score-bold">准确度：${score} 流利度：${score} 完整度：100</div>`;
      return `
        <div class="read-aloud-item" data-row="${index + 1}">
          <div class="component-htmlview">expression ${index + 1}</div>
          <div class="ucomp-recorder">${ROW_BUTTON}
            <div class="audio-replay"></div>
          </div>
          ${scoreLine}
        </div>`;
    })
    .join('');
  return `
    <div class="layout-direction-container">
      <div class="component-htmlview">Directions: Listen to the following expressions, and read them aloud.</div>
    </div>
    <div class="layoutBody-container">${rows}<button class="submit-btn">提交</button></div>
  `;
}

/**
 * 单选题（会真正走提交）+ 旁路录音条目（解析器不处理、评分门禁会扫描）。
 * 用来验证「有未达标录音时，原本会提交的页面不会提交」。
 */
function pageWithChoiceAndScores(scores: Array<number>): string {
  const rows = scores
    .map(
      (score, index) => `
        <div class="read-aloud-item" data-row="${index + 1}">
          <div class="component-htmlview">expression ${index + 1}</div>
          <div class="ucomp-recorder">${ROW_BUTTON}<div class="audio-replay"></div></div>
          <div class="score-bold">准确度：${score} 流利度：${score} 完整度：100</div>
        </div>`,
    )
    .join('');
  return `
    <div class="layout-direction-container"><div class="component-htmlview">Choose the best answer.</div></div>
    <div class="layoutBody-container">
      <div class="question-common-abs-choice">
        <div class="option"><span class="caption">A</span><div class="content">One</div></div>
        <div class="option"><span class="caption">B</span><div class="content">Two</div></div>
      </div>
    </div>
    <div id="rec-area">${rows}</div>
    <button class="submit-btn">提交</button>
  `;
}

/** 点第二下（停止录音）时补一个「已上传」音频，让录音流程判定为完成。 */
function wireUploads(doc: Document): void {
  for (const [index, button] of [...doc.querySelectorAll('.button-record')].entries()) {
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
      if (clicks % 2 !== 0) return;
      const audio = doc.createElement('audio');
      audio.setAttribute('src', `https://cdn/uploaded-${index}.mp3`);
      (button.closest('.audio-replay') ?? button.closest('.ucomp-recorder'))!.appendChild(audio);
    });
  }
}

function setRowScore(doc: Document, rowIndex: number, score: number): void {
  const row = doc.querySelector(`[data-row="${rowIndex}"]`)!;
  let line = row.querySelector('.score-bold');
  if (!line) {
    line = doc.createElement('div');
    line.className = 'score-bold';
    row.appendChild(line);
  }
  line.textContent = `准确度：${score} 流利度：${score} 完整度：100`;
}

const AI_STUB = { enabled: true, ask: async (): Promise<string> => 'A' };
const STUB_SYNTH = { synthesize: async (): Promise<ArrayBuffer> => new Uint8Array([1, 2, 3]).buffer };

function orchestrator(
  win: Window & typeof globalThis,
  config: Partial<UserConfig>,
  extra: Record<string, unknown> = {},
): TaskOrchestrator {
  return new TaskOrchestrator({
    config: { ...DEFAULT_CONFIG, ...config },
    win,
    aiClient: null,
    answerProvider: null,
    ...extra,
  });
}

// --------------------------------------------------------------------------- //
// 评分读取与报告
// --------------------------------------------------------------------------- //

describe('录音评分读取', () => {
  it('读「准确度：93」与 .score_layout 两种形态', () => {
    const { doc } = createWindow(`
      <div id="a">准确度：93 流利度：92 完整度：100</div>
      <div id="b"><div class="score_layout">85</div></div>
      <div id="c">还没有评分</div>
    `);
    expect(readRecordScore(doc.getElementById('a'))).toBe(93);
    expect(readRecordScore(doc.getElementById('b'))).toBe(85);
    expect(readRecordScore(doc.getElementById('c'))).toBeNull();
  });

  it('报告区分达标 / 未达标 / 未评分，只有「读到分数且低于线」才拦', () => {
    const { doc } = createWindow(pageWithScores([95, 62, null]));
    const report = recordGateReport(doc.body, 80);
    expect(report.rows).toHaveLength(3);
    expect(report.passed.map((row) => row.index)).toEqual([1]);
    expect(report.failed.map((row) => [row.index, row.score])).toEqual([[2, 62]]);
    expect(report.unknown.map((row) => row.index)).toEqual([3]);
    expect(report.allPassed).toBe(false);
    expect(report.summary).toContain('达标 1');
  });

  it('全部达标（含未评分）时不拦提交', () => {
    const { doc } = createWindow(pageWithScores([95, 88, null]));
    expect(recordGateReport(doc.body, 80).allPassed).toBe(true);
  });

  it('recordRowsOf 逐条识别，不把多条并成一条', () => {
    const { doc } = createWindow(pageWithScores([95, 88]));
    expect(recordRowsOf(doc.body).length).toBe(2);
  });
});

// --------------------------------------------------------------------------- //
// 标记与提示
// --------------------------------------------------------------------------- //

describe('未通过条目的标记与提示', () => {
  it('高亮行并挂角标，通过后可清除', () => {
    const { doc } = createWindow(pageWithScores([62]));
    const row = doc.querySelector('[data-row="1"]')!;
    markRecordRow(row, '62 分 · 需 ≥80');
    expect(row.querySelector('.unipus-record-gate-badge')?.textContent).toContain('62 分');
    expect((row as HTMLElement).style.outline).toContain('2px solid');
    clearRecordMarks(doc.body);
    expect(row.querySelector('.unipus-record-gate-badge')).toBeNull();
    expect((row as HTMLElement).style.outline).toBe('none');
  });

  it('右下角提示卡片列出未通过条目并可「本次跳过」', () => {
    const { doc } = createWindow(pageWithScores([95, 62]));
    const report = recordGateReport(doc.body, 80);
    showRecordGateNotice(doc, { threshold: 80, failed: report.failed, phase: 'blocked' });
    const notice = doc.getElementById(GATE_NOTICE_ID)!;
    expect(notice.textContent).toContain('录音评分未达标');
    expect(notice.textContent).toContain('第 2 条');
    notice.querySelector<HTMLButtonElement>('[data-unipus-gate="skip"]')!.click();
    expect(doc.documentElement.dataset.unipusRecordGateSkip).toBe('1');
  });
});

// --------------------------------------------------------------------------- //
// 提交拦截
// --------------------------------------------------------------------------- //

describe('提交拦截', () => {
  it('有未达标录音时不点提交，任务保留为未完成', async () => {
    const { win, doc } = createWindow(pageWithChoiceAndScores([95, 62]));
    let submits = 0;
    doc.querySelector('.submit-btn')!.addEventListener('click', () => {
      submits += 1;
    });
    const clock = fakeClock();
    const result = await orchestrator(
      win,
      {
        record_pass_score: 80,
        record_gate_rounds: 0,
        record_gate_wait_ms: 5000,
        review_check_enabled: false,
      },
      { now: clock.now, sleepFn: clock.sleepFn, synthesizer: STUB_SYNTH, aiClient: AI_STUB },
    ).solveV2Task({ doc, win, readyTimeoutMs: 0, submitTimeoutMs: 200 });

    expect(result.outcome).toBe('error');
    expect(result.reason).toContain('录音评分未达标');
    expect(submits).toBe(0);
  });

  it('等待期间手动重录达标后放行提交', async () => {
    const { win, doc } = createWindow(pageWithChoiceAndScores([95, 62]));
    let submits = 0;
    doc.querySelector('.submit-btn')!.addEventListener('click', () => {
      submits += 1;
    });
    const clock = fakeClock();
    let polls = 0;
    const sleepFn = async (ms: number): Promise<void> => {
      await clock.sleepFn(ms);
      polls += 1;
      // 用户手动重录后的第二次复检读到 91 分
      if (polls === 2) setRowScore(doc, 2, 91);
    };
    const result = await orchestrator(
      win,
      {
        record_pass_score: 80,
        record_gate_rounds: 0,
        record_gate_wait_ms: 20000,
        review_check_enabled: false,
      },
      { now: clock.now, sleepFn, synthesizer: STUB_SYNTH, aiClient: AI_STUB },
    ).solveV2Task({ doc, win, readyTimeoutMs: 0, submitTimeoutMs: 200 });

    // 提交已放行（平台是否确认由 waitForSubmitComplete 决定，这里只关心有没有点提交）
    expect(submits).toBeGreaterThan(0);
    expect(result.reason ?? '').not.toContain('录音评分未达标');
  });

  it('全部达标时直接提交，不弹提示', async () => {
    const { win, doc } = createWindow(pageWithChoiceAndScores([95, 88]));
    let submits = 0;
    doc.querySelector('.submit-btn')!.addEventListener('click', () => {
      submits += 1;
    });
    const clock = fakeClock();
    const result = await orchestrator(
      win,
      { record_pass_score: 80, review_check_enabled: false },
      { now: clock.now, sleepFn: clock.sleepFn, synthesizer: STUB_SYNTH, aiClient: AI_STUB },
    ).solveV2Task({ doc, win, readyTimeoutMs: 0, submitTimeoutMs: 200 });

    expect(submits).toBe(1);
    expect(doc.getElementById(GATE_NOTICE_ID)).toBeNull();
    expect(result.reason ?? '').not.toContain('录音评分未达标');
  });

  it('关闭门禁时不做检测', async () => {
    const { win, doc } = createWindow(pageWithChoiceAndScores([95, 62]));
    let submits = 0;
    doc.querySelector('.submit-btn')!.addEventListener('click', () => {
      submits += 1;
    });
    const clock = fakeClock();
    await orchestrator(
      win,
      { record_score_gate: false, review_check_enabled: false },
      { now: clock.now, sleepFn: clock.sleepFn, synthesizer: STUB_SYNTH, aiClient: AI_STUB },
    ).solveV2Task({ doc, win, readyTimeoutMs: 0, submitTimeoutMs: 200 });

    expect(submits).toBe(1);
  });
});

// --------------------------------------------------------------------------- //
// 自动重录
// --------------------------------------------------------------------------- //

describe('自动重录', () => {
  it('未达标条目重录后达标则放行，达标条目不再重录', async () => {
    const { win, doc } = createWindow(pageWithScores([95, 62]));
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic();
    wireUploads(doc);
    // 第 1 条 95 分不该被重录：记录它的点击次数
    let row1Clicks = 0;
    doc
      .querySelector('[data-row="1"] .button-record')!
      .addEventListener('click', () => {
        row1Clicks += 1;
      });
    // 第 2 条重录完成后平台给出 89 分
    let row2Clicks = 0;
    doc
      .querySelector('[data-row="2"] .button-record')!
      .addEventListener('click', () => {
        row2Clicks += 1;
        if (row2Clicks === 4) setRowScore(doc, 2, 89);
      });
    const clock = fakeClock();
    const result = await orchestrator(
      win,
      {
        record_pass_score: 80,
        record_gate_rounds: 2,
        record_gate_wait_ms: 5000,
        review_check_enabled: false,
      },
      { now: clock.now, sleepFn: clock.sleepFn, synthesizer: STUB_SYNTH },
    ).solveV2Task({ doc, win, readyTimeoutMs: 0 });

    expect(result.reason ?? '').not.toContain('录音评分未达标');
    expect(result.outcome).toBe('done');
    // 第 2 条被重录（≥4 次点击 = 两轮 start/stop），且分数已更新为 89
    expect(row2Clicks).toBeGreaterThanOrEqual(4);
    expect(doc.querySelector('[data-row="2"] .score-bold')!.textContent).toContain('89');
    // 第 1 条全程未点击
    expect(row1Clicks).toBe(0);
  });

  it('解析结果仍是 RECORD，且行序与页面一致', () => {
    const { win, doc } = createWindow(pageWithScores([95, 62]));
    const question = new V2QuestionParser({ win }).parseAll(doc)[0];
    expect(question.q_type).toBe(QuestionType.RECORD);
    expect(question.record_items?.map((item) => item.scored)).toEqual([true, true]);
  });
});
