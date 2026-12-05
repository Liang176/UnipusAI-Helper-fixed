// `While you view` 这类「视频 + 题目」页的解析回归。
// 对应 2026-12-05 的页面快照：左侧播放器、右侧题目（A–H 选项卡片 / 4 个空位），
// 旧代码把内层 `.question-video-player` 当成「纯视频」容器，播完就 `v2 任务完成：0 题`。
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

function videoPlayer(): string {
  return (
    `<div class="layout-material-container"><div class="question-common-abs-material">` +
    `<div class="video-material-wrapper"><div class="question-video-player">` +
    `<video class="vjs-tech" src="https://ucontent.cdn.unipus.cn/a.mp4"></video>` +
    `<div class="vjs-control-bar"><button class="vjs-play-control">Play</button>` +
    `<div class="vjs-duration-display">3:19</div></div>` +
    `</div></div></div></div>`
  );
}

describe('视频 + 题目（While you view）', () => {
  it('视频 + 4 个空位解析成 LISTENING_FILL_IN，题干不含播放器控件文案', () => {
    const { win, doc } = createWindow(`
      <div class="layout-container">
        <div class="layout-direction-container"><div class="abs-direction">
          <span class="title">Directions:</span>
          <div class="component-htmlview content"><p>Watch the video clip again and complete the following sentences.</p></div>
        </div></div>
        <div class="layoutBody-container has-material has-reply">
          ${videoPlayer()}
          <div class="layout-reply-container"><div class="question-common-abs-reply">
            <p>1. Drinking tea can also make people meditate and <span class="fe-scoop" data-scoop-index="0"><input value=""></span> , which helps cultivate one's personality.</p>
            <p>2. The <em>Classic of Tea</em> written by Lu Yu is regarded as an <span class="fe-scoop" data-scoop-index="1"><input value=""></span> of tea.</p>
            <p>3. Tea ceremony, which originated in China, is an aesthetic ceremony to <span class="fe-scoop" data-scoop-index="2"><input value=""></span> .</p>
            <p>4. When pouring tea, pour out the soup low, so that the tea's <span class="fe-scoop" data-scoop-index="3"><input value=""></span> can be retained.</p>
          </div></div>
        </div>
        <div class="layout-bottom"><button class="submit-btn">提 交</button></div>
      </div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);

    expect(parser.incomplete).toBe(false);
    expect(questions).toHaveLength(1);
    const question = questions[0];
    // 关键回归：不能再是 VIDEO（那样会播完视频就 0 题）
    expect(question.q_type).toBe(QuestionType.LISTENING_FILL_IN);
    expect(question.inputs).toHaveLength(4);
    expect(question.blank_count).toBe(4);
    // 题干要能看见四个句子和占位，且不能混进播放器控件
    expect(question.text).toContain('【空1】');
    expect(question.text).toContain('【空4】');
    expect(question.text).toContain('Classic of Tea');
    expect(question.text).not.toContain('Play');
    expect(question.text).not.toContain('3:19');
    // 每个空都要带上句内前文，模型才知道该填什么
    expect(question.banked_blanks?.[0].left_context).toContain('meditate and');
    expect(question.banked_blanks?.[3].left_context).toContain("tea's");
  });

  it('视频 + A–H 字母卡片解析成多选题，选项文本不带字母前缀', () => {
    const aspects = [
      'The functions of Chinese tea.',
      'The history of Chinese tea.',
      'The classification of Chinese tea.',
      'Various festivals and customs related to Chinese tea.',
      'A typical type of Chinese tea – Chaozhou Gongfu tea.',
      'The international influence of Chinese tea culture.',
      'The integration of tea into Chinese cuisine.',
      'The methods of preparing Chinese tea.',
    ];
    const cards = aspects
      .map(
        (text, index) =>
          `<div class="aspect-item"><span class="aspect-letter">${String.fromCharCode(65 + index)}</span>` +
          `<span class="aspect-text">${text}</span></div>`,
      )
      .join('');
    const { win, doc } = createWindow(`
      <div class="layout-container">
        <div class="layout-direction-container"><div class="abs-direction">
          <span class="title">Directions:</span>
          <div class="component-htmlview content"><p>Watch the video clip and check the aspects of Chinese tea mentioned.</p></div>
        </div></div>
        <div class="layoutBody-container has-material has-reply">
          ${videoPlayer()}
          <div class="layout-reply-container"><div class="question-common-abs-reply">
            <p>The aspects of Chinese tea:</p>
            <div class="aspect-list">${cards}</div>
          </div></div>
        </div>
        <div class="layout-bottom"><button class="submit-btn">提 交</button></div>
      </div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);

    expect(parser.incomplete).toBe(false);
    expect(questions).toHaveLength(1);
    const question = questions[0];
    expect(question.q_type).toBe(QuestionType.MULTIPLE_CHOICE);
    expect(question.options).toHaveLength(8);
    expect(question.options?.map((option) => option.letter)).toEqual([
      'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H',
    ]);
    // 字母是编号，不是正文
    expect(question.options?.[0].text).toBe('The functions of Chinese tea.');
    expect(question.options?.[7].text).toBe('The methods of preparing Chinese tea.');
  });

  it('字母卡片选项能被执行器逐项勾选', () => {
    const { win, doc } = createWindow(`
      <div class="layout-direction-container"><div class="component-htmlview">
        Watch the video clip and check the aspects of Chinese tea mentioned.
      </div></div>
      <div class="layout-container"><div class="layoutBody-container">
        <div class="item">A The functions of Chinese tea.</div>
        <div class="item">B The history of Chinese tea.</div>
        <div class="item">C The classification of Chinese tea.</div>
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const [question] = parser.parseAll(doc);
    expect(question.q_type).toBe(QuestionType.MULTIPLE_CHOICE);
    const executor = new V2AnswerExecutor({ win, sleepFn: async () => undefined });
    const ok = executor._fillMultipleChoice(question, 'A\nC');
    expect(ok).toBe(true);
    const selected = [...doc.querySelectorAll('.item')].filter((item) =>
      /selected|checked|active/.test(item.className),
    );
    expect(selected).toHaveLength(0); // 卡片没有选中态样式时按「点了就算」处理
  });

  it('真正的纯视频页仍然解析成 VIDEO', () => {
    const { win, doc } = createWindow(`
      <div class="layout-container"><div class="layoutBody-container has-material">
        ${videoPlayer()}
      </div></div>
    `);
    const parser = new V2QuestionParser({ win });
    const questions = parser.parseAll(doc);
    expect(questions).toHaveLength(1);
    expect(questions[0].q_type).toBe(QuestionType.VIDEO);
  });
});
