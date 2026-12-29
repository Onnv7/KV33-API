import type { TemplateMarkers } from '../domain/daily-word';
import type { EvaluatedValue } from '../domain/evaluation';
import {
  childrenOf,
  descendants,
  textOf,
  visibleText,
  type XmlElement,
} from './word-xml';

export const placeholder = /\{\{\s*([^{}]+?)\s*\}\}/g;
export const tableMarker = /\[BANG:\s*([^[\]]+?)\s*\]|\[KIEM_TRA_TABLE\]/g;
const markerKey = (match: RegExpMatchArray) => match[1] ?? 'kiem_tra';

export function textNodes(node: XmlElement) {
  return descendants(
    node,
    'w:r',
    node.name === 'w:p' ? 'w:p' : 'w:tbl',
  ).flatMap((run) => childrenOf(run, 'w:t'));
}

export function markerText(node: XmlElement) {
  return textNodes(node).map(textOf).join('');
}

export function documentMarkers(documents: XmlElement[]): TemplateMarkers {
  const keys = new Set<string>();
  const tables = new Set<string>();
  for (const document of documents) {
    for (const paragraph of descendants(document, 'w:p')) {
      for (const [, key] of markerText(paragraph).matchAll(placeholder))
        keys.add(key);
    }
    for (const cell of descendants(document, 'w:tc')) {
      for (const match of markerText(cell).matchAll(tableMarker))
        tables.add(markerKey(match));
    }
  }
  return { keys: [...keys], tables: [...tables] };
}

export function configurationWarnings(
  document: XmlElement,
  hasPlaceholder: (key: string) => boolean,
  hasTable: (key: string) => boolean,
) {
  const markers = documentMarkers([document]);
  const warnings: string[] = [];
  for (const key of markers.keys) {
    if (!hasPlaceholder(key)) warnings.push(`Chưa cấu hình khóa “${key}”.`);
  }
  for (const key of markers.tables) {
    if (!hasTable(key)) warnings.push(`Chưa cấu hình bảng “${key}”.`);
  }
  return warnings;
}

export function shouldDropLine(
  text: string,
  values: ReadonlyMap<string, EvaluatedValue>,
  dropZeroLines: boolean,
) {
  if (!dropZeroLines) return false;
  const keys = [...text.matchAll(placeholder)];
  return (
    keys.length > 0 && keys.every(([, key]) => values.get(key)?.numericZero)
  );
}

export function tableMarkers(rows: XmlElement[]) {
  return rows.flatMap((row, index) =>
    childrenOf(row, 'w:tc').flatMap((cell) =>
      [...markerText(cell).matchAll(tableMarker)].map((match) => ({
        row,
        index,
        key: markerKey(match),
      })),
    ),
  );
}

export function totalRowIndex(rows: XmlElement[], markerIndex: number) {
  return rows.findIndex(
    (row, index) =>
      index > markerIndex && /tổng\s+cộng/iu.test(visibleText(row)),
  );
}
