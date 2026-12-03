// @ts-expect-error jsdom 不附带 TypeScript 声明（项目约束：零新增依赖）
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { openCatalogTask } from '../src/browser/navigator';
import type { CatalogTask } from '../src/types/models';

const task: CatalogTask = {
  l1_idx: 0,
  l2_idx: -1,
  l1_title: 'Quiz',
  l2_title: '',
  display: 'Quiz',
  is_l2: false,
  is_compulsory: true,
  section: '',
  status: 'todo',
};

describe('目录导航宽限期', () => {
  it('播放器在验证窗口刚结束时挂载仍判定为已打开', async () => {
    const dom = new JSDOM(
      '<!doctype html><html><body><div class="taskItemInnerLayout">' +
        '<span class="taskTypeName">Quiz</span><span class="taskPassStateTip">未开始</span>' +
        '</div></body></html>',
      { url: 'https://ucloud.unipus.cn/app/cmgt/resource-detail/20000980824' },
    );
    const win = dom.window as unknown as Window & typeof globalThis;
    const doc = win.document;
    let time = 0;
    let sleeps = 0;
    const sleepFn = async (ms: number): Promise<void> => {
      time += ms;
      sleeps += 1;
      if (sleeps === 3) {
        const video = doc.createElement('video');
        doc.body.append(video);
      }
    };
    const result = await openCatalogTask(task, {
      doc,
      win,
      logger: () => undefined,
      verifyOpenMs: 300,
      nowFn: () => time,
      sleepFn,
    });
    expect(result).toBe('opened');
  });
});
