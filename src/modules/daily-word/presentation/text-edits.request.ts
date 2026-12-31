import {
  DailyWordError,
  maxTextEdits,
  type TextEdit,
  type TextPath,
} from '../domain/daily-word';
import { isRecord } from '../domain/placeholder-source';

const isIndex = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function textPath(value: unknown): TextPath | null {
  if (!isRecord(value) || !isIndex(value.body)) return null;
  if (value.kind === 'paragraph')
    return { kind: 'paragraph', body: value.body };
  if (value.kind === 'cell' && isIndex(value.row) && isIndex(value.cell)) {
    return {
      kind: 'cell',
      body: value.body,
      row: value.row,
      cell: value.cell,
    };
  }
  return null;
}

type Failure = (message: string) => Error;

function textEdit(value: unknown, fail: Failure): TextEdit {
  const path = isRecord(value) ? textPath(value.path) : null;
  if (
    !path ||
    !isRecord(value) ||
    typeof value.expected !== 'string' ||
    typeof value.text !== 'string'
  ) {
    throw fail('Nội dung sửa mẫu Word không hợp lệ.');
  }
  return { path, expected: value.expected, text: value.text };
}

export function textEdits(
  value: unknown,
  fail: Failure = (message) => new DailyWordError(message),
): TextEdit[] {
  const edits = isRecord(value) ? value.edits : undefined;
  if (
    !Array.isArray(edits) ||
    edits.length < 1 ||
    edits.length > maxTextEdits
  ) {
    throw fail(`Mỗi lần lưu cần từ 1 đến ${maxTextEdits} chỗ sửa.`);
  }
  return edits.map((edit) => textEdit(edit, fail));
}
