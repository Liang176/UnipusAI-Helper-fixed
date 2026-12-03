// @ts-expect-error jsdom 不附带 TypeScript 声明
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import {
  checkReviewItems,
  detectReviewStage,
  issueToStep,
} from '../src/core/reviewCheck';

function docOf(html: string): Document {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`);
  return dom.window.document;
}

describe('规则④ Review & check 逐项检查', () => {
  it('识别 Review & check 阶段（中文与英文标记）', () => {
    expect(detectReviewStage(docOf('<span>Review &amp; check</span>'))).toBe(true);
    expect(detectReviewStage(docOf('<div>核对答案</div>'))).toBe(true);
    expect(detectReviewStage(docOf('<div>普通答题页</div>'))).toBe(false);
  });

  it('非复核阶段不产生任何异常', () => {
    const doc = docOf(`
      <div class="question-common-abs-reply">
        <div class="question-wrap"><p>题目</p></div>
        <textarea></textarea>
      </div>`);
    const report = checkReviewItems(doc, 1);
    expect(report.inReview).toBe(false);
    expect(report.issues).toEqual([]);
  });

  it('复核阶段检出空答案并映射为 fill 步骤', () => {
    const doc = docOf(`
      <div>核对答案</div>
      <div class="question-reply"><input type="text" value=""></div>
      <div class="question-reply"><textarea>已作答</textarea></div>`);
    const report = checkReviewItems(doc, 2);
    expect(report.inReview).toBe(true);
    expect(report.issues.some((issue) => issue.kind === 'answer' && issue.index === 0)).toBe(true);
    expect(issueToStep({ kind: 'answer', index: 0, detail: '' })).toBe('fill');
    expect(issueToStep({ kind: 'submit', index: 0, detail: '' })).toBe('submit');
    expect(issueToStep({ kind: 'question', index: 0, detail: '' })).toBe('parse');
  });

  it('复核阶段检出未提交提示并映射为 submit 步骤', () => {
    const doc = docOf(`
      <div>检查答案</div>
      <div class="question-reply"><input type="text" value="答案"></div>
      <div>未提交</div>`);
    const report = checkReviewItems(doc, 1);
    expect(report.issues.some((issue) => issue.kind === 'submit')).toBe(true);
  });

  it('全部作答且有正确标记时复核通过', () => {
    const doc = docOf(`
      <div>查看解析</div>
      <div class="question-reply"><input type="text" value="答案"></div>
      <div>回答正确</div>`);
    const report = checkReviewItems(doc, 1);
    expect(report.issues.filter((issue) => issue.kind === 'answer')).toEqual([]);
  });
});
