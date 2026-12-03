/**
 * Review & check 逐项复核。
 *
 * 规则④：进入 Review & check 阶段时，按当前页面的校验结果逐项检查
 * 「题目 / 答案 / 提交状态」，发现异常返回对应步骤修正后重新检查。
 *
 * 设计原则：
 * - 保守检测：只有明确看到异常信号才判异常，宁可漏判不误判；
 * - 不依赖单一站点 class：同时匹配中文/英文文案、通用 class 片段与 DOM 结构；
 * - 纯函数 + 可注入 DOM，便于离线测试。
 */

import { cleanText, elementText } from '../browser/domUtils';

export type ReviewIssueKind = 'question' | 'answer' | 'submit';

export interface ReviewIssue {
  kind: ReviewIssueKind;
  index: number;
  detail: string;
}

export interface ReviewCheckResult {
  /** 当前页面是否处于 Review & check 阶段。 */
  inReview: boolean;
  issues: ReviewIssue[];
  /** 检查到的题目节点数。 */
  questionCount: number;
  /** 页面出现的错误答案标记数（仅作日志参考，已提交时不再据此重做）。 */
  wrongMarkers: number;
}

export interface ReviewCheckOptions {
  /**
   * 提交是否已确认。
   * 提交后页面常把答案区重渲染为空（或转成只读展示），
   * 此时再按输入框判空会必然误判，必须跳过「答案/提交」类检查。
   */
  submitted?: boolean;
}

const REVIEW_MARKERS = [
  /review\s*(?:&|and)?\s*check/i,
  /review\s*answer/i,
  /check\s*answer/i,
  /核对答案/,
  /检查答案/,
  /查看解析/,
  /答案解析/,
  /正确答案/,
  /作答回顾/,
];

const SUBMIT_PENDING_RE = /未提交|未作答|未回答|not\s*submitted|unanswered|未完成/;
const WRONG_RE = /错误|不正确|答错|wrong|incorrect/;
const CORRECT_RE = /正确|答对|correct/;

function visibleText(root: Element | Document): string {
  try {
    const element = root instanceof Element ? root : root.body;
    return cleanText(element ? elementText(element) : '');
  } catch {
    return '';
  }
}

function queryAllSafe(root: Element | Document, selector: string): Element[] {
  try {
    return [...root.querySelectorAll(selector)];
  } catch {
    return [];
  }
}

/** 是否处于 Review & check 阶段。 */
export function detectReviewStage(doc: Document | null | undefined): boolean {
  if (!doc?.body) return false;
  const body = visibleText(doc);
  if (REVIEW_MARKERS.some((re) => re.test(body))) return true;
  return queryAllSafe(
    doc,
    '.pc-menu-node-name[title*="Review"], [title*="review" i], .answerPreview, [class*="answer-detail"], [class*="correct-answer"]',
  ).length > 0;
}

/**
 * 逐项检查题目、答案、提交状态。
 *
 * @param doc 当前文档
 * @param expectedCount 期望题目数（本轮作答的题数）；0 表示只做页面自检
 */
export function checkReviewItems(
  doc: Document | null | undefined,
  expectedCount = 0,
  options: ReviewCheckOptions = {},
): ReviewCheckResult {
  if (!doc?.body) {
    return { inReview: false, issues: [], questionCount: 0, wrongMarkers: 0 };
  }
  const inReview = detectReviewStage(doc);
  const nodes = queryAllSafe(
    doc,
    '[data-ipublish-question-group-type], .question-common-abs-reply, .question-wrap, .question-reply, .question-item, .quiz-question',
  );
  const questionCount = nodes.length;
  const issues: ReviewIssue[] = [];
  if (!inReview) {
    return { inReview, issues, questionCount, wrongMarkers: 0 };
  }

  const body = visibleText(doc);
  const wrongCount = (body.match(WRONG_RE) ?? []).length;
  const correctCount = (body.match(CORRECT_RE) ?? []).length;
  const pendingCount = (body.match(SUBMIT_PENDING_RE) ?? []).length;

  // 已确认提交：页面进入只读/答案展示态，输入框通常被清空或重建。
  // 此时任何「答案为空」「仍可提交」的判断都是误判，只保留可观测的错误标记供日志参考。
  if (options.submitted) {
    return { inReview, issues, questionCount, wrongMarkers: wrongCount };
  }

  // ① 题目：期望数量与页面节点数不符。
  if (expectedCount > 0 && questionCount > 0 && questionCount < expectedCount) {
    issues.push({
      kind: 'question',
      index: 0,
      detail: `页面题目节点 ${questionCount} 少于预期 ${expectedCount}`,
    });
  }

  // ② 答案：输入控件仍为空，或页面明确标记错误答案。
  const inputs = queryAllSafe(doc, 'input[type="text"], textarea, [contenteditable="true"]');
  inputs.forEach((input, index) => {
    const value = String(
      (input as HTMLInputElement | HTMLTextAreaElement).value ?? input.textContent ?? '',
    ).trim();
    if (!value && !WRONG_RE.test(visibleText(input.parentElement ?? input))) {
      issues.push({ kind: 'answer', index, detail: `第 ${index + 1} 个答案输入为空` });
    }
  });
  if (wrongCount > correctCount) {
    issues.push({ kind: 'answer', index: 0, detail: `检测到 ${wrongCount} 处错误答案标记` });
  }
  if (queryAllSafe(doc, '[class*="correct-answer"], .answer-content, .analysis').length === 0 &&
      !CORRECT_RE.test(body)) {
    // 没有解析/正确标记不一定是异常（可能尚未出分），只在明确提示未作答时记录。
    if (pendingCount > 0) {
      issues.push({ kind: 'answer', index: 0, detail: '页面提示存在未作答题目' });
    }
  }

  // ③ 提交状态：明确提示未提交/未完成。
  if (pendingCount > 0) {
    issues.push({ kind: 'submit', index: 0, detail: `检测到 ${pendingCount} 处未提交提示` });
  }
  const submitButtons = queryAllSafe(doc, 'button, [role="button"], .btns-submit, .ant-btn');
  const stillSubmittable = submitButtons.some((button) => {
    const label = cleanText(elementText(button));
    return /^(提交|交卷|submit)$/i.test(label) &&
      !button.hasAttribute('disabled') &&
      !String(button.getAttribute('class') ?? '').includes('disabled');
  });
  if (stillSubmittable && expectedCount > 0) {
    issues.push({ kind: 'submit', index: 0, detail: 'Review 阶段仍存在可点击的提交按钮' });
  }

  return { inReview, issues, questionCount, wrongMarkers: wrongCount };
}

/** 按异常类型返回应修正的步骤名（供调用方分派）。 */
export function issueToStep(issue: ReviewIssue): 'fill' | 'submit' | 'parse' {
  if (issue.kind === 'question') return 'parse';
  if (issue.kind === 'submit') return 'submit';
  return 'fill';
}
