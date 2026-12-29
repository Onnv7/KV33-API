import type { NotifyChannel, NotifyStore } from './notify-ports';
import { NotifyError } from '../domain/notify-settings';

export function deliveryError(error: unknown) {
  return error instanceof NotifyError
    ? error.message
    : 'Không thể xử lý yêu cầu của bot Zalo.';
}

export class NotifyDelivery {
  constructor(
    private readonly store: NotifyStore,
    private readonly channel: NotifyChannel,
  ) {}

  async send(
    token: string,
    chatId: string,
    accountId: string | null,
    kind: string,
    text: string,
  ) {
    const entry = {
      at: new Date(),
      accountId,
      kind,
      preview: Array.from(text).slice(0, 200).join(''),
    };
    try {
      await this.channel.send(token, chatId, text);
    } catch (error) {
      await this.store.log({
        ...entry,
        ok: false,
        error: deliveryError(error),
      });
      throw error;
    }
    await this.store.log({ ...entry, ok: true, error: null });
  }
}
