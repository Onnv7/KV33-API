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
import { blockedReason } from './docx-text-patch';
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

  function cellTexts(row: XmlElement) {
    return childrenOf(row, 'w:tc').map((cell) =>
      childrenOf(cell, 'w:p').map(markerText).join('\n'),
    );
  }

  function cellLocks(row: XmlElement) {
    return childrenOf(row, 'w:tc').map(
      (cell) =>
        childrenOf(cell, 'w:p')
          .filter((paragraph) => markerText(paragraph))
          .map(blockedReason)
          .find(Boolean) ?? null,
    );
  }

  function templateRow(
    row: XmlElement,
    index: number,
    texts = cellTexts(row),
    locked = cellLocks(row),
  ) {
    return {
      generated: false,
      row: index,
      texts,
      locked,
      cells: cellTexts(row).map(segmentsOf),
    };
  }

  function outlineTable(table: XmlElement, body: number): OutlineTable {
    const rows = childrenOf(table, 'w:tr');
    const [marker] = tableMarkers(rows);
    if (!marker) {
      return {
        kind: 'table',
        body,
        key: null,
        removed: false,
        rows: rows.map((row, index) => templateRow(row, index)),
      };
    }

    const { key, index } = marker;
    const markerRow = copyElement(marker.row);
    clearTableMarkers(markerRow);
    const generated = report.tables.get(key)?.rows ?? [];
    const totalIndex = totalRowIndex(rows, index);
    return {
      kind: 'table',
      body,
      key,
      removed:
        hasTable(key) &&
        config.tables[key].whenEmpty === 'remove' &&
        !generated.length,
      rows: [
        ...rows.slice(0, index).map((row, at) => templateRow(row, at)),
        templateRow(
          markerRow,
          index,
          cellTexts(marker.row),
          cellLocks(marker.row),
        ),
        ...generated.map((row) => ({
          generated: true,
          row: null,
          texts: null,
          locked: null,
          cells: row.map((text) => [{ text }]),
        })),
        ...(totalIndex === -1
          ? []
          : rows
              .slice(totalIndex)
              .map((row, at) => templateRow(row, totalIndex + at))),
      ],
    };
  }

  const blocks: OutlineBlock[] = [];
  body.children
    .filter((child): child is XmlElement => typeof child !== 'string')
    .forEach((child, index) => {
      if (child.name === 'w:p') {
        const text = markerText(child);
        if (text) {
          blocks.push({
            kind: 'paragraph',
            path: { kind: 'paragraph', body: index },
            text,
            locked: blockedReason(child),
            segments: segmentsOf(text),
            dropped: shouldDropLine(text, report.placeholders, dropZeroLines),
          });
        }
      } else if (child.name === 'w:tbl') {
        blocks.push(outlineTable(child, index));
      }
    });
  return {
    blocks,
    warnings: configurationWarnings(body, hasPlaceholder, hasTable),
  };
}
