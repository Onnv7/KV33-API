import JSZip from 'jszip';
import {
  replaceText,
  setCell,
} from '../../daily-word/infrastructure/docx-filler';
import {
  markerText,
  placeholder,
} from '../../daily-word/infrastructure/docx-template';
import {
  childrenOf,
  copyElement,
  descendants,
  element,
  parseXml,
  visibleText,
  wordValue,
  xmlOf,
  type XmlElement,
  type XmlNode,
} from '../../daily-word/infrastructure/word-xml';
import {
  InspectionDocsError,
  type FacilityRow,
} from '../domain/inspection-docs';

const mainDocument = 'word/document.xml';
const partName = /^word\/(?:document|header[^/]*|footer[^/]*)\.xml$/;
const rowKey = 'ten_co_so';
const indexMarker = /^\s*(?:\{\s*STT\s*\}|\{\{\s*stt\s*\}\})?\s*$/i;

function rowValues(row: FacilityRow, index: number): Record<string, string> {
  return {
    stt: String(index + 1),
    ten_co_so: row.name,
    dia_chi: row.address,
    thoi_gian_kiem_tra: row.time,
    ghi_chu: row.note,
  };
}

function hasKey(node: XmlElement, key: string) {
  return [...markerText(node).matchAll(placeholder)].some(
    ([, found]) => found === key,
  );
}

function fillParagraphs(node: XmlElement, valueOf: (key: string) => string) {
  const paragraphs =
    node.name === 'w:p'
      ? [node, ...descendants(node, 'w:p')]
      : descendants(node, 'w:p');
  for (const paragraph of paragraphs)
    replaceText(paragraph, placeholder, ([, key]) => valueOf(key), false);
}

function writeCell(cell: XmlElement, value: string) {
  if (descendants(cell, 'w:t').length) {
    setCell(cell, value, false);
    return;
  }
  const paragraph = childrenOf(cell, 'w:p')[0];
  if (!paragraph) {
    setCell(cell, value, false);
    return;
  }
  const mark = childrenOf(
    childrenOf(paragraph, 'w:pPr')[0] ?? element('w:pPr', []),
    'w:rPr',
  )[0];
  const properties = mark
    ? [
        element(
          'w:rPr',
          copyElement(mark).children.filter(
            (child) =>
              typeof child === 'string' ||
              ![
                'w:ins',
                'w:del',
                'w:moveFrom',
                'w:moveTo',
                'w:rPrChange',
              ].includes(child.name),
          ),
        ),
      ]
    : [];
  paragraph.children.push(element('w:r', [...properties, ...wordValue(value)]));
}

function fillRow(
  template: XmlElement,
  row: FacilityRow,
  index: number,
  values: Record<string, string>,
) {
  const copy = copyElement(template);
  const cells = childrenOf(copy, 'w:tc');
  const own = rowValues(row, index);
  const usesNote = hasKey(copy, 'ghi_chu');
  const blank = cells.map((cell) => indexMarker.test(visibleText(cell)));
  fillParagraphs(copy, (key) => own[key] ?? values[key] ?? '');
  if (cells.length && blank[0]) writeCell(cells[0], own.stt);
  const last = cells.length - 1;
  if (!usesNote && last > 0 && blank[last]) writeCell(cells[last], row.note);
  return copy;
}

function expandRows(
  document: XmlElement,
  rows: FacilityRow[],
  values: Record<string, string>,
) {
  for (const table of descendants(document, 'w:tbl')) {
    table.children = table.children.flatMap((child): XmlNode[] => {
      if (
        typeof child === 'string' ||
        child.name !== 'w:tr' ||
        !hasKey(child, rowKey)
      )
        return [child];
      return rows.map((row, index) => fillRow(child, row, index, values));
    });
  }
}

async function load(template: Buffer) {
  try {
    const zip = await JSZip.loadAsync(template);
    const main = zip.file(mainDocument);
    if (!main) throw new Error('Missing document XML');
    const parts: { name: string; xml: XmlElement }[] = [];
    for (const entry of Object.values(zip.files)) {
      if (entry.dir || !partName.test(entry.name)) continue;
      const xml = parseXml(await entry.async('string'));
      if (entry.name === mainDocument && !childrenOf(xml, 'w:document').length)
        throw new Error('Invalid Word document XML');
      parts.push({ name: entry.name, xml });
    }
    return { zip, parts };
  } catch {
    throw new InspectionDocsError('Tệp mẫu Word không hợp lệ.');
  }
}

export async function checkRegistrationTemplate(template: Buffer) {
  await load(template);
}

export async function fillRegistrationDocument(
  template: Buffer,
  values: Record<string, string>,
  rows?: FacilityRow[],
): Promise<Buffer> {
  const { zip, parts } = await load(template);
  for (const { name, xml } of parts) {
    if (rows) expandRows(xml, rows, values);
    fillParagraphs(xml, (key) => values[key] ?? '');
    zip.file(name, xmlOf(xml));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
