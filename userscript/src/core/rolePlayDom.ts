/**
 * 角色扮演（Role-play）页面结构识别。
 *
 * 平台这套题型至少有两屏，而且两屏的 DOM 完全不同：
 *
 * 1. **Step 1 / Choose a role** —— 两个圆形按钮 A、B（下方各一个 radio）。
 *    这一屏**没有任何录音按钮**，解析器如果只找录音控件就会「未检测到题目」；
 *    停在 Step 1 也永远不会出现 `.role-reply`，作答器会直接判失败。
 * 2. **Step 2 / Start role-play** —— 右上角一排图标（试听 / 麦克风 / 声波），
 *    下方 Score 列表逐行 `A 台词` / `B 台词`。
 *
 * 因此「点角色」必须发生在解析之前，且角色名要从 UI 上读回来，才能只念本人台词。
 * 本模块只做纯 DOM 识别与点击，不含等待/重试逻辑（由调用方驱动）。
 */

import { cleanText, elementText, isReallyVisible, jsMouseClick, safeClick } from '../browser/domUtils';
import { RECORD_BUTTON_SELECTOR } from './recordScores';

export interface RoleChoice {
  /** 大写角色名：`A` / `B`（页面上可能还有第三人称，按实际文本返回）。 */
  role: string;
  /** 真正要点的节点（圆形按钮 / label / radio 外层）。 */
  element: Element;
}

export interface RolePlayLine {
  role: string;
  text: string;
  element: Element;
}

const ROLE_ONLY = /^[A-Z]$/;
const ROLE_LINE = /^([A-Z])\s*[.、:：)]?\s*([A-Za-z][\s\S]{3,})$/;
const MAX_LINE_TEXT = 400;

const ROLE_CHOICE_SELECTORS = [
  '.role-list label',
  '.role-list li',
  '.role-list [class*="item"]',
  '[class*="role-list"] label',
  '[class*="role-list"] li',
  '[class*="role-list"] [class*="item"]',
  '[class*="roles"] [class*="item"]',
  '[class*="role"] [class*="avatar"]',
  '[class*="role"] [class*="item"]',
];

const ROLE_LINE_SELECTORS = [
  '.list-item-review',
  '.role-reply li',
  '.role-play-quiz li',
  '[class*="list-item"]',
  '[class*="sentence-item"]',
  '[class*="dialogue"] [class*="item"]',
];

/**
 * 角色扮演根节点：优先 `.role-play-wrapper`，否则退到含
 * 「Choose a role / Start role-play」的 `.layoutBody-container`。
 *
 * 传入 `body` 时会遍历所有内容容器，取真正带提示语的那一个
 * （页面上常有多个 `.layoutBody-container`，取第一个必错）。
 */
export function rolePlayRootOf(scope: Element | null | undefined): Element | null {
  if (!scope || typeof scope.querySelector !== 'function') return null;
  const wrapper = scope.querySelector('.role-play-wrapper');
  if (wrapper) return wrapper;
  if (!isRolePlayPage(scope)) return null;
  let best: Element | null = null;
  for (const container of Array.from(scope.querySelectorAll('.layoutBody-container'))) {
    if (!isRolePlayPage(container)) continue;
    // 取最内层（同时匹配的父子容器里，子节点更精确）
    if (!best || best.contains(container)) best = container;
  }
  if (best) return best;
  return scope.closest('.layoutBody-container') ?? scope;
}

/** 页面文本说明这是角色扮演题，且当前可能仍停在选角色那一屏。 */
export function isRolePlayPage(scope: Element | null | undefined): boolean {
  if (!scope) return false;
  const text = cleanText(elementText(scope));
  return /choose a role|select a role|start role-?play/i.test(text);
}

function clickableOf(element: Element): Element {
  let node: Element | null = element;
  for (let depth = 0; node && depth < 4; depth += 1) {
    if (
      node.matches?.('button, label, a, li, [role="button"], [role="radio"]') ||
      (node as HTMLElement).onclick
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return element;
}

/** 从一个候选节点里读角色名（文本 / 子 label / 内部 radio value）。 */
function roleLabelOf(element: Element): string | null {
  const own = cleanText(elementText(element));
  if (ROLE_ONLY.test(own)) return own;
  for (const node of element.querySelectorAll('label, span, b, strong, em')) {
    const text = cleanText(elementText(node));
    if (ROLE_ONLY.test(text)) return text;
  }
  for (const input of element.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
    const value = cleanText(String(input.getAttribute('value') ?? input.getAttribute('data-value') ?? ''));
    if (ROLE_ONLY.test(value)) return value;
    const sibling = input.nextElementSibling ?? input.previousElementSibling;
    const siblingText = cleanText(sibling ? elementText(sibling) : '');
    if (ROLE_ONLY.test(siblingText)) return siblingText;
  }
  return null;
}

function sizeOf(element: Element): { width: number; height: number } {
  const rect = element.getBoundingClientRect?.();
  if (!rect) return { width: 0, height: 0 };
  return { width: Math.abs(rect.width), height: Math.abs(rect.height) };
}

/** 可见性判断：JSDOM 里所有尺寸为 0，此时只做 DOM 可见性检查。 */
function usable(element: Element, win?: Window | null): boolean {
  if (win && !isReallyVisible(element, win)) return false;
  const { width, height } = sizeOf(element);
  if (width === 0 && height === 0) return true;
  return width >= 12 && height >= 12 && width <= 320 && height <= 320;
}

/** 当前页可选的角色按钮（A / B），去重后按页面顺序。 */
export function roleChoicesOf(root: Element, win?: Window | null): RoleChoice[] {
  const choices: RoleChoice[] = [];
  const seen = new Set<Element>();
  const push = (role: string, target: Element): void => {
    if (seen.has(target)) return;
    seen.add(target);
    choices.push({ role: role.toUpperCase(), element: target });
  };

  for (const selector of ROLE_CHOICE_SELECTORS) {
    for (const node of Array.from(root.querySelectorAll(selector))) {
      if (!usable(node, win)) continue;
      const role = roleLabelOf(node);
      if (role) push(role, clickableOf(node));
    }
    if (choices.length >= 2) return choices;
  }

  // 文本兜底：直接找文本恰好是 A / B 的小节点，归一到最近的可点祖先。
  // 圆形图标里常是 `<div class="avatar">A</div>` + 下方 `<label><input>A</label>`，
  // 两者都会命中；`seen` 按元素去重，同一角色只保留先出现的一个。
  const perRole = new Map<string, Element>();
  for (const node of Array.from(root.querySelectorAll('div, span, button, label, li, a, p'))) {
    const text = cleanText(elementText(node));
    if (!ROLE_ONLY.test(text)) continue;
    if (!usable(node, win)) continue;
    const target = clickableOf(node);
    if (!perRole.has(text)) perRole.set(text, target);
  }
  for (const [role, target] of perRole) {
    if (!seen.has(target)) push(role, target);
  }
  return choices;
}

/** 已经选中了哪个角色（radio checked / active 样式 / aria-checked）。 */
export function selectedRoleOf(root: Element): string | null {
  for (const input of Array.from(
    root.querySelectorAll('input[type="radio"]:checked, input[type="checkbox"]:checked'),
  )) {
    const value = cleanText(String(input.getAttribute('value') ?? ''));
    if (ROLE_ONLY.test(value)) return value;
    const label = input.closest('label') ?? input.parentElement;
    const text = cleanText(label ? elementText(label) : '');
    const match = /(?:^|\s)([A-Z])(?:\s|$)/.exec(text);
    if (match) return match[1];
  }
  for (const node of Array.from(
    root.querySelectorAll(
      '.active, .selected, .is-active, .is-selected, [aria-checked="true"], [aria-selected="true"]',
    ),
  )) {
    const text = cleanText(elementText(node));
    if (ROLE_ONLY.test(text)) return text;
  }
  // Step 2 只留一行说明文字：`Step 1. Choose a role: A`，没有 radio 也没有高亮样式。
  const pageText = cleanText(elementText(root));
  const hint = /choose a role\s*[.：:]\s*([A-Z])\b/i.exec(pageText);
  if (hint) return hint[1].toUpperCase();
  // 老结构：`.role-list label` 文本形如 `A. Speaker A`。
  const legacy = root.querySelector('.role-list label, .role-list .label');
  if (legacy) {
    const match = /^([A-Z])(?:[.、:：]|\s)/.exec(cleanText(elementText(legacy)));
    if (match) return match[1];
  }
  return null;
}

/**
 * 需要点一次角色按钮：页面上还有 A / B 可选且当前没有选中态。
 * 返回是否发生了点击。
 */
export function needsRoleChoice(root: Element, win?: Window | null): boolean {
  if (selectedRoleOf(root)) return false;
  if (!/choose a role/i.test(cleanText(elementText(root)))) return false;
  return roleChoicesOf(root, win).length > 0;
}

/** 点选角色，返回目标角色；找不到按钮返回 null。 */
export function chooseRole(
  root: Element,
  prefer: string,
  win?: Window | null,
): RoleChoice | null {
  const wanted = String(prefer ?? 'A').trim().toUpperCase() || 'A';
  const choices = roleChoicesOf(root, win);
  if (!choices.length) return null;
  const selected = selectedRoleOf(root);
  if (selected) {
    return choices.find((choice) => choice.role === selected) ?? { role: selected, element: choices[0].element };
  }
  const target = choices.find((choice) => choice.role === wanted) ?? choices[0];
  if (!(safeClick(target.element, win) || jsMouseClick(target.element, win))) {
    // 有些实现把点击绑在内部圆形图标上，外层 label 无效，再点一次内层。
    safeClick(target.element.querySelector('div, span, img') ?? target.element, win) ||
      jsMouseClick(target.element, win);
  }
  return target;
}

/** Score 列表里的台词行（`A Did you go…` / `B Yes, I did.`）。 */
export function rolePlayLinesOf(root: Element, win?: Window | null): RolePlayLine[] {
  const lines: RolePlayLine[] = [];
  const seen = new Set<string>();
  const collect = (selector: string, skipRoleList = false): void => {
    for (const node of Array.from(root.querySelectorAll(selector))) {
      if (skipRoleList && node.closest('.role-list, [class*="role-list"]')) continue;
      if (win && !isReallyVisible(node, win)) continue;
      const raw = cleanText(elementText(node));
      if (!raw || raw.length > MAX_LINE_TEXT) continue;
      const match = ROLE_LINE.exec(raw);
      if (!match) continue;
      const text = cleanText(match[2]);
      if (text.length < 4) continue;
      const key = `${match[1]}|${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({ role: match[1], text, element: node });
    }
  };
  for (const selector of ROLE_LINE_SELECTORS) collect(selector);
  if (!lines.length) {
    // 结构兜底：`li` 与普通 `div` 行都试一遍，靠「行文本以单个大写字母开头」判定。
    // 必须排除选角区：`A. Speaker A` 也是「字母 + 英文」，会被当成台词。
    collect('li', true);
    if (!lines.length) collect('div', true);
  }
  return lines;
}

/** 本人要念的行；拿不到角色时退回全部行（至少不会 0 条）。 */
export function rolePlayTargetsOf(
  root: Element,
  role: string,
  win?: Window | null,
): RolePlayLine[] {
  const lines = rolePlayLinesOf(root, win);
  if (!role) return lines;
  const wanted = role.trim().toUpperCase();
  const mine = lines.filter((line) => line.role === wanted);
  return mine.length ? mine : lines;
}

/** Step 2 的录音入口：录音按钮优先，其次是 Start role-play 那一排图标。 */
export function rolePlayRecordEntryOf(root: Element, win?: Window | null): Element | null {
  // 老结构（`.role-reply .record-seat`）是每个座位一个录音按钮，先把它们找出来。
  for (const node of Array.from(root.querySelectorAll('.role-reply .record-seat, .record-seat'))) {
    if (!win || isReallyVisible(node, win)) return node;
  }
  for (const node of Array.from(root.querySelectorAll(RECORD_BUTTON_SELECTOR))) {
    if (!win || isReallyVisible(node, win)) return node;
  }
  for (const node of Array.from(root.querySelectorAll('button, [role="button"], [class*="icon"], [class*="btn"]'))) {
    if (win && !isReallyVisible(node, win)) continue;
    const hint = `${node.getAttribute('aria-label') ?? ''} ${node.getAttribute('title') ?? ''} ${node.className ?? ''}`;
    if (/record|mic|voice|speak/i.test(hint)) return node;
  }
  // 最后兜底：文本为 Start role-play 的那一行里，取最后一个可点图标。
  for (const node of Array.from(root.querySelectorAll('div, p, li, span'))) {
    const text = cleanText(elementText(node));
    if (text.length > 60 || !/start role-?play/i.test(text)) continue;
    const row = node.parentElement ?? node;
    const candidates = Array.from(
      row.querySelectorAll('button, [role="button"], [class*="icon"], [class*="btn"]'),
    );
    const last = candidates[candidates.length - 1];
    if (last) return last;
  }
  return null;
}
