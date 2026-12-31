import JSZip from 'jszip';
import type { TextEdit } from '../../daily-word/domain/daily-word';
import {
  cellLocks,
  cellTexts,
} from '../../daily-word/infrastructure/docx-outline';
import { markerText } from '../../daily-word/infrastructure/docx-template';
import {
  applyTextEdits,
  blockedReason,
  bodyBlocks,
} from '../../daily-word/infrastructure/docx-text-patch';
import {
  childrenOf,
  parseXml,
  xmlOf,
  type XmlElement,
} from '../../daily-word/infrastructure/word-xml';
import {
  InspectionDocsError,
  type TemplateBlock,
} from '../domain/inspection-docs';

const mainDocument = 'word/document.xml';
const invalidMessage = 'Tệp mẫu Word không hợp lệ.';

async function loadMain(file: Buffer) {
  try {
    const zip = await JSZip.loadAsync(file);
    const main = zip.file(mainDocument);
    if (!main) throw new Error('Missing document XML');
    const xml = parseXml(await main.async('string'));
    if (!bodyBlocks(xml)) throw new Error('Missing document body');
    return { zip, xml };
  } catch {
    throw new InspectionDocsError(invalidMessage);
  }
}

function rowLocks(row: XmlElement) {
  const locks = cellLocks(row);
  return childrenOf(row, 'w:tc').map((cell, index) => {
    if (locks[index]) return locks[index];
    const [first] = childrenOf(cell, 'w:p');
    return first && !childrenOf(cell, 'w:p').some(markerText)
      ? blockedReason(first)
      : null;
  });
}

function tableBlock(table: XmlElement, body: number): TemplateBlock {
  return {
    kind: 'table',
    body,
    rows: childrenOf(table, 'w:tr').map((row, index) => ({
      row: index,
      texts: cellTexts(row),
      locked: rowLocks(row),
    })),
  };
}

export async function registrationTemplateOutline(
  file: Buffer,
): Promise<TemplateBlock[]> {
  const { xml } = await loadMain(file);
  const blocks: TemplateBlock[] = [];
  (bodyBlocks(xml) ?? []).forEach((child, body) => {
    if (child.name === 'w:tbl') {
      blocks.push(tableBlock(child, body));
      return;
    }
    if (child.name !== 'w:p') return;
    const text = markerText(child);
    if (!text) return;
    blocks.push({
      kind: 'paragraph',
      path: { kind: 'paragraph', body },
      text,
      locked: blockedReason(child),
    });
  });
  return blocks;
}

export async function editRegistrationTemplate(
  file: Buffer,
  edits: readonly TextEdit[],
): Promise<Buffer> {
  const { zip, xml } = await loadMain(file);
  applyTextEdits(xml, edits, (message) => new InspectionDocsError(message));
  zip.file(mainDocument, xmlOf(xml));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
