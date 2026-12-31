import { DailyWordError, type TextEdit } from '../domain/daily-word';
import { markerText } from './docx-template';
import {
  childrenOf,
  descendants,
  escapeXml,
  textOf,
  type XmlElement,
} from './word-xml';

const changedMessage = 'Mẫu đã thay đổi, tải lại trang.';
const breaks = new Set(['w:tab', 'w:br', 'w:cr']);

export type TextEditFailure = (message: string) => Error;

function textRuns(paragraph: XmlElement) {
  return descendants(paragraph, 'w:r', 'w:p').flatMap((run) =>
    childrenOf(run, 'w:t').map((node) => ({ run, node })),
  );
}

export function blockedReason(paragraph: XmlElement) {
  const hasBreak = descendants(paragraph, 'w:r', 'w:p').some((run) =>
    run.children.some(
      (child) => typeof child !== 'string' && breaks.has(child.name),
    ),
  );
  if (hasBreak) {
    return 'Đoạn có tab hoặc ngắt dòng nên không sửa được ở đây; hãy sửa trong Word.';
  }
  if (!textRuns(paragraph).length) {
    return 'Đoạn không có chữ để sửa (chỉ có hình hoặc trường); hãy sửa trong Word.';
  }
  return null;
}

export function paragraphText(paragraph: XmlElement): string | null {
  return blockedReason(paragraph) === null ? markerText(paragraph) : null;
}

function setText(node: XmlElement, text: string) {
  if (node.open.endsWith('/>')) {
    node.open = node.open.replace(/\s*\/>$/, '>');
    node.close = '</w:t>';
  }
  if (/^\s|\s$/.test(text) && !/\sxml:space=/.test(node.open)) {
    node.open = node.open.replace(/>$/, ' xml:space="preserve">');
  }
  node.children = [escapeXml(text)];
}

export function patchParagraph(paragraph: XmlElement, next: string): void {
  const pieces = textRuns(paragraph);
  const parts = pieces.map(({ node }) => Array.from(textOf(node)));
  const before = parts.flat();
  const after = Array.from(next);

  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  ) {
    start++;
  }
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  if (start === before.length && start === after.length) return;

  const removedEnd = before.length - end;
  const inserted = after.slice(start, after.length - end).join('');
  const bounds: number[] = [];
  let offset = 0;
  for (const part of parts) {
    bounds.push(offset);
    offset += part.length;
  }
  const anchor =
    start === 0
      ? 0
      : parts.findIndex(
          (part, index) =>
            bounds[index] <= start - 1 &&
            start - 1 < bounds[index] + part.length,
        );

  pieces.forEach(({ run, node }, index) => {
    const part = parts[index];
    const from = bounds[index];
    const clamp = (value: number) => Math.min(part.length, Math.max(0, value));
    const text =
      part.slice(0, clamp(start - from)).join('') +
      (index === anchor ? inserted : '') +
      part.slice(clamp(removedEnd - from)).join('');
    if (text === part.join('')) return;
    if (text) setText(node, text);
    else run.children = run.children.filter((child) => child !== node);
  });
}

function editParagraph(
  paragraph: XmlElement,
  text: string,
  fail: TextEditFailure,
) {
  if (markerText(paragraph) === text) return;
  const reason = blockedReason(paragraph);
  if (reason) throw fail(reason);
  patchParagraph(paragraph, text);
}

function pathKey({ path }: TextEdit) {
  return path.kind === 'paragraph'
    ? `p:${path.body}`
    : `c:${path.body}:${path.row}:${path.cell}`;
}

export function bodyBlocks(documentXml: XmlElement): XmlElement[] | null {
  const [root] = childrenOf(documentXml, 'w:document');
  const [body] = root ? childrenOf(root, 'w:body') : [];
  return body
    ? body.children.filter(
        (child): child is XmlElement => typeof child !== 'string',
      )
    : null;
}

export function applyTextEdits(
  documentXml: XmlElement,
  edits: readonly TextEdit[],
  fail: TextEditFailure = (message) => new DailyWordError(message),
): void {
  const blocks = bodyBlocks(documentXml);
  if (!blocks) throw fail(changedMessage);
  const seen = new Set<string>();

  for (const edit of edits) {
    const key = pathKey(edit);
    if (seen.has(key)) throw fail('Mỗi chỗ chỉ được sửa một lần.');
    seen.add(key);

    const { path, expected, text } = edit;
    const block = blocks[path.body];
    if (path.kind === 'paragraph') {
      if (block?.name !== 'w:p' || markerText(block) !== expected)
        throw fail(changedMessage);
      if (text === expected) continue;
      if (text.includes('\n')) {
        throw fail('Không thêm dòng mới trong đoạn văn; hãy sửa trong Word.');
      }
      editParagraph(block, text, fail);
      continue;
    }

    const row =
      block?.name === 'w:tbl' ? childrenOf(block, 'w:tr')[path.row] : undefined;
    const cell = row ? childrenOf(row, 'w:tc')[path.cell] : undefined;
    const paragraphs = cell ? childrenOf(cell, 'w:p') : [];
    if (!cell || paragraphs.map(markerText).join('\n') !== expected)
      throw fail(changedMessage);
    if (text === expected) continue;
    const lines = text.split('\n');
    if (lines.length !== paragraphs.length) {
      throw fail('Không thêm hoặc bớt dòng trong ô; hãy sửa trong Word.');
    }
    paragraphs.forEach((paragraph, index) =>
      editParagraph(paragraph, lines[index], fail),
    );
  }
}
