// 「材料 + 内联空位」改写练习（Replace do/make with alternative verbs）解析与作答。
// 对应 2026-12-04 11:24 的页面快照：左侧参考表格 + 日记正文里 8 个 `.fe-scoop` 空位，
// 旧解析器报「未解析的可交互容器：input」，白等 60 秒后被跳过。
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { QuestionType } from '../src/types/models';
import { V2QuestionParser } from '../src/solvers/v2Parser';
import { V2AnswerExecutor } from '../src/solvers/v2Executor';

const URL = 'https://ucontent.unipus.cn/_explorationpc_default/pc.html';

function createWindow(html: string): { win: Window & typeof globalThis; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, { url: URL });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

/** 参考表格 + 日记正文空位，与真实快照结构一致（`.fe-scoop` 内再套 `.comp-abs-input`）。 */
function scoop(index: number): string {
  return (
    `<span class="fe-scoop" data-scoop-index="${index}">` +
    `<span class="scoop-input-wrapper"><span class="question-number">${index + 1}</span>` +
    `<div class="comp-abs-input input-user-answer input-can-focus"><div class="placeholder"></div>` +
    `<input value=""></div></span></span>`
  );
}

function pageHtml(): string {
  return `
    <div class="layout-container">
      <div class="layout-direction-container">
        <div class="abs-direction"><span class="title">Directions:</span>
          <div class="component-htmlview content"><p>Replace <em>do</em> and <em>make</em> in the
          following diary excerpts with alternative verbs that you have learned.
          Answers may vary. You may refer to the table.</p></div>
        </div>
      </div>
      <div class="layoutBody-container has-material has-reply">
        <div class="layout-material-container"><div class="question-common-abs-material">
          <div class="text-material-wrapper"><div class="component-htmlview">
            <table border="1"><tbody>
              <tr><td>do an exam</td><td>I have to take an exam in biology at the end of this semester</td></tr>
              <tr><td>do research</td><td>Our class carried out / conducted research on the history of our school.</td></tr>
              <tr><td>make remarks</td><td>The president delivered / gave his remarks before boarding the plane.</td></tr>
            </tbody></table>
          </div></div>
        </div></div>
        <div class="layout-reply-container"><div class="question-common-abs-reply">
          <div class="question-common-abs-scoop comp-scoop-reply fill-blank-reply"><div class="item">
            <div class="component-htmlview"><table><tbody><tr><td>
              Our class <em>did </em>1)${scoop(0)} <em>a research project</em> on human behavior.
              The president <em>made </em>2)${scoop(1)} <em>remarks </em>at the meeting.
              I have to <em>do </em>3)${scoop(2)} <em>an exam</em> next week.
            </td></tr></tbody></table></div>
          </div></div>
        </div></div>
      </div>
      <div class="question-common-abs-reply"><button class="submit-btn">提 交</button></div>
    </div>
  `;
}

describe('材料 + 内联空位的改写练习', () => {
  it('解析成 FILL_IN：8 个空位、带参考材料与空位前后文', () => {
    const { win, doc } = createWindow(pageHtml());
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);

    expect(parser.incomplete).toBe(false);
    expect(questions).toHaveLength(1);
    const question = questions[0];
    expect(question.q_type).toBe(QuestionType.FILL_IN);
    expect(question.inputs).toHaveLength(3);
    expect(question.blank_count).toBe(3);
    // 材料表格必须进题干，否则模型没法从 alternatives 里挑词
    expect(question.text).toContain('carried out');
    expect(question.text).toContain('delivered');
    // 正文用【空N】占位，且保留替换对象（did / made / do）
    expect(question.text).toContain('【空1】');
    expect(question.text).toContain('【空3】');
    // 每个空位都要能看见它替换的是哪个动词
    const first = question.banked_blanks?.[0];
    expect(first?.left_context).toContain('Our class');
    expect(first?.left_context).toContain('did');
    const third = question.banked_blanks?.[2];
    expect(third?.left_context).toContain('I have to');
  });

  it('作答：按顺序把 3 个答案写进 3 个空位', () => {
    const { win, doc } = createWindow(pageHtml());
    const parser = new V2QuestionParser({ win });
    const [question] = parser.parseAll(doc);
    const executor = new V2AnswerExecutor({ win, sleepFn: async () => undefined });

    const ok = executor._fillFillIn(question, '1. carried out\n2. delivered\n3. take');

    expect(ok).toBe(true);
    const inputs = [...doc.querySelectorAll('.fe-scoop input')] as HTMLInputElement[];
    expect(inputs.map((input) => input.value)).toEqual(['carried out', 'delivered', 'take']);
  });

  it('没有材料容器的普通填空页仍走原路径', () => {
    const { win, doc } = createWindow(`
      <div class="layout-container"><div class="layout-reply-container">
        <div class="question-common-abs-reply">
          <p>He <span class="fe-scoop" data-scoop-index="0"><input value=""></span> to school yesterday.</p>
        </div>
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(questions).toHaveLength(1);
    expect(questions[0].q_type).toBe(QuestionType.FILL_IN);
  });

  it('带词库的选词填空不会被误判成材料填空', () => {
    const { win, doc } = createWindow(`
      <div class="layout-container"><div class="layoutBody-container has-material has-reply">
        <div class="layout-material-container"><div class="component-htmlview"><p>Choose from the words.</p></div></div>
        <div class="option-wrapper">
          <div class="option"><span class="caption">A</span>carry out</div>
          <div class="option"><span class="caption">B</span>deliver</div>
        </div>
        <div class="question-common-abs-reply">
          <p>They <span class="fe-scoop" data-scoop-index="0"><input value=""></span> the plan.</p>
        </div>
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(questions).toHaveLength(1);
    expect(questions[0].q_type).toBe(QuestionType.BANKED_CLOZE);
  });

  it('材料把作答区包在里面时，兜底仍按填空解析而不是判未解析', () => {
    // 有些页面的 `.layout-material-container` 是外层容器，作答区嵌在它里面。
    // `_parseMaterialFillIn` 要求材料与作答区分离，`_parseFillIn` 见到材料容器就放弃，
    // 两级都落空后必须由兜底接手，否则整页报「未解析的可交互容器」白等 60 秒。
    const { win, doc } = createWindow(`
      <div class="layout-container"><div class="layoutBody-container">
        <div class="layout-material-container">
          <div class="component-htmlview"><p>Replace do / make with alternative verbs.</p></div>
          <div class="question-common-abs-reply">
            <p>They <span class="fe-scoop" data-scoop-index="0"><input value=""></span> the plan.</p>
          </div>
        </div>
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(parser.incomplete).toBe(false);
    expect(questions).toHaveLength(1);
    expect(questions[0].q_type).toBe(QuestionType.FILL_IN);
    expect(questions[0].inputs).toHaveLength(1);
  });

  it('彻底无法识别的控件仍报未解析，且日志带祖先类名便于定位', () => {
    const { win, doc } = createWindow(`
      <div class="layout-container"><div class="layoutBody-container has-reply">
        <input type="date" class="mystery-picker">
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(questions).toHaveLength(0);
    expect(parser.incomplete).toBe(true);
    // 诊断信息要能看出是哪一层结构，不能只写一个 "select"
    expect(parser.lastError).toContain('input');
    expect(parser.lastError).toContain('layoutBody-container');
  });
});
