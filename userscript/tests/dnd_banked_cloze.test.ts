// 拖拽式选词填空回归：真实页面快照里 8 个备选项 + 8 个 .fe-scoop 输入框，
// 旧解析器先命中 VOCABULARY_TEST，导致官方答案 8 个子项无法对齐而回落 AI。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { answerApiAlign } from '../src/api/answerApi';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import { V2AnswerExecutor } from '../src/solvers/v2Executor';

const PHRASES = [
  'fall ill',
  'give away',
  'in attendance',
  'leave … behind',
  'might as well',
  'regardless of',
  'to this day',
  'at the beginning of',
];

function makePage(): string {
  const options = PHRASES.map(
    (phrase, index) => `
      <div class="option-wrapper">
        <div data-rbd-draggable-id="options-${index}" role="button" class="option">${phrase}</div>
        <div class="option-placeholder">${phrase}</div>
      </div>`,
  ).join('');
  const blanks = PHRASES.map(
    (_, index) => `
      <p>${index + 1}. The champion was <span class="fe-scoop" data-scoop-index="${index}">
        <span class="scoop-wrapper" data-rbd-droppable-id="${index}" data-rbd-droppable-context-id="0">
          <span class="input-wrapper"><div class="comp-abs-input"><div class="placeholder"></div><input value=""></div></span>
        </span>
      </span> when the race started.</p>`,
  ).join('');
  return `
    <div class="layout-container">
      <div class="layout-direction-container">
        <div class="component-htmlview content">Fill in the blanks with the given expressions. Change the form where necessary.</div>
      </div>
      <div class="layoutBody-container has-material has-reply">
        <div class="question-material-banked-cloze-reply clearfix" data-rbd-droppable-id="options" data-rbd-droppable-context-id="0">
          <div class="option-container">${options}</div>
        </div>
        <div class="reply-container">${blanks}</div>
      </div>
    </div>`;
}

function setup(html = makePage()) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/pc.html#/course-v2:abc/unit1/task1',
  });
  const win = dom.window as unknown as Window & typeof globalThis;
  return { win, doc: win.document };
}

describe('拖拽式 banked cloze 不被误判为词汇单选题', () => {
  it('解析为 BANKED_CLOZE，8 个空位且词池不重复', () => {
    const { win, doc } = setup();
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(parser.incomplete).toBe(false);
    expect(questions).toHaveLength(1);
    expect(String(questions[0].q_type)).toBe('BANKED_CLOZE');
    expect(questions[0].inputs).toHaveLength(8);
    expect(questions[0].banked_options).toHaveLength(8);
    expect(new Set(questions[0].banked_options).size).toBe(8);
  });

  it('官方答案按 8 个子项对齐并写入 8 个输入框', async () => {
    const { win, doc } = setup();
    const parser = new V2QuestionParser({ win });
    const question = parser.parseAll(doc)[0];
    const provider = {
      peekAligned: () =>
        [0, PHRASES.map((phrase) => [phrase])] as [number, string[][]],
      answersFor: () => null,
    };
    const aligned = answerApiAlign(provider, [question]);
    expect(aligned).not.toBeNull();
    const converted = aligned?.[1] ?? [];
    expect(converted).toHaveLength(1);

    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(question, converted[0], { exactOfficialMode: true })).toBe(true);
    const values = [...doc.querySelectorAll('input')].map(
      (input) => (input as HTMLInputElement).value,
    );
    expect(values).toEqual(PHRASES);
  });

  it('输入框写入失效时可用真实拖拽把选项落到对应空位', async () => {
    const { win, doc } = setup();
    const parser = new V2QuestionParser({ win });
    const question = parser.parseAll(doc)[0];
    let dragged = '';
    for (const option of doc.querySelectorAll('[data-rbd-draggable-id^="options-"]')) {
      option.addEventListener('mousedown', () => {
        dragged = String(option.textContent ?? '').trim();
      });
    }
    for (let index = 0; index < PHRASES.length; index += 1) {
      const target = doc.querySelector(`[data-rbd-droppable-id="${index}"]`);
      target?.addEventListener('mouseup', () => {
        const input = [...doc.querySelectorAll('input')][index] as HTMLInputElement;
        if (input) input.value = dragged;
      });
    }
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor._fillDndBankedCloze(question, PHRASES)).toBe(true);
    const values = [...doc.querySelectorAll('input')].map(
      (input) => (input as HTMLInputElement).value,
    );
    expect(values).toEqual(PHRASES);
  });
});
