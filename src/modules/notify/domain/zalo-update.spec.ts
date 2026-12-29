import { zaloMessage } from './zalo-update';

it('reads a private text message in the documented Zalo getUpdates shape', () => {
  expect(
    zaloMessage({
      ok: true,
      result: {
        event_name: 'message.text.received',
        message: {
          message_id: '2d758cb5e222177a4e35',
          date: 1750316131602,
          message_type: 'CHAT_TEXT',
          from: { id: 'user-1', display_name: 'Ted', is_bot: false },
          chat: { id: 'chat-1', chat_type: 'PRIVATE' },
          text: '/lienket 309471',
        },
      },
    }),
  ).toEqual({
    chatId: 'chat-1',
    messageId: '2d758cb5e222177a4e35',
    text: '/lienket 309471',
    displayName: 'Ted',
  });
});

it('ignores group chats', () => {
  expect(
    zaloMessage({
      message: {
        chat: { id: 'group-1', chat_type: 'GROUP' },
        from: { id: 'user-1', is_bot: false },
        text: 'hi',
      },
    }),
  ).toBeNull();
});
