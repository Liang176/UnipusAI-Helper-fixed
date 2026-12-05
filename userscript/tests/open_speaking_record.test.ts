// 自由口语（Open speaking / 个人口头表达）回归测试。
// 现场：12-05 12:15 的快照 —— `Complete the following task and record your answer.`
// + 一段要回答的问题 + 录音按钮；旧版把「02:00 点击按钮，结束录音」当成台词送去 TTS。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';

import { QuestionType, type Question } from '../src/types/models';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import { solveRecordQuestion } from '../src/solvers/speakingSolvers';
import { DEFAULT_CONFIG } from '../src/core/config';
import {
  isRecordControlText,
  recordGateReport,
  recordRowOf,
} from '../src/core/recordScores';
import {
  SpeechSynthesizer,
  YOUDAO_FANYI_URL,
  YOUDAO_TTS_URL,
  youdaoIsChinese,
  type SpeechTransport,
} from '../src/api/speechApi';

const QUESTION =
  'If you choose tea as a gift to an international student, how would you introduce it to him / her? ' +
  'Please explain to the student why tea is one of the symbols of Chinese culture, taking into account ' +
  'its historical and cultural significance, etc.';

const RECORD_BUTTON = `<span class="record-icon button-record" style="display: flex;"><svg><rect fill="currentColor"></rect></svg></span>`;

/** 12-05 12:15:53 快照的 DOM 结构（保留全部相关类名）。 */
function openSpeakingPage(): string {
  return `
    <div class="layout-container">
      <div class="layout-direction-container">
        <div class="abs-direction"><span class="title">Directions:</span>
          <div class="component-htmlview content"><p>Complete the following task and record your answer.</p></div>
        </div>
      </div>
      <div class="layout-divider"></div>
      <div class="layoutBody-container has-reply">
        <div class="layout-reply-container full">
          <div class="question-common-abs-reply">
            <div class="question-abs-question">
              <div class="p-oral-personal-state">
                <div class="oral-personal-state-wrapper">
                  <div class="oral-personal-state-oral-container">
                    <div class="oral-personal-state-sentence-container">
                      <span class="p-oral-personal-state-score_layout"><span class="score_layout score-color-theme"></span></span>
                      <div class="component-htmlview"><p>${QUESTION}</p></div>
                    </div>
                    <div class="oral-personal-state__reply">
                      <div class="record-button-group">
                        <div class="record-count-down"><div class="count-down-clock"><span class="count-down-time">02:00</span></div></div>
                        <div class="record-button-wrap"><div class="ucomp-recorder">${RECORD_BUTTON}</div></div>
                        <span class="record-tips">点击按钮，结束录音</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function createWindow(html: string): { win: Window & typeof globalThis; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/pc.html#/course-v2:abc/courseware/unit1/task1',
  });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

function fakeClock(): { now: () => number; sleepFn: (ms: number) => Promise<void> } {
  let time = 0;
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

/** 偶数次点击（停止录音）时补一个「已上传」音频。 */
function wireUploads(doc: Document): void {
  for (const button of doc.querySelectorAll('.button-record')) {
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
      if (clicks % 2 !== 0) return;
      const audio = doc.createElement('audio');
      audio.setAttribute('src', 'https://cdn/uploaded-open-speaking.mp3');
      button.closest('.record-button-group')!.appendChild(audio);
    });
  }
}

// --------------------------------------------------------------------------- //
// 控件提示识别
// --------------------------------------------------------------------------- //

describe('录音控件提示识别', () => {
  it('倒计时与录音按钮文案不算内容', () => {
    expect(isRecordControlText('02:00 点击按钮，结束录音')).toBe(true);
    expect(isRecordControlText('01:30')).toBe(true);
    expect(isRecordControlText('点击按钮，开始录音')).toBe(true);
    expect(isRecordControlText('tea ceremony')).toBe(false);
    expect(isRecordControlText('准确度：93 流利度：92')).toBe(true);
  });

  it('行边界越过控件提示，落到带题目的那一层', () => {
    const { doc } = createWindow(openSpeakingPage());
    const button = doc.querySelector('.button-record')!;
    const row = recordRowOf(button);
    expect(row.className).toMatch(/oral-personal-state/);
    expect(row.textContent).toContain('how would you introduce it');
    expect(row.textContent).toContain('点击按钮，结束录音');
  });
});

// --------------------------------------------------------------------------- //
// 解析
// --------------------------------------------------------------------------- //

describe('自由口语解析', () => {
  it('题目进 prompt，不进朗读稿；并要求 AI 写稿', () => {
    const { win, doc } = createWindow(openSpeakingPage());
    const questions = new V2QuestionParser({ win }).parseAll(doc);
    expect(questions).toHaveLength(1);
    const question = questions[0];
    expect(question.q_type).toBe(QuestionType.RECORD);
    const items = question.record_items ?? [];
    expect(items).toHaveLength(1);
    // 关键：文本必须是空的，否则会被 TTS 念成「02:00 点击按钮，结束录音」
    expect(items[0].text).toBe('');
    expect(items[0].url ?? '').toBe('');
    expect(question.needs_speech_script).toBe(true);
    expect(question.text).toContain('how would you introduce it');
    expect(question.text).not.toContain('点击按钮');
    expect(items[0].prompt ?? '').toContain('how would you introduce it');
  });

  it('评分门禁：没有分数 → 不拦提交', () => {
    const { doc } = createWindow(openSpeakingPage());
    const report = recordGateReport(doc.body, 80, null);
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0].score).toBeNull();
    expect(report.failed).toHaveLength(0);
    expect(report.allPassed).toBe(true);
  });
});

// --------------------------------------------------------------------------- //
// 作答
// --------------------------------------------------------------------------- //

describe('自由口语作答', () => {
  const SCRIPT =
    'Tea is far more than a drink in China. It carries thousands of years of history and etiquette, ' +
    'and it stands for harmony, respect and calm.';

  it('用 AI 写稿 + TTS 朗读，绝不朗读倒计时与按钮文案', async () => {
    const { win, doc } = createWindow(openSpeakingPage());
    const question = new V2QuestionParser({ win }).parseAll(doc)[0] as Question;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);
    wireUploads(doc);

    const ask = vi.fn(async (_prompt: string) => SCRIPT);
    const synthesize = vi.fn(async (_text: string) => new Uint8Array(600).buffer);
    const clock = fakeClock();
    const outcome = await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG, record_pass_score: 80 },
      aiClient: { enabled: true, ask } as never,
      synthesizer: { synthesize },
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 3000,
      fetchAudio: async () => null,
    });

    expect(outcome).toBe('done');
    expect(ask).toHaveBeenCalledTimes(1);
    // AI 看到的题干是真题目，不是计时器
    expect(String(ask.mock.calls[0][0])).toContain('how would you introduce it');
    expect(String(ask.mock.calls[0][0])).not.toContain('点击按钮');
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesize.mock.calls[0][0]).toBe(SCRIPT);
    expect(synthesize.mock.calls[0][0]).not.toContain('02:00');
  });

  it('解析结果里若仍带着控件文案，作答器也拦住不让 TTS 念', async () => {
    const { win, doc } = createWindow(openSpeakingPage());
    const root = doc.querySelector('.layoutBody-container') as Element;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);
    wireUploads(doc);
    const question = {
      number: 1,
      q_type: QuestionType.RECORD,
      text: QUESTION,
      element: root,
      blank_count: 1,
      needs_speech_script: false,
      record_items: [{ text: '02:00 点击按钮，结束录音', row_index: 0 }],
    } as unknown as Question;

    const ask = vi.fn(async (_prompt: string) => SCRIPT);
    const synthesize = vi.fn(async (_text: string) => new Uint8Array(600).buffer);
    const logs: string[] = [];
    const clock = fakeClock();
    const outcome = await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG },
      aiClient: { enabled: true, ask } as never,
      synthesizer: { synthesize },
      log: (message: string) => logs.push(message),
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 3000,
      fetchAudio: async () => null,
    });

    expect(outcome).toBe('done');
    expect(synthesize.mock.calls[0][0]).toBe(SCRIPT);
    expect(logs.join('\n')).toContain('只有录音按钮提示');
  });
});

// --------------------------------------------------------------------------- //
// 有道发音健壮性
// --------------------------------------------------------------------------- //

describe('有道发音', () => {
  function transportOf(
    handler: (url: string, index: number) => { status: number; response: ArrayBuffer | null },
  ): { transport: SpeechTransport; urls: string[] } {
    const urls: string[] = [];
    return {
      urls,
      transport: async (request) => {
        urls.push(request.url);
        const result = handler(request.url, urls.length - 1);
        return { status: result.status, text: '', response: result.response } as never;
      },
    };
  }

  it('中文走 le=zh，英文仍用 type=2', async () => {
    expect(youdaoIsChinese('点击按钮，结束录音')).toBe(true);
    expect(youdaoIsChinese('tea ceremony')).toBe(false);
    const ok = () => ({ status: 200, response: new Uint8Array(600).buffer });
    const { transport, urls } = transportOf(ok);
    const synth = new SpeechSynthesizer({ tts_engine: 'youdao' }, { transport });
    await synth.synthesize('点击按钮');
    await synth.synthesize('tea ceremony');
    expect(urls[0]).toBe(`${YOUDAO_TTS_URL}?audio=${encodeURIComponent('点击按钮')}&le=zh`);
    expect(urls[1]).toBe(`${YOUDAO_TTS_URL}?audio=tea%20ceremony&type=2`);
  });

  it('主接口 500 时自动换备用接口，仍能拿到音频', async () => {
    const { transport, urls } = transportOf((_url, index) =>
      index === 0
        ? { status: 500, response: null }
        : { status: 200, response: new Uint8Array(600).buffer },
    );
    const synth = new SpeechSynthesizer({ tts_engine: 'youdao' }, { transport });
    const buffer = await synth.synthesize('tea ceremony');
    expect(buffer).not.toBeNull();
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain(YOUDAO_FANYI_URL);
  });

  it('三个接口都失败时返回 null，不抛异常', async () => {
    const { transport, urls } = transportOf(() => ({ status: 500, response: null }));
    const synth = new SpeechSynthesizer({ tts_engine: 'youdao' }, { transport });
    await expect(synth.synthesize('tea ceremony')).resolves.toBeNull();
    expect(urls).toHaveLength(3);
  });
});

// --------------------------------------------------------------------------- //
// 百度免密钥发音（整句可用；有道只能念单词）
// --------------------------------------------------------------------------- //

describe('百度发音', () => {
  const audio = (bytes = 600): ArrayBuffer => new Uint8Array(bytes).buffer;

  function transportOf(
    handler: (url: string, index: number) => { status: number; response: ArrayBuffer | null },
  ): { transport: SpeechTransport; urls: string[] } {
    const urls: string[] = [];
    return {
      urls,
      transport: async (request) => {
        urls.push(request.url);
        const result = handler(request.url, urls.length - 1);
        return { status: result.status, text: '', response: result.response } as never;
      },
    };
  }

  it('整句走 gettts，URL 带 lan=en 与 spd', async () => {
    const { transport, urls } = transportOf(() => ({ status: 200, response: audio() }));
    const synth = new SpeechSynthesizer({ tts_engine: 'baidu' }, { transport, chunkGapMs: 0 });
    const buffer = await synth.synthesize('Tea stands for harmony and respect.');
    expect(buffer).not.toBeNull();
    expect(urls[0]).toContain('fanyi.baidu.com/gettts');
    expect(urls[0]).toContain('lan=en');
    expect(urls[0]).toContain('spd=3');
  });

  it('中文走 lan=zh', async () => {
    const { transport, urls } = transportOf(() => ({ status: 200, response: audio() }));
    const synth = new SpeechSynthesizer({ tts_engine: 'baidu' }, { transport, chunkGapMs: 0 });
    await synth.synthesize('茶在中国远不止是一种饮品。');
    expect(urls[0]).toContain('lan=zh');
  });

  it('长稿分片请求后拼接，且不会把整段塞进一个请求', async () => {
    const { transport, urls } = transportOf(() => ({ status: 200, response: audio() }));
    const synth = new SpeechSynthesizer({ tts_engine: 'baidu' }, { transport, chunkGapMs: 0 });
    const long = `${'Tea carries thousands of years of history and etiquette. '.repeat(8)}`.trim();
    const buffer = await synth.synthesize(long);
    expect(urls.length).toBeGreaterThan(1);
    expect(buffer?.byteLength).toBe(600 * urls.length);
    for (const url of urls) {
      const text = decodeURIComponent(/text=([^&]*)/.exec(url)?.[1] ?? '');
      expect(text.length).toBeLessThanOrEqual(300);
    }
  });

  it('首次返回 0 字节（限速）时自动重试成功', async () => {
    let calls = 0;
    const { transport, urls } = transportOf(() => {
      calls += 1;
      return calls === 1 ? { status: 200, response: new ArrayBuffer(0) } : { status: 200, response: audio() };
    });
    const synth = new SpeechSynthesizer({ tts_engine: 'baidu' }, { transport, chunkGapMs: 0 });
    const buffer = await synth.synthesize('Tea stands for harmony.');
    expect(buffer).not.toBeNull();
    expect(urls).toHaveLength(2);
  });

  it('百度失败且有道能念时兜底成功', async () => {
    const { transport, urls } = transportOf((url) =>
      url.includes('gettts')
        ? { status: 200, response: new ArrayBuffer(0) }
        : { status: 200, response: audio() },
    );
    const synth = new SpeechSynthesizer(
      { tts_engine: 'baidu', tts_auto_youdao: true },
      { transport, chunkGapMs: 0 },
    );
    const buffer = await synth.synthesize('tea ceremony');
    expect(buffer).not.toBeNull();
    expect(urls.some((url) => url.includes('dictvoice'))).toBe(true);
  });
});

// --------------------------------------------------------------------------- //
// 口语稿复用（避免同一题重复请求 AI）
// --------------------------------------------------------------------------- //

describe('口语稿复用', () => {
  const SCRIPT = 'Tea carries centuries of stories. Let me tell you about it.';

  it('题上已有 speech_script 时不再调用 AI', async () => {
    const { win, doc } = createWindow(openSpeakingPage());
    const question = new V2QuestionParser({ win }).parseAll(doc)[0] as Question;
    question.speech_script = SCRIPT;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);
    wireUploads(doc);

    const ask = vi.fn(async (_prompt: string) => 'should not be used');
    const synthesize = vi.fn(async (_text: string) => new Uint8Array(600).buffer);
    const clock = fakeClock();
    const outcome = await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG },
      aiClient: { enabled: true, ask } as never,
      synthesizer: { synthesize },
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 3000,
      fetchAudio: async () => null,
    });

    expect(outcome).toBe('done');
    expect(ask).not.toHaveBeenCalled();
    expect(synthesize.mock.calls[0][0]).toBe(SCRIPT);
  });

  it('新生成的稿会写回题目，供门禁重录复用', async () => {
    const { win, doc } = createWindow(openSpeakingPage());
    const question = new V2QuestionParser({ win }).parseAll(doc)[0] as Question;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);
    wireUploads(doc);

    const ask = vi.fn(async (_prompt: string) => SCRIPT);
    const synthesize = vi.fn(async (_text: string) => new Uint8Array(600).buffer);
    const clock = fakeClock();
    await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG },
      aiClient: { enabled: true, ask } as never,
      synthesizer: { synthesize },
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 3000,
      fetchAudio: async () => null,
    });

    expect(question.speech_script).toBe(SCRIPT);
  });
});
