import { ZaloChannel } from './zalo-channel';

const fetchMock = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const channel = new ZaloChannel(fetchMock);

function respond(payload: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(payload), { status }),
  );
}

function request(method: string, body: object) {
  expect(fetchMock).toHaveBeenCalledWith(
    'https://bot-api.zaloplatforms.com/bot123:abc/' + method,
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => fetchMock.mockReset());

it('verifies credentials and registers or deletes the webhook', async () => {
  respond({ ok: true, result: { account_name: 'Bot KV33' } });
  await expect(channel.verify('123:abc')).resolves.toEqual({
    botName: 'Bot KV33',
  });
  request('getMe', {});

  respond({ ok: true });
  await channel.setWebhook('123:abc', 'https://example.com/hook', 'secret');
  request('setWebhook', {
    url: 'https://example.com/hook',
    secret_token: 'secret',
  });

  respond({ ok: true });
  await channel.deleteWebhook('123:abc');
  request('deleteWebhook', {});
});

it('splits messages at 2000 without breaking surrogate pairs', async () => {
  respond({ ok: true });
  respond({ ok: true });
  const prefix = 'a'.repeat(1999);
  await channel.send('123:abc', 'chat', prefix + '📄');
  request('sendMessage', { chat_id: 'chat', text: prefix });
  request('sendMessage', { chat_id: 'chat', text: '📄' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('handles polling timeouts and exposes updates with an optional offset', async () => {
  respond({ ok: false, error_code: 408 }, 408);
  await expect(channel.poll('123:abc')).resolves.toEqual([]);
  request('getUpdates', { timeout: 5 });

  const update = { update_id: 17, message: { text: '/help' } };
  respond({ ok: true, result: update });
  await expect(channel.poll('123:abc', 17)).resolves.toEqual([update]);
  request('getUpdates', { timeout: 5, offset: 17 });
});

it('rejects Zalo and network errors without exposing credentials', async () => {
  respond({ ok: false, error_code: 401, description: 'token 123:abc' });
  await expect(channel.verify('123:abc')).rejects.toThrow(
    'Zalo trả về lỗi 401.',
  );
  fetchMock.mockRejectedValueOnce(new Error('https://example.com/123:abc'));
  await expect(channel.verify('123:abc')).rejects.toThrow(
    'Không thể kết nối với Zalo.',
  );
});
