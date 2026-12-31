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
const stylesPart = 'word/styles.xml';
const blankValue = ' '.repeat(6);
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

function fillParagraphs(
  node: XmlElement,
  valueOf: (key: string) => string,
  red = false,
) {
  const paragraphs =
    node.name === 'w:p'
      ? [node, ...descendants(node, 'w:p')]
      : descendants(node, 'w:p');
  for (const paragraph of paragraphs)
    replaceText(paragraph, placeholder, ([, key]) => valueOf(key), red);
}

function writeCell(cell: XmlElement, value: string, red = false) {
  if (red || descendants(cell, 'w:t').length) {
    setCell(cell, value, red);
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

function attribute(node: XmlElement, name: string) {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(node.open)?.[1];
}

function propertyStyle(properties: XmlElement | undefined) {
  const style = properties && childrenOf(properties, 'w:pStyle')[0];
  return style ? attribute(style, 'w:val') : undefined;
}

function numberedStyles(styles: XmlElement | undefined) {
  const parents = new Map<string, string | undefined>();
  const numbered = new Set<string>();
  for (const style of styles ? descendants(styles, 'w:style') : []) {
    const id = attribute(style, 'w:styleId');
    if (!id) continue;
    const basedOn = childrenOf(style, 'w:basedOn')[0];
    parents.set(id, basedOn ? attribute(basedOn, 'w:val') : undefined);
    const properties = childrenOf(style, 'w:pPr')[0];
    if (properties && childrenOf(properties, 'w:numPr').length)
      numbered.add(id);
  }
  return (id: string | undefined) => {
    const seen = new Set<string>();
    while (id && !seen.has(id)) {
      if (numbered.has(id)) return true;
      seen.add(id);
      id = parents.get(id);
    }
    return false;
  };
}

function autoNumbered(
  cell: XmlElement,
  isNumberedStyle: (id: string | undefined) => boolean,
) {
  return childrenOf(cell, 'w:p').some((paragraph) => {
    const properties = childrenOf(paragraph, 'w:pPr')[0];
    return (
      (properties && childrenOf(properties, 'w:numPr').length > 0) ||
      isNumberedStyle(propertyStyle(properties))
    );
  });
}

function fillRow(
  template: XmlElement,
  row: FacilityRow,
  index: number,
  values: Record<string, string>,
  isNumberedStyle: (id: string | undefined) => boolean,
  red: boolean,
) {
  const copy = copyElement(template);
  const cells = childrenOf(copy, 'w:tc');
  const own = rowValues(row, index);
  const usesNote = hasKey(copy, 'ghi_chu');
  const blank = cells.map((cell) => indexMarker.test(visibleText(cell)));
  const numbered = cells.length > 0 && autoNumbered(cells[0], isNumberedStyle);
  fillParagraphs(
    copy,
    (key) => (key === 'stt' && numbered ? '' : (own[key] ?? values[key] ?? '')),
    red,
  );
  if (cells.length && blank[0] && !numbered) writeCell(cells[0], own.stt, red);
  const last = cells.length - 1;
  if (!usesNote && last > 0 && blank[last])
    writeCell(cells[last], row.note, red);
  return copy;
}

function expandRows(
  document: XmlElement,
  rows: FacilityRow[],
  values: Record<string, string>,
  isNumberedStyle: (id: string | undefined) => boolean,
  red: boolean,
) {
  for (const table of descendants(document, 'w:tbl')) {
    table.children = table.children.flatMap((child): XmlNode[] => {
      if (
        typeof child === 'string' ||
        child.name !== 'w:tr' ||
        !hasKey(child, rowKey)
      )
        return [child];
      return rows.map((row, index) =>
        fillRow(child, row, index, values, isNumberedStyle, red),
      );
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
    const styles = zip.file(stylesPart);
    const isNumberedStyle = numberedStyles(
      styles ? parseXml(await styles.async('string')) : undefined,
    );
    return { zip, parts, isNumberedStyle };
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
  red = false,
): Promise<Buffer> {
  const { zip, parts, isNumberedStyle } = await load(template);
  const fields = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, value || blankValue]),
  );
  for (const { name, xml } of parts) {
    if (rows) expandRows(xml, rows, fields, isNumberedStyle, red);
    fillParagraphs(xml, (key) => fields[key] ?? blankValue, red);
    zip.file(name, xmlOf(xml));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
