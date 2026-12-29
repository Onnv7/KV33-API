import { NotifyError } from '../domain/notify-settings';
import type {
  ChannelSettings,
  NotifyChannel,
  NotifyStore,
} from './notify-ports';
import { initialSettings } from './notify-ports';
import type { NotifyDelivery } from './notify-delivery';
import type { NotifyRenderer } from './notify-renderer';
import { NotifyService } from './notify-service';

function service(channel: Partial<NotifyChannel>) {
  let saved: ChannelSettings = { ...initialSettings };
  const store = {
    changeSettings: async (
      change: (current: ChannelSettings) => Promise<ChannelSettings>,
    ) => {
      saved = await change(saved);
      return saved;
    },
  } as unknown as NotifyStore;
  const notify = new NotifyService(
    store,
    channel as NotifyChannel,
    {} as never,
    { publicUrl: null } as unknown as NotifyRenderer,
    {} as NotifyDelivery,
  );
  return { notify, saved: () => saved };
}

it('saves a polling bot even when Zalo rejects deleting a webhook that was never set', async () => {
  const { notify, saved } = service({
    verify: () => Promise.resolve({ botName: 'Bot KV33' }),
    deleteWebhook: () =>
      Promise.reject(new NotifyError('Zalo trả về lỗi 400.', 'provider')),
  });

  const view = await notify.updateSettings({
    token: '123456789:abcdefghijklmnop',
    enabled: true,
    mode: 'polling',
  });

  expect(view).toMatchObject({
    hasToken: true,
    enabled: true,
    botName: 'Bot KV33',
  });
  expect(saved().token).toBe('123456789:abcdefghijklmnop');
});
