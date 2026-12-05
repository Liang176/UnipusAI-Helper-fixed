/**
 * 录音题评分门禁（提交前自检）。
 *
 * 单条录音（逐词 / 逐句跟读 / 朗读 / 视频配音 / 角色扮演）的 DOM 形态差异很大，
 * 但有两件事是稳定的：
 *
 * 1. **行边界** —— 含 1 个录音按钮、且带非纯数字文本的最小祖先。逐条朗读题每行只有
 *    图标区，`button.parentElement` 是空文本包裹层；直接退到整页容器又会把多条并成
 *    一条（历史 bug：4 条表达只录 1 条、TTS 读题目全文）。
 * 2. **分数** —— 要么在 `.score_layout`（0–100 数字），要么是「准确度：93 流利度：92
 *    完整度：100」这样的文本。
 *
 * 解析器、作答器、提交流程共用这里的判定，避免三处逻辑各自漂移。
 */

import { cleanText, elementText, isReallyVisible } from '../browser/domUtils';

export const RECORD_BUTTON_SELECTOR = [
  '.record-icon.button-record',
  '.ucomp-recorder .button-record',
  '.button-record',
  '.oral-record-btn',
  '.record-btn',
  '.record-button',
  '[class*="record"][class*="btn"]',
].join(', ');

export const RECORD_ROW_SELECTOR = [
  '.oral-study-sentence',
  '.oral-paragraph-container',
  '.record-button-group',
  '.question-video-dub-pc .question-common-abs-reply > .item',
  '.read-aloud-item',
  '.readaloud-item',
  '[class*="readAloud"]',
  '[class*="read-aloud"]',
  '.expression-item',
  '.sentence-item',
  '.practice-item',
].join(', ');

const SCORE_LABEL =
  /(准确度|流利度|完整度|发音|语调|accuracy|fluency|integrity|pronunciation)\s*[：:]?\s*(\d{1,3})/i;
const SCORE_LABEL_ALL =
  /(准确度|流利度|完整度|发音|语调|accuracy|fluency|integrity|pronunciation)\s*[：:]?\s*\d{1,3}/gi;

/**
 * 录音控件自带的提示语：倒计时、开始/结束录音按钮文案。
 * 这些**绝不是**台词或题目 —— 历史 bug 把「02:00 点击按钮，结束录音」当成朗读稿送去 TTS。
 */
const RECORD_CONTROL_TEXT =
  /\b\d{1,2}\s*[:：]\s*\d{2}\b|点击按钮|点击录音|开始录音|结束录音|停止录音|正在录音|录音中|录音完成|重新录音|重录|我的录音|录音时长|按住|松开|speak now|stop recording|start recording|click (?:the )?button/gi;

/** 去掉控件提示与评分标签，只留真正的内容（题目 / 台词）。 */
export function stripRecordControlText(text: string): string {
  return cleanText(
    String(text ?? '')
      .replace(SCORE_LABEL_ALL, ' ')
      .replace(RECORD_CONTROL_TEXT, ' '),
  );
}

/** 一段文字里除了控件提示什么都没有（`02:00 点击按钮，结束录音` → true）。 */
export function isRecordControlText(text: string): boolean {
  const rest = stripRecordControlText(text).replace(/[\s\d.,:;!?()[\]{}'"·—\-–/\\|]+/g, '');
  return rest.length < 2;
}

/** 从纯文本里读「准确度：93」这类评分；无评分返回 null。 */
export function scoreLabelOfText(text: string): number | null {
  const match = SCORE_LABEL.exec(cleanText(text));
  if (!match) return null;
  const value = Number(match[2]);
  return Number.isFinite(value) ? value : null;
}

/** 「准确度：93」这类逐条朗读评分；无评分返回 null。 */
export function readAloudScoreOf(row: Element | null | undefined): number | null {
  if (!row) return null;
  return scoreLabelOfText(elementText(row));
}

/** 行分数：`.score_layout` / `.score` 优先，其次「准确度/流利度/完整度」文本。 */
export function readRecordScore(row: Element | null | undefined): number | null {
  if (!row) return null;
  const layout =
    row.querySelector('.score_layout') ??
    (row.matches('.item') ? row.querySelector('.score') : null);
  if (layout) {
    const match = /(\d{1,3})/.exec(cleanText(elementText(layout)));
    if (match) {
      const value = Number(match[1]);
      if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
    }
  }
  return readAloudScoreOf(row);
}

/** 行文案（去掉评分标签），用于日志与提示。 */
export function recordRowLabel(row: Element, fallback = ''): string {
  const text = cleanText(elementText(row).replace(SCORE_LABEL_ALL, ' '));
  return text.slice(0, 60) || fallback;
}

/** 去掉「准确度：93」这类评分标签（朗读文本里绝不能出现）。 */
export function stripRecordScoreLabels(text: string): string {
  return cleanText(String(text ?? '').replace(SCORE_LABEL_ALL, ' '));
}

/**
 * 录音按钮所属的「一条」范围。
 * 传入该条台词时按台词对齐（解析器与作答器必须命中同一个节点，分数才读得对）。
 *
 * 自由口语（`Complete the following task and record your answer.`）的题目在
 * `.oral-personal-state-sentence-container` 里，而按钮最近的行只有
 * 「02:00 点击按钮，结束录音」。命中行若是纯控件提示，必须继续向外一层，
 * 否则题目会被丢掉、控件文案会被当成台词。
 */
export function recordRowOf(button: Element, expectedText = ''): Element {
  const known = button.closest(RECORD_ROW_SELECTOR);
  if (known && !isRecordControlText(elementText(known))) return known;
  const needle = cleanText(expectedText).toLowerCase();
  let node: Element | null = known ?? button.parentElement ?? button;
  let fallback: Element = button;
  let outside: Element | null = null;
  let depth = 0;
  while (node && depth < 8) {
    const count = node.querySelectorAll(RECORD_BUTTON_SELECTOR).length;
    if (count > 1) break;
    if (count === 1 && !isRecordControlText(elementText(node))) {
      const text = cleanText(elementText(node));
      if (!needle || text.toLowerCase().includes(needle)) return node;
      outside = outside ?? node;
    }
    fallback = node;
    node = node.parentElement;
    depth += 1;
  }
  return outside ?? fallback;
}

/** 页面上的每条录音（按按钮顺序，行去重）。 */
export function recordRowsOf(root: Element, win?: Window | null): Element[] {
  if (!root) return [];
  const rows: Element[] = [];
  const seen = new Set<Element>();
  for (const button of root.querySelectorAll(RECORD_BUTTON_SELECTOR)) {
    if (win && !isReallyVisible(button, win)) continue;
    const row = recordRowOf(button);
    if (seen.has(row)) continue;
    seen.add(row);
    rows.push(row);
  }
  return rows;
}

export interface RecordRowInfo {
  /** 1 起的序号，与页面上从上到下的顺序一致。 */
  index: number;
  element: Element;
  label: string;
  score: number | null;
  passed: boolean;
}

export interface RecordGateReport {
  threshold: number;
  rows: RecordRowInfo[];
  passed: RecordRowInfo[];
  /** 读到分数但低于通过线 —— 这些才是真正拦住提交的条目。 */
  failed: RecordRowInfo[];
  /** 完全读不到分数（平台未评分 / 结构不识别）：不拦提交，只告警。 */
  unknown: RecordRowInfo[];
  allPassed: boolean;
  summary: string;
}

export function recordGateReport(
  root: Element,
  threshold: number,
  win?: Window | null,
): RecordGateReport {
  const rows: RecordRowInfo[] = recordRowsOf(root, win).map((element, index) => {
    const score = readRecordScore(element);
    return {
      index: index + 1,
      element,
      label: recordRowLabel(element, `第 ${index + 1} 条`),
      score,
      passed: score !== null && score >= threshold,
    };
  });
  const failed = rows.filter((row) => row.score !== null && row.score < threshold);
  const unknown = rows.filter((row) => row.score === null);
  const passed = rows.filter((row) => row.passed);
  const summary = rows.length
    ? `共 ${rows.length} 条：达标 ${passed.length}，未达标 ${failed.length}，未评分 ${unknown.length}`
    : '本页没有录音条目';
  return { threshold, rows, passed, failed, unknown, allPassed: failed.length === 0, summary };
}

// --------------------------------------------------------------------------- //
// 页面提示（行高亮 + 右下角卡片）
// --------------------------------------------------------------------------- //

const ROW_MARK_CLASS = 'unipus-record-gate-fail';
const BADGE_CLASS = 'unipus-record-gate-badge';
export const GATE_NOTICE_ID = 'unipus-record-gate-notice';
const SKIP_FLAG = 'unipusRecordGateSkip';

function ensureBadge(row: Element, text: string): void {
  let badge = row.querySelector(`.${BADGE_CLASS}`);
  if (!badge) {
    badge = row.ownerDocument.createElement('div');
    badge.className = BADGE_CLASS;
    (badge as HTMLElement).style.cssText =
      'position:absolute;top:-10px;right:8px;z-index:2147483000;background:#d93025;color:#fff;' +
      'font:600 11px/1.4 system-ui,sans-serif;padding:2px 6px;border-radius:999px;' +
      'box-shadow:0 2px 6px rgba(0,0,0,.25);pointer-events:none;white-space:nowrap;';
    if (!(row as HTMLElement).style.position) {
      (row as HTMLElement).style.position = 'relative';
    }
    row.appendChild(badge);
  }
  badge.textContent = text;
}

/** 标记一条未通过的录音：红色描边 + 角标，并滚动到可视区。 */
export function markRecordRow(row: Element, message: string): void {
  const element = row as HTMLElement;
  if (!element.dataset.unipusGateOutline) {
    element.dataset.unipusGateOutline = element.style.outline || 'none';
  }
  element.classList.add(ROW_MARK_CLASS);
  element.style.outline = '2px solid #d93025';
  element.style.outlineOffset = '2px';
  element.style.borderRadius = element.style.borderRadius || '6px';
  ensureBadge(row, message);
  try {
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch {
    /* 老浏览器忽略平滑滚动 */
  }
}

/** 清除所有标记（通过后必须调用，避免残留红框）。 */
export function clearRecordMarks(root: Element): void {
  if (!root) return;
  for (const badge of Array.from(root.querySelectorAll(`.${BADGE_CLASS}`))) {
    badge.remove();
  }
  for (const element of Array.from(root.querySelectorAll(`.${ROW_MARK_CLASS}`))) {
    const html = element as HTMLElement;
    html.classList.remove(ROW_MARK_CLASS);
    html.style.outline = html.dataset.unipusGateOutline ?? '';
    html.style.outlineOffset = '';
    delete html.dataset.unipusGateOutline;
  }
}

export interface RecordGateNoticeOptions {
  threshold: number;
  failed: RecordRowInfo[];
  /** retry=正在自动重录；manual=等待人工重录；blocked=已阻止提交。 */
  phase: 'retry' | 'manual' | 'blocked';
  round?: number;
  rounds?: number;
}

function noticeHtml(options: RecordGateNoticeOptions): string {
  const { threshold, failed, phase, round, rounds } = options;
  const list = failed
    .slice(0, 6)
    .map(
      (row) =>
        `<li style="margin:2px 0">第 ${row.index} 条 · ${row.score ?? '未评分'} 分 · ${
          row.label ? row.label.replace(/[<>&]/g, '') : '（无文本）'
        }</li>`,
    )
    .join('');
  const more =
    failed.length > 6 ? `<div style="opacity:.8">…另有 ${failed.length - 6} 条</div>` : '';
  const stage =
    phase === 'retry'
      ? `正在自动重录（第 ${round ?? 1}/${rounds ?? 1} 轮），重录后自动复检`
      : phase === 'manual'
        ? '也可以直接手动重录，脚本会持续复检，全部达标后自动继续'
        : '已阻止提交：请手动重录并点「重新检测」';
  return `
    <div style="font:600 13px/1.5 system-ui,sans-serif;color:#d93025;margin-bottom:4px">
      录音评分未达标（通过线 ${threshold} 分）
    </div>
    <ul style="margin:0 0 6px 16px;padding:0;font:12px/1.5 system-ui,sans-serif;color:#333">${list}</ul>
    ${more}
    <div style="font:12px/1.5 system-ui,sans-serif;color:#555;margin-bottom:8px">${stage}</div>
    <div style="display:flex;gap:8px">
      <button data-unipus-gate="recheck" style="flex:1;cursor:pointer;border:0;border-radius:6px;background:#1a73e8;color:#fff;font:600 12px/1.6 system-ui,sans-serif;padding:4px 8px">重新检测</button>
      <button data-unipus-gate="skip" style="flex:1;cursor:pointer;border:1px solid #dadce0;border-radius:6px;background:#fff;color:#5f6368;font:600 12px/1.6 system-ui,sans-serif;padding:4px 8px">本次跳过</button>
    </div>
  `;
}

/** 右下角提示卡片：列出未通过的条目、当前阶段与两个兜底按钮。 */
export function showRecordGateNotice(
  doc: Document,
  options: RecordGateNoticeOptions,
): HTMLElement | null {
  const body = doc.body;
  if (!body) return null;
  const signature = `${options.phase}|${options.round ?? 0}|${options.threshold}|${options.failed
    .map((row) => `${row.index}:${row.score ?? 'x'}`)
    .join(',')}`;
  let notice = doc.getElementById(GATE_NOTICE_ID);
  if (notice && notice.dataset.signature === signature) return notice as HTMLElement;
  if (!notice) {
    notice = doc.createElement('div');
    notice.id = GATE_NOTICE_ID;
    (notice as HTMLElement).style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:2147483001;max-width:340px;background:#fff;' +
      'border:1px solid #f3b7b2;border-left:4px solid #d93025;border-radius:10px;padding:10px 12px;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.18);';
    body.appendChild(notice);
  }
  notice.innerHTML = noticeHtml(options);
  notice.dataset.phase = options.phase;
  notice.dataset.signature = signature;
  notice
    .querySelector('[data-unipus-gate="skip"]')
    ?.addEventListener('click', () => {
      (doc.documentElement.dataset as Record<string, string>)[SKIP_FLAG] = '1';
      notice?.remove();
    });
  notice
    .querySelector('[data-unipus-gate="recheck"]')
    ?.addEventListener('click', () => {
      delete (doc.documentElement.dataset as Record<string, string>)[SKIP_FLAG];
      notice?.remove();
    });
  return notice as HTMLElement;
}

export function clearRecordGateNotice(doc: Document): void {
  doc.getElementById(GATE_NOTICE_ID)?.remove();
}

/** 用户点了「本次跳过」：本轮不再拦截提交。 */
export function recordGateSkipped(doc: Document): boolean {
  return (doc.documentElement.dataset as Record<string, string>)[SKIP_FLAG] === '1';
}

export function resetRecordGateSkip(doc: Document): void {
  delete (doc.documentElement.dataset as Record<string, string>)[SKIP_FLAG];
}

/** 日志/失败原因用的一句话描述。 */
export function describeFailedRows(rows: RecordRowInfo[]): string {
  return rows
    .slice(0, 5)
    .map((row) => `第 ${row.index} 条 ${row.score ?? '未评分'} 分`)
    .join('，');
}
