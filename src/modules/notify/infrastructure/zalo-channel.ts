import type { NotifyChannel } from '../application/notify-ports';
import { NotifyError, optionalToken } from '../domain/notify-settings';

const base = 'https://bot-api.zaloplatforms.com/bot';
const pollTimeout = 5;

function provider(message: string) {
  return new NotifyError(message, 'provider');
}

export class ZaloChannel implements NotifyChannel {
  readonly id = 'zalo';

  constructor(private readonly request: typeof fetch = fetch) {}

  private async call(
    token: string,
    method: string,
    body: object = {},
  ): Promise<unknown> {
    const safeToken = optionalToken(token);
    let response: Response;
    try {
      response = await this.request(`${base}${safeToken}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw provider('Không thể kết nối với Zalo.');
    }
    if (method === 'getUpdates' && response.status === 408) return [];
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw provider(
        `Zalo trả về phản hồi không hợp lệ (HTTP ${response.status}).`,
      );
    }
    if (data && typeof data === 'object' && 'ok' in data) {
      const error = 'error_code' in data ? data.error_code : undefined;
      const code =
        typeof error === 'number' ||
        (typeof error === 'string' && /^-?\d+$/.test(error))
          ? Number(error)
          : response.status;
      if (method === 'getUpdates' && code === 408) return [];
      if (response.ok && data.ok === true)
        return 'result' in data ? data.result : undefined;
      throw provider(`Zalo trả về lỗi ${code}.`);
    }
    throw provider(
      `Zalo trả về phản hồi không hợp lệ (HTTP ${response.status}).`,
    );
  }

  async verify(token: string) {
    const result = await this.call(token, 'getMe');
    if (result && typeof result === 'object') {
      for (const key of ['account_name', 'display_name', 'name', 'id']) {
        const value: unknown = Reflect.get(result, key);
        if (typeof value === 'string' && value.trim())
          return { botName: value.trim().slice(0, 255) };
        if (typeof value === 'number' && Number.isSafeInteger(value))
          return { botName: String(value) };
      }
    }
    throw provider('Zalo không trả về thông tin bot.');
  }

  async send(token: string, chatId: string, text: string) {
    let chunk = '';
    for (const character of text) {
      if (chunk.length + character.length > 2000) {
        await this.call(token, 'sendMessage', { chat_id: chatId, text: chunk });
        chunk = '';
      }
      chunk += character;
    }
    if (chunk)
      await this.call(token, 'sendMessage', { chat_id: chatId, text: chunk });
  }

  async setWebhook(token: string, url: string, secret: string) {
    await this.call(token, 'setWebhook', { url, secret_token: secret });
  }

  async deleteWebhook(token: string) {
    await this.call(token, 'deleteWebhook');
  }

  getWebhookInfo(token: string) {
    return this.call(token, 'getWebhookInfo');
  }

  async poll(token: string, offset?: number): Promise<unknown[]> {
    const result = await this.call(token, 'getUpdates', {
      timeout: pollTimeout,
      offset,
    });
    const updates: unknown[] = Array.isArray(result)
      ? result
      : result
        ? [result]
        : [];
    return updates;
  }
}
