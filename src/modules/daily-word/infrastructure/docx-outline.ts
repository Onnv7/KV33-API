import type {
  Outline,
  OutlineBlock,
  OutlineSegment,
  OutlineTable,
  TemplateSettings,
} from '../domain/daily-word';
import type { EvaluatedReport } from '../domain/evaluation';
import { clearTableMarkers } from './docx-filler';
import {
  configurationWarnings,
  markerText,
  placeholder,
  shouldDropLine,
  tableMarkers,
  totalRowIndex,
} from './docx-template';
import { childrenOf, copyElement, type XmlElement } from './word-xml';

export function extractOutline(
  document: XmlElement,
  report: EvaluatedReport,
  { config, dropZeroLines }: Pick<TemplateSettings, 'config' | 'dropZeroLines'>,
): Pick<Outline, 'blocks' | 'warnings'> {
  const [root] = childrenOf(document, 'w:document');
  const [body] = root ? childrenOf(root, 'w:body') : [];
  if (!body) return { blocks: [], warnings: [] };

  const hasPlaceholder = (key: string) =>
    Object.hasOwn(config.placeholders, key);
  const hasTable = (key: string) => Object.hasOwn(config.tables, key);

  function segmentsOf(text: string): OutlineSegment[] {
    const segments: OutlineSegment[] = [];
    let offset = 0;
    for (const match of text.matchAll(placeholder)) {
      if (match.index > offset) {
        segments.push({ text: text.slice(offset, match.index) });
      }
      const [, key] = match;
      const configured = hasPlaceholder(key);
      const value = configured ? report.placeholders.get(key) : undefined;
      segments.push({
        key,
        value: value?.text ?? '',
        zero: value?.numericZero ?? false,
        configured,
      });
      offset = match.index + match[0].length;
    }
    if (offset < text.length) segments.push({ text: text.slice(offset) });
    return segments;
  }

  function templateRow(row: XmlElement) {
    return {
      generated: false,
      cells: childrenOf(row, 'w:tc').map((cell) =>
        segmentsOf(childrenOf(cell, 'w:p').map(markerText).join('\n')),
      ),
    };
  }

  function outlineTable(table: XmlElement): OutlineTable {
    const rows = childrenOf(table, 'w:tr');
    const [marker] = tableMarkers(rows);
    if (!marker) {
      return {
        kind: 'table',
        key: null,
        removed: false,
        rows: rows.map(templateRow),
      };
    }

    const { key, index } = marker;
    const markerRow = copyElement(marker.row);
    clearTableMarkers(markerRow);
    const generated = report.tables.get(key)?.rows ?? [];
    const totalIndex = totalRowIndex(rows, index);
    return {
      kind: 'table',
      key,
      removed:
        hasTable(key) &&
        config.tables[key].whenEmpty === 'remove' &&
        !generated.length,
      rows: [
        ...rows.slice(0, index).map(templateRow),
        templateRow(markerRow),
        ...generated.map((row) => ({
          generated: true,
          cells: row.map((text) => [{ text }]),
        })),
        ...(totalIndex === -1 ? [] : rows.slice(totalIndex).map(templateRow)),
      ],
    };
  }

  const blocks: OutlineBlock[] = [];
  for (const child of body.children) {
    if (typeof child === 'string') continue;
    if (child.name === 'w:p') {
      const text = markerText(child);
      if (text) {
        blocks.push({
          kind: 'paragraph',
          segments: segmentsOf(text),
          dropped: shouldDropLine(text, report.placeholders, dropZeroLines),
        });
      }
    } else if (child.name === 'w:tbl') {
      blocks.push(outlineTable(child));
    }
  }
  return {
    blocks,
    warnings: configurationWarnings(body, hasPlaceholder, hasTable),
  };
}
