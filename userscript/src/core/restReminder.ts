/**
 * 平台「请休息一会儿再学习」提醒弹窗。
 *
 * 连续在线到一定时长后，U 校园会弹一个模态框挡住页面，按钮文案是「我已知晓」。
 * 这里只做两件事：认出它、点掉它。点掉之后由调用方按配置休息（默认 5 分钟）——
 * 平台按真实在线时长统计，休息期间停手比继续无效点击更稳。
 */
import { cleanText, elementText, isReallyVisible, safeClick } from '../browser/domUtils';

/** 只有带这些词的弹窗才算休息提醒，避免把「确认提交」之类误点掉。 */
export const REST_TEXT =
  /休息|疲劳|护眼|用眼|久坐|注意身体|休息一下|take a break|take a rest|rest for a while/i;

/** 确认按钮文案：平台固定用「我已知晓」，其余做兜底。 */
export const REST_ACK_TEXT = /我已知晓|已知晓|我知道了|知道了|好的|确定|继续学习|ok/i;

const DIALOG_SELECTOR = [
  '[role="dialog"]',
  '.el-dialog',
  '.el-dialog__wrapper',
  '.el-message-box',
  '.ant-modal',
  '.ant-modal-wrap',
  '.layui-layer',
  '[class*="dialog"]',
  '[class*="modal"]',
  '[class*="popup"]',
  '[class*="mask"]',
].join(', ');

const BUTTON_SELECTOR = 'button, a, [role="button"], [class*="btn"], [class*="button"]';

/** 弹窗正文上限：模态框里不会有长文，超过这个长度基本是整页容器。 */
const MAX_DIALOG_TEXT = 600;

export interface RestReminderHit {
  /** 承载提醒文案的容器（弹窗根节点）。 */
  root: Element;
  /** 「我已知晓」按钮。 */
  button: Element;
  /** 提醒正文（已压缩空白）。 */
  text: string;
  /** 按钮文案。 */
  buttonText: string;
}

function ackButtonOf(root: Element, win?: Window | null): Element | null {
  const candidates = Array.from(root.querySelectorAll(BUTTON_SELECTOR));
  const matched = candidates.filter((node) => {
    const text = cleanText(elementText(node));
    if (!text || text.length > 12) return false;
    return REST_ACK_TEXT.test(text);
  });
  for (const node of matched) {
    if (!win || isReallyVisible(node, win)) return node;
  }
  return matched[0] ?? null;
}

/**
 * 找当前页面上的休息提醒。只认「可见 + 文案命中 + 有确认按钮」的模态框，
 * 三者缺一不点，避免误关正常对话框。
 */
export function detectRestReminder(
  scope: Document | Element | null | undefined,
  win?: Window | null,
): RestReminderHit | null {
  if (!scope) return null;
  const isDocument = typeof (scope as Document).body !== 'undefined' && !(scope as Element).tagName;
  const documentScope = isDocument ? (scope as Document) : ((scope as Element).ownerDocument ?? null);
  const containers = Array.from(scope.querySelectorAll(DIALOG_SELECTOR));
  // 弹窗常被 portal 到 body 末尾：站内容器里也要扫一遍。
  if (documentScope && (documentScope as unknown) !== (scope as unknown)) {
    containers.push(...Array.from(documentScope.querySelectorAll(DIALOG_SELECTOR)));
  }
  for (const node of containers) {
    if (win && !isReallyVisible(node, win)) continue;
    const text = cleanText(elementText(node));
    if (!text || text.length > MAX_DIALOG_TEXT) continue;
    if (!REST_TEXT.test(text)) continue;
    const button = ackButtonOf(node, win);
    if (!button) continue;
    return { root: node, button, text, buttonText: cleanText(elementText(button)) };
  }
  return null;
}

/** 点掉「我已知晓」。返回是否真的点到了。 */
export function acknowledgeRestReminder(
  hit: RestReminderHit | null | undefined,
  win?: Window | null,
): boolean {
  if (!hit) return false;
  return safeClick(hit.button, win) || safeClick(hit.button.parentElement, win);
}
