// 「逐条朗读」题型（While you view → Vocabulary / Exercise，Listen and read aloud）回归测试。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';

import { QuestionType, type Question } from '../src/types/models';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import {
  readAloudScoreOf,
  solveRecordQuestion,
  speechReadyText,
} from '../src/solvers/speakingSolvers';
import { DEFAULT_CONFIG } from '../src/core/config';
import {
  SpeechSynthesizer,
  YOUDAO_TTS_URL,
  youdaoChunks,
  type SpeechTransport,
} from '../src/api/speechApi';

// --------------------------------------------------------------------------- //
// helpers
// --------------------------------------------------------------------------- //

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

/** 截图里的结构：序号 + 英文表达 + 中文释义 + 图标区 + 评分行。 */
function readAloudPage(): string {
  return `
    <div class="layout-direction-container">
      <div class="component-htmlview">Directions: Listen to the following expressions, and read them aloud.</div>
    </div>
    <div class="layoutBody-container">
      <div class="read-aloud-item">
        <span class="index">95</span>
        <div class="component-htmlview">Classic of Tea</div>
        <div class="component-htmlview">《茶经》（唐代陆羽创作的茶学专著）</div>
        <div class="ucomp-recorder">${ROW_BUTTON}
          <div class="audio-replay"><audio src="https://cdn/replay-1.mp3"></audio></div>
        </div>
        <div class="score-bold">准确度：93  流利度：92  完整度：100</div>
      </div>
      <div class="read-aloud-item">
        <div class="component-htmlview">tea ceremony</div>
        <div class="component-htmlview">茶道</div>
        <div class="ucomp-recorder">${ROW_BUTTON}</div>
      </div>
      <div class="read-aloud-item">
        <div class="component-htmlview">appreciating tea</div>
        <div class="component-htmlview">赏茶</div>
        <div class="ucomp-recorder">${ROW_BUTTON}</div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------- //
// 解析
// --------------------------------------------------------------------------- //

describe('逐条朗读（Listen and read aloud）', () => {
  it('每一条英文表达各自成项，标出已评分条目，且不把评分读进文本', () => {
    const { win, doc } = createWindow(readAloudPage());
    const questions = new V2QuestionParser({ win }).parseAll(doc);
    expect(questions).toHaveLength(1);
    const question = questions[0];
    expect(question.q_type).toBe(QuestionType.RECORD);
    const items = question.record_items ?? [];
    expect(items.map((item) => item.text)).toEqual([
      'Classic of Tea',
      'tea ceremony',
      'appreciating tea',
    ]);
    expect(items.map((item) => item.scored)).toEqual([true, false, false]);
    expect(items[0].score).toBe(93);
    // 已评分条目里 `.audio-replay` 的「我的录音」绝不能当原声
    expect(items[0].url ?? '').toBe('');
    expect(question.needs_speech_script).toBe(false);
  });

  it('readAloudScoreOf 只认「准确度/流利度/完整度」这类标签', () => {
    const { doc } = createWindow(
      `<div id="a">准确度：88 流利度：90 完整度：100</div><div id="b">暂无评分</div>`,
    );
    expect(readAloudScoreOf(doc.getElementById('a'))).toBe(88);
    expect(readAloudScoreOf(doc.getElementById('b'))).toBeNull();
  });

  it('speechReadyText 去掉评分标签与中文释义，只留英文表达', () => {
    expect(speechReadyText('Classic of Tea 茶经（唐代陆羽创作的茶学专著） 准确度：93')).toBe(
      'Classic of Tea',
    );
    expect(speechReadyText('Read the sentence aloud.')).toBe('Read the sentence aloud.');
    expect(speechReadyText('茶道')).toBe('茶道');
  });
});

// --------------------------------------------------------------------------- //
// 作答
// --------------------------------------------------------------------------- //

describe('逐条朗读作答', () => {
  it('已评分的条目不重录，其余逐条 TTS 朗读并等新录音', async () => {
    const { win, doc } = createWindow(readAloudPage());
    const question = new V2QuestionParser({ win }).parseAll(doc)[0] as Question;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);

    let uploads = 0;
    for (const [index, button] of [...doc.querySelectorAll('.button-record')].entries()) {
      let clicks = 0;
      button.addEventListener('click', () => {
        clicks += 1;
        if (clicks % 2 !== 0) return;
        uploads += 1;
        const audio = doc.createElement('audio');
        audio.setAttribute('src', `https://cdn/uploaded-${index}.mp3`);
        button.closest('.ucomp-recorder')!.appendChild(audio);
      });
    }

    const synthesize = vi.fn(async (_text: string) => new Uint8Array([1, 2, 3]).buffer);
    const clock = fakeClock();
    const outcome = await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG, tts_engine: 'youdao' },
      synthesizer: { synthesize },
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 3000,
      fetchAudio: async () => null,
    });

    expect(outcome).toBe('done');
    // 第 1 条（准确度 93）已有分数 → 不合成
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(synthesize.mock.calls.map((call) => call[0])).toEqual([
      'tea ceremony',
      'appreciating tea',
    ]);
    expect(uploads).toBe(2);
  });

  it('缺 TTS 且无原声时给出可操作的提示，不静默失败', async () => {
    const { win, doc } = createWindow(readAloudPage());
    const question = new V2QuestionParser({ win }).parseAll(doc)[0] as Question;
    (win as unknown as { __ucRec: unknown }).__ucRec = fakeVirtualMic(1.2);
    const logs: string[] = [];
    const clock = fakeClock();
    const outcome = await solveRecordQuestion(question, {
      win,
      config: { ...DEFAULT_CONFIG, tts_engine: 'off', tts_auto_youdao: false },
      log: (message) => logs.push(message),
      now: clock.now,
      sleepFn: clock.sleepFn,
      recordFinishTimeoutMs: 1000,
      fetchAudio: async () => null,
    });
    expect(outcome).toBe('failed');
    expect(logs.join('\n')).toContain('朗读题免密钥发音');
  });
});

// --------------------------------------------------------------------------- //
// 有道发音（免密钥 TTS）
// --------------------------------------------------------------------------- //

describe('有道发音', () => {
  function makeSpeech(): {
    transport: SpeechTransport;
    calls: Array<Parameters<SpeechTransport>[0]>;
  } {
    const calls: Array<Parameters<SpeechTransport>[0]> = [];
    return {
      calls,
      transport: async (request) => {
        calls.push(request);
        return { status: 200, text: '', response: new Uint8Array(600).buffer };
      },
    };
  }

  it('按 GET dictvoice 请求，返回音频字节', async () => {
    const { transport, calls } = makeSpeech();
    const synth = new SpeechSynthesizer(
      { tts_engine: 'youdao', tts_voice: 'alloy' },
      { transport },
    );
    const buffer = await synth.synthesize('tea ceremony');
    expect(buffer).not.toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('GET');
    expect(calls[0].url).toBe(`${YOUDAO_TTS_URL}?audio=tea%20ceremony&type=2`);
    // 同文本二次调用命中缓存
    await synth.synthesize('tea ceremony');
    expect(calls).toHaveLength(1);
  });

  it('TTS 关闭但开启免密钥发音时自动回落到百度发音（整句可用）', async () => {
    const { transport, calls } = makeSpeech();
    const synth = new SpeechSynthesizer(
      { tts_engine: 'off', tts_auto_youdao: true },
      { transport, chunkGapMs: 0 },
    );
    await expect(
      synth.synthesize('Tea is far more than a drink in China.'),
    ).resolves.not.toBeNull();
    expect(calls[0].url).toContain('gettts');
    expect(calls[0].url).toContain('lan=en');
  });

  it('关闭免密钥发音时仍然什么都不发', async () => {
    const { transport, calls } = makeSpeech();
    const synth = new SpeechSynthesizer({ tts_engine: 'off' }, { transport });
    await expect(synth.synthesize('hello')).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('长段落分片请求后拼接为一段音频', async () => {
    const { transport, calls } = makeSpeech();
    const synth = new SpeechSynthesizer({ tts_engine: 'youdao' }, { transport });
    const long = `${'This is a fairly long sentence for the paragraph. '.repeat(6)}`.trim();
    expect(youdaoChunks(long).length).toBeGreaterThan(1);
    const buffer = await synth.synthesize(long);
    expect(buffer?.byteLength).toBe(600 * youdaoChunks(long).length);
    expect(calls.length).toBe(youdaoChunks(long).length);
    expect(calls.every((call) => call.method === 'GET')).toBe(true);
  });
});
