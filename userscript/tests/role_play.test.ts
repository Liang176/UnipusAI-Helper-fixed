// 角色扮演（Role-play）回归测试。
//
// 平台把这一题拆成两屏：
//   1. Step 1 / Choose a role —— 只有 A、B 两个圆钮，没有任何录音控件；
//   2. Step 2 / Start role-play —— 一排图标 + Score 列表 `A 台词` / `B 台词`。
// 旧实现只认 `.role-play-wrapper` + `.role-reply .record-seat`，停在 Step 1 时
// 一律「录音题未完成（failed）」。这里锁住「先选角、只念本人台词」两条行为。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';

import { QuestionType } from '../src/types/models';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import { solveRecordQuestion, solveRolePlay } from '../src/solvers/speakingSolvers';
import { DEFAULT_CONFIG } from '../src/core/config';
import {
  chooseRole,
  needsRoleChoice,
  roleChoicesOf,
  rolePlayLinesOf,
  rolePlayRecordEntryOf,
  rolePlayRootOf,
  rolePlayTargetsOf,
  selectedRoleOf,
} from '../src/core/rolePlayDom';

function createWindow(html: string): { win: Window & typeof globalThis; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/pc.html#/course-v2:abc/courseware/unit1/task1',
  });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

function fakeClock(start = 0): { now: () => number; sleepFn: (ms: number) => Promise<void> } {
  let time = start;
  return {
    now: () => time,
    sleepFn: async (ms: number) => {
      time += ms;
      await Promise.resolve();
    },
  };
}

function fakeVirtualMic(): Record<string, unknown> {
  const mic = {
    armed: false,
    decodeCalls: 0,
    queued: [] as unknown[],
    loadAudioBytes: async () => ({ ok: true, dur: 1.2, srcDur: 1.2 }),
    arm(flag: boolean) {
      mic.armed = flag;
      return { armed: flag };
    },
    ctxOf: () => ({
      decodeAudioData: (_buffer: ArrayBuffer, ok: (value: unknown) => void) => {
        mic.decodeCalls += 1;
        ok({ duration: 1 });
      },
    }),
    pushRolePlayBuffers: (buffers: unknown[]) => {
      mic.queued.push(...buffers);
    },
    clearRolePlayQueue: () => {
      mic.queued.length = 0;
    },
    getState: () => ({ armed: mic.armed, calls: 0, dur: 0, srcDur: 0, pad: 0, maxDur: 0, queued: 0 }),
  };
  return mic;
}

// --------------------------------------------------------------------------- //
// 页面骨架
// --------------------------------------------------------------------------- //

function stepOnePage(): string {
  return `
    <div class="layoutBody-container">
      <div class="role-play-panel">
        <div class="component-htmlview">Step 1 . Choose a role</div>
        <div class="role-list">
          <div class="role-item">
            <div class="avatar">A</div>
            <label><input type="radio" name="role" value="A"> A</label>
          </div>
          <div class="role-item">
            <div class="avatar">B</div>
            <label><input type="radio" name="role" value="B"> B</label>
          </div>
        </div>
      </div>
    </div>
  `;
}

const LINES: Array<[string, string]> = [
  ['A', "Did you go to John's birthday party last night?"],
  ['B', 'Yes, I did. It was great!'],
  ['A', 'How many people were there?'],
  ['B', 'Oh, a lot of people. They were all very interesting.'],
  ['A', 'That sounds nice! What time did the party start?'],
  ['B', 'It started at about seven oclock. I stayed till midnight.'],
  ['A', 'Sounds like you had a good time. Are you feeling tired now?'],
  ['B', 'Not really. I slept very well last night, so I am not tired.'],
];

function stepTwoPage(scoreFor: 'A' | 'B' | null = null): string {
  const rows = LINES.map(
    ([role, text]) =>
      `<div class="list-item-review"><span class="role">${role}</span> ${text}${
        scoreFor === role ? '<span class="score">92</span>' : ''
      }</div>`,
  ).join('');
  return `
    <div class="layoutBody-container">
      <div class="role-play-wrapper">
        <div class="component-htmlview">Step 1. Choose a role: A</div>
        <div class="role-play-bar">
          Step 2. Start role-play:
          <button class="icon-audio" aria-label="listen"></button>
          <button class="record-icon button-record" aria-label="record"></button>
        </div>
        <div class="role-reply">${rows}</div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------- //
// DOM 识别
// --------------------------------------------------------------------------- //

describe('角色扮演 DOM 识别', () => {
  it('Step 1 能找到 A/B 两个角色，且识别为「需要选角」', () => {
    const { win, doc } = createWindow(stepOnePage());
    const root = rolePlayRootOf(doc.body);
    expect(root).not.toBeNull();
    expect(needsRoleChoice(root as Element, win)).toBe(true);
    expect(roleChoicesOf(root as Element, win).map((item) => item.role)).toEqual(['A', 'B']);
    // Step 1 没有任何录音入口
    expect(rolePlayRecordEntryOf(root as Element, win)).toBeNull();
  });

  it('选角色会真的点到 radio，选完读得回角色名', () => {
    const { win, doc } = createWindow(stepOnePage());
    const root = rolePlayRootOf(doc.body) as Element;
    const picked = chooseRole(root, 'A', win);
    expect(picked?.role).toBe('A');
    const checked = doc.querySelector('input[type="radio"]:checked') as HTMLInputElement | null;
    expect(checked?.value).toBe('A');
    expect(selectedRoleOf(root)).toBe('A');
    // 已选就不再重复点
    expect(needsRoleChoice(root, win)).toBe(false);
  });

  it('Step 2 的 Score 列表按行首字母拆出角色', () => {
    const { win, doc } = createWindow(stepTwoPage());
    const root = rolePlayRootOf(doc.body) as Element;
    const lines = rolePlayLinesOf(root, win);
    expect(lines).toHaveLength(8);
    expect(lines.map((line) => line.role)).toEqual(['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B']);
    expect(lines[0].text).toBe("Did you go to John's birthday party last night?");
  });

  it('只取本人角色的台词：A 4 句、B 4 句，互不串台', () => {
    const { win, doc } = createWindow(stepTwoPage());
    const root = rolePlayRootOf(doc.body) as Element;
    const a = rolePlayTargetsOf(root, 'A', win);
    const b = rolePlayTargetsOf(root, 'B', win);
    expect(a.map((line) => line.role)).toEqual(['A', 'A', 'A', 'A']);
    expect(b.map((line) => line.role)).toEqual(['B', 'B', 'B', 'B']);
    expect(a[0].text).toContain('birthday party');
    expect(b[0].text).toContain('Yes, I did');
  });

  it('Step 2 的录音入口优先取录音按钮，不取试听图标', () => {
    const { win, doc } = createWindow(stepTwoPage());
    const root = rolePlayRootOf(doc.body) as Element;
    const entry = rolePlayRecordEntryOf(root, win);
    expect(entry?.getAttribute('aria-label')).toBe('record');
  });
});

// --------------------------------------------------------------------------- //
// 解析 + 作答
// --------------------------------------------------------------------------- //

describe('角色扮演解析与作答', () => {
  it('Step 1 解析成 RECORD（role_play），不会退化成 A/B 单选题', () => {
    const { win, doc } = createWindow(stepOnePage());
    const questions = new V2QuestionParser({ win }).parseAll(doc);
    expect(questions).toHaveLength(1);
    expect(questions[0].q_type).toBe(QuestionType.RECORD);
  });

  it('Step 2 解析出的条目带角色标记', () => {
    const { win, doc } = createWindow(stepTwoPage());
    const questions = new V2QuestionParser({ win }).parseAll(doc);
    expect(questions).toHaveLength(1);
    const items = questions[0].record_items ?? [];
    expect(items).toHaveLength(8);
    expect(items.map((item) => item.role)).toEqual(['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B']);
    expect(items.every((item) => item.role_play === true)).toBe(true);
    // 台词由页面给定，绝不让 AI 另写稿
    expect(questions[0].needs_speech_script).toBe(false);
  });

  it('没有原声时用 TTS 只念本人 4 句，评分出齐后返回 true', async () => {
    const { win, doc } = createWindow(stepTwoPage());
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic();
    const clock = fakeClock();
    const synthesizer = {
      synthesize: vi.fn(async (_text: string) => new ArrayBuffer(8)),
    };
    // 前 3 秒模拟平台评分还没出，之后给 A 的每一行打分
    const sleepFn = async (ms: number): Promise<void> => {
      await clock.sleepFn(ms);
      if (clock.now() < 3000) return;
      for (const row of Array.from(doc.querySelectorAll('.list-item-review'))) {
        if (!row.textContent?.startsWith('A ')) continue;
        if (row.querySelector('.score')) continue;
        const score = doc.createElement('span');
        score.className = 'score';
        score.textContent = '93';
        row.appendChild(score);
      }
    };

    const ok = await solveRolePlay(
      { number: 0, text: '', q_type: 'RECORD', element: doc.body },
      {
        win,
        doc,
        config: { ...DEFAULT_CONFIG, role_play_prefer_role: 'A' },
        log: () => undefined,
        now: clock.now,
        sleepFn,
        synthesizer: synthesizer as never,
      },
    );

    expect(ok).toBe(true);
    // 8 行台词里只念 A 的 4 句（不是 8 句，也不是把 B 的台词一起念）
    expect(synthesizer.synthesize).toHaveBeenCalledTimes(4);
    const texts = synthesizer.synthesize.mock.calls.map((call) => String(call[0]));
    expect(texts[0]).toContain('birthday party');
    expect(texts.some((text) => text.includes('Yes, I did'))).toBe(false);
  });

  it('预选角色 B 时念 B 的台词', async () => {
    const { win, doc } = createWindow(stepTwoPage());
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic();
    const clock = fakeClock();
    const synthesizer = { synthesize: vi.fn(async (_text: string) => new ArrayBuffer(8)) };
    const sleepFn = async (ms: number): Promise<void> => {
      await clock.sleepFn(ms);
      if (clock.now() < 3000) return;
      for (const row of Array.from(doc.querySelectorAll('.list-item-review'))) {
        if (!row.textContent?.startsWith('B ')) continue;
        if (row.querySelector('.score')) continue;
        const score = doc.createElement('span');
        score.className = 'score';
        score.textContent = '90';
        row.appendChild(score);
      }
    };

    // 页面已经选好 B（Step 2 只留一行说明文字），脚本必须跟着页面走，而不是硬套配置里的 A。
    const roleHint = doc.querySelector('.component-htmlview');
    if (roleHint) roleHint.textContent = 'Step 1. Choose a role: B';
    const root = rolePlayRootOf(doc.body) as Element;

    const ok = await solveRecordQuestion(
      { number: 0, text: '', q_type: 'RECORD', element: root },
      {
        win,
        doc,
        config: { ...DEFAULT_CONFIG, role_play_prefer_role: 'B' },
        log: () => undefined,
        now: clock.now,
        sleepFn,
        synthesizer: synthesizer as never,
      },
    );

    expect(ok).toBe('done');
    const texts = synthesizer.synthesize.mock.calls.map((call) => String(call[0]));
    expect(texts.length).toBe(4);
    expect(texts[0]).toContain('Yes, I did');
    expect(texts.some((text) => text.includes('birthday party'))).toBe(false);
  });
});
