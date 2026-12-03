import { describe, expect, it } from 'vitest';
// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { QuestionType } from '../src/types/models';
import { V2AnswerExecutor } from '../src/solvers/v2Executor';

function makeDom(html: string): { win: Window & typeof globalThis; doc: Document } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'https://ucontent.unipus.cn/player',
    pretendToBeVisual: true,
  });
  return { win: dom.window as unknown as Window & typeof globalThis, doc: dom.window.document };
}

function makeQuestion(win: Window, doc: Document) {
  return {
    number: 1,
    text: 'Discuss the topic.',
    q_type: QuestionType.DISCUSSION_BOARD,
    element: doc.querySelector('.layoutBody-container') ?? doc.body,
    inputs: [doc.querySelector('textarea')!],
  } as never;
}

describe('讨论区发布按钮：真实页面形态', () => {
  it('发布按钮是 div 且文本为“发表评论”，位于题目容器外', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom">
          <textarea placeholder="请输入评论"></textarea>
        </div>
      </div>
      <div class="discussion-toolbar">
        <div class="publish-btn" role="button">发表评论</div>
      </div>
      <div>全部评论（0）</div>
    `);
    let posted = false;
    doc.querySelector('.publish-btn')!.addEventListener('click', () => {
      posted = true;
      const all = [...doc.querySelectorAll('div')].find((n) =>
        (n.textContent ?? '').startsWith('全部评论'),
      );
      if (all) all.textContent = '全部评论（1）';
      (doc.querySelector('textarea') as HTMLTextAreaElement).value = '';
    });
    const logs: string[] = [];
    const executor = new V2AnswerExecutor({ win, log: (m: string) => logs.push(m) });
    const ok = await executor.execute(makeQuestion(win, doc), 'I think this is a good idea.');
    expect(ok).toBe(true);
    expect(posted).toBe(true);
    expect((doc.querySelector('textarea') as HTMLTextAreaElement).value).toBe('');
  });

  it('找不到按钮时输出候选诊断日志，便于定位真实 DOM', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="other-actions"><span>取消</span></div>
    `);
    const logs: string[] = [];
    const executor = new V2AnswerExecutor({ win, log: (m: string) => logs.push(m) });
    expect(await executor.execute(makeQuestion(win, doc), 'Some answer.')).toBe(false);
    expect(logs.join('\n')).toContain('候选');
  });

  it('评论数不变但出现成功提示时判定发布成功', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="btns-submit student-btns-submit">发 布</div>
      <div>全部评论（0）</div>
    `);
    doc.querySelector('.student-btns-submit')!.addEventListener('click', () => {
      const notice = doc.createElement('div');
      notice.className = 'ant-message-notice';
      notice.textContent = '发表成功';
      doc.body.appendChild(notice);
    });
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
  });

  it('评论数不变但按钮进入禁用态时判定发布成功', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="btns-submit student-btns-submit">发 布</div>
      <div>全部评论（0）</div>
    `);
    const btn = doc.querySelector('.student-btns-submit')!;
    btn.addEventListener('click', () => btn.setAttribute('disabled', 'true'));
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
  });

  it('按钮文本渲染为「发 布」（字间空格）时按「发布」命中', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="btns-submit student-btns-submit">发 布</div>
      <div>全部评论（0）</div>
    `);
    let posted = false;
    doc.querySelector('.student-btns-submit')!.addEventListener('click', () => {
      posted = true;
      const all = [...doc.querySelectorAll('div')].find((n) =>
        (n.textContent ?? '').startsWith('全部评论'),
      );
      if (all) all.textContent = '全部评论（1）';
    });
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
    expect(posted).toBe(true);
  });

  it('按钮文本由「发布」变为「已发布」时判定成功', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="publish-btn">发布</div>
      <div>全部评论（0）</div>
    `);
    const btn = doc.querySelector('.publish-btn')!;
    btn.addEventListener('click', () => {
      btn.textContent = '已发布';
    });
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
  });

  it('外层工具栏含「发 布」文本时不能点容器，必须命中最内层发布控件', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="请输入评论"></textarea></div>
      </div>
      <div class="ds-discussion-bottom-btns">
        <span class="emoji-trigger">表情</span>
        <span class="submit-btn">发 布</span>
      </div>
      <div>全部评论（0）</div>
    `);
    let wrapperClicked = false;
    let posted = false;
    doc.querySelector('.ds-discussion-bottom-btns')!.addEventListener('click', () => {
      wrapperClicked = true;
    });
    doc.querySelector('.submit-btn')!.addEventListener('click', (event) => {
      event.stopPropagation();
      posted = true;
      const all = [...doc.querySelectorAll('div')].find((n) =>
        (n.textContent ?? '').startsWith('全部评论'),
      );
      if (all) all.textContent = '全部评论（1）';
    });
    const logs: string[] = [];
    const executor = new V2AnswerExecutor({ win, log: (m: string) => logs.push(m) });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
    expect(posted).toBe(true);
    expect(wrapperClicked).toBe(false);
    expect(logs.join('\n')).toContain('submit-btn');
  });

  it('按钮文本含 submit（不区分大小写）也能命中', async () => {
    const { win, doc } = makeDom(`
      <div class="layoutBody-container">
        <div class="ds-discussion-bottom"><textarea placeholder="评论"></textarea></div>
      </div>
      <button class="comment-submit">SUBMIT POST</button>
      <div>全部评论（0）</div>
    `);
    let posted = false;
    doc.querySelector('button')!.addEventListener('click', () => {
      posted = true;
      const all = [...doc.querySelectorAll('div')].find((n) =>
        (n.textContent ?? '').startsWith('全部评论'),
      );
      if (all) all.textContent = '全部评论（1）';
    });
    const executor = new V2AnswerExecutor({ win, log: () => undefined });
    expect(await executor.execute(makeQuestion(win, doc), 'An answer.')).toBe(true);
    expect(posted).toBe(true);
  });
});
