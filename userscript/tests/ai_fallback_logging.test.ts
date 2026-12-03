// AI 回落可观测性回归：请求端点/模型与错误码必须进工作台日志，且不能泄露 key。
import { describe, expect, it } from 'vitest';

import { OpenAICompatibleClient, type AiTransport } from '../src/api/aiClient';

const config = {
  api_key: 'SECRET_KEY_MUST_NOT_APPEAR',
  base_url: 'https://api.test/v1',
  model: 'fallback-model',
  max_tokens: 32768,
  temperature: 0.3,
};

describe('AI 回落日志', () => {
  it('401 错误记录模型、端点、HTTP 状态和完整错误体，且不泄露 api_key', async () => {
    const logs: string[] = [];
    const transport: AiTransport = async () => ({
      status: 401,
      text: '{"error":{"message":"invalid api key for fallback-model"}}',
    });
    const client = new OpenAICompatibleClient({
      config,
      transport,
      log: (message) => logs.push(message),
      sleep: async () => undefined,
      random: () => 0,
    });
    await expect(client.ask('q', { retryCount: 1 })).resolves.toBeNull();
    const joined = logs.join('\n');
    expect(joined).toContain('AI请求');
    expect(joined).toContain('model=fallback-model');
    expect(joined).toContain('https://api.test/v1/chat/completions');
    expect(joined).toContain('HTTP 401');
    expect(joined).toContain('invalid api key');
    expect(joined).not.toContain('SECRET_KEY_MUST_NOT_APPEAR');
  });

  it('成功响应记录答案长度', async () => {
    const logs: string[] = [];
    const transport: AiTransport = async () => ({
      status: 200,
      text: JSON.stringify({
        choices: [{ finish_reason: 'stop', message: { content: '1. A' } }],
      }),
    });
    const client = new OpenAICompatibleClient({
      config,
      transport,
      log: (message) => logs.push(message),
    });
    await expect(client.ask('q')).resolves.toBe('1. A');
    expect(logs.join('\n')).toContain('AI响应成功');
    expect(logs.join('\n')).toContain('4 字');
  });
});
