import type { Chat } from './notify';

export type ZaloMessage = Chat & { messageId: string | null; text: string };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function identifier(value: unknown) {
  if (typeof value === 'number' && Number.isSafeInteger(value))
    return String(value);
  return typeof value === 'string' && value.trim() && value.length <= 191
    ? value
    : null;
}

export function updateBody(value: unknown) {
  const body = record(value);
  return record(body?.result) ?? body;
}

export function updateOffset(value: unknown) {
  const id = record(value)?.update_id ?? updateBody(value)?.update_id;
  if (typeof id !== 'number' && (typeof id !== 'string' || !/^\d+$/.test(id)))
    return null;
  const offset = Number(id) + 1;
  return Number.isSafeInteger(offset) && offset > 0 ? offset : null;
}

export function zaloMessage(value: unknown): ZaloMessage | null {
  const message = record(updateBody(value)?.message);
  const chat = record(message?.chat);
  const sender = record(message?.from);
  const rawType = chat?.chat_type ?? chat?.type;
  const chatType =
    typeof rawType === 'string' ? rawType.toLowerCase() : rawType;
  const chatId = identifier(chat?.id);
  if (
    !message ||
    !chatId ||
    typeof message.text !== 'string' ||
    message.text.length > 12000 ||
    sender?.is_bot ||
    (chatType && chatType !== 'private' && chatType !== 'user')
  )
    return null;
  const name = sender?.display_name ?? sender?.name ?? chat?.display_name;
  return {
    chatId,
    messageId: identifier(message.message_id),
    text: message.text,
    displayName:
      typeof name === 'string' ? name.trim().slice(0, 255) || null : null,
  };
}
