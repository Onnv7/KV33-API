import {
  DailyWordError,
  type TemplateMarkers,
  type TemplateSettings,
} from '../domain/daily-word';
import type { EvaluatedReport, EvaluatedValue } from '../domain/evaluation';
import {
  childrenOf,
  copyElement,
  descendants,
  element,
  textOf,
  visibleText,
  wordText,
  wordValue,
  type XmlElement,
  type XmlNode,
} from './word-xml';

const placeholder = /\{\{\s*([^{}]+?)\s*\}\}/g;
const tableMarker = /\[BANG:\s*([^[\]]+?)\s*\]|\[KIEM_TRA_TABLE\]/g;
const markerKey = (match: RegExpMatchArray) => match[1] ?? 'kiem_tra';

function textNodes(node: XmlElement) {
  return descendants(
    node,
    'w:r',
    node.name === 'w:p' ? 'w:p' : 'w:tbl',
  ).flatMap((run) => childrenOf(run, 'w:t'));
}

function markerText(node: XmlElement) {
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

function redRun(
  run: XmlElement,
  properties: XmlElement | undefined,
  value: string,
) {
  const existing =
    properties?.children.filter(
      (child) => typeof child === 'string' || child.name !== 'w:color',
    ) ?? [];
  const color = {
    name: 'w:color',
    open: '<w:color w:val="FF0000"/>',
    children: [],
    close: '',
  };
  const afterColor = new Set([
    'w:spacing',
    'w:w',
    'w:kern',
    'w:position',
    'w:sz',
    'w:szCs',
    'w:highlight',
    'w:u',
    'w:effect',
    'w:bdr',
    'w:shd',
    'w:fitText',
    'w:vertAlign',
    'w:rtl',
    'w:cs',
    'w:em',
    'w:lang',
    'w:eastAsianLayout',
    'w:specVanish',
    'w:oMath',
    'w:rPrChange',
  ]);
  const index = existing.findIndex(
    (child) => typeof child !== 'string' && afterColor.has(child.name),
  );
  existing.splice(index === -1 ? existing.length : index, 0, color);
  return {
    ...run,
    children: [element('w:rPr', existing), ...wordValue(value)],
  };
}

type TextRange = {
  node: XmlElement;
  start: number;
  end: number;
};
type Substitution = { start: number; end: number; value: string };

function replaceText(
  paragraph: XmlElement,
  pattern: RegExp,
  valueOf: (match: RegExpMatchArray) => string,
  red: boolean,
) {
  const spans: TextRange[] = [];
  const edits = new Map<XmlElement, Substitution[]>();
  let text = '';
  for (const node of textNodes(paragraph)) {
    const part = textOf(node);
    if (!part.length) continue;
    spans.push({ node, start: text.length, end: text.length + part.length });
    text += part;
  }
  const matches = [...text.matchAll(pattern)];
  if (!matches.length) return;

  const groups: TextRange[][] = [];
  let first = 0;
  let last = 0;
  for (const match of matches) {
    const start = match.index;
    const end = start + match[0].length;
    while (spans[first].end <= start) first++;
    last = Math.max(first, last);
    while (spans[last].end < end) last++;
    const previous = groups.at(-1);
    if (previous?.at(-1) === spans[first]) {
      previous.push(...spans.slice(first + 1, last + 1));
    } else {
      groups.push(spans.slice(first, last + 1));
    }
  }

  let matchIndex = 0;
  for (const group of groups) {
    const [{ node, start }] = group;
    const end = group.at(-1).end;
    const substitutions: Substitution[] = [];
    while (matchIndex < matches.length && matches[matchIndex].index < end) {
      const match = matches[matchIndex++];
      substitutions.push({
        start: match.index - start,
        end: match.index + match[0].length - start,
        value: valueOf(match),
      });
    }
    node.children = wordText(text.slice(start, end)).children;
    edits.set(node, substitutions);
    for (const span of group.slice(1)) {
      span.node.children = [];
      edits.set(span.node, []);
    }
  }

  function visit(node: XmlElement) {
    node.children = node.children.flatMap((child): XmlNode[] => {
      if (typeof child === 'string') return [child];
      if (child.name !== 'w:r') {
        visit(child);
        return [child];
      }
      if (
        !child.children.some(
          (part) => typeof part !== 'string' && edits.has(part),
        )
      )
        return [child];

      const run = child;
      const properties = childrenOf(child, 'w:rPr')[0];
      const runs: XmlElement[] = [];
      let parts: XmlNode[] = [];
      function flush() {
        if (!parts.length) return;
        runs.push({
          ...run,
          children: properties ? [properties, ...parts] : parts,
        });
        parts = [];
      }
      for (const part of child.children) {
        if (part === properties) continue;
        const substitutions = typeof part !== 'string' && edits.get(part);
        if (!substitutions || typeof part === 'string') {
          parts.push(part);
          continue;
        }
        const currentText = textOf(part);
        let offset = 0;
        for (const edit of substitutions) {
          if (edit.start > offset)
            parts.push(wordText(currentText.slice(offset, edit.start)));
          if (red && edit.value) {
            flush();
            runs.push(redRun(child, properties, edit.value));
          } else if (edit.value) {
            parts.push(...wordValue(edit.value));
          }
          offset = edit.end;
        }
        parts.push(wordText(currentText.slice(offset)));
      }
      flush();
      return runs;
    });
  }
  visit(paragraph);
}

function setCell(cell: XmlElement, value: string, red: boolean) {
  const paragraphs = childrenOf(cell, 'w:p');
  const first = paragraphs[0] ?? element('w:p', []);
  if (!paragraphs.length) cell.children.push(first);
  const firstRun = descendants(first, 'w:r')[0];
  const run = firstRun ?? element('w:r', []);
  const properties = childrenOf(run, 'w:rPr')[0];
  for (const paragraph of paragraphs) {
    for (const existing of descendants(paragraph, 'w:r')) {
      existing.children = existing.children.filter(
        (node) =>
          typeof node === 'string' ||
          !['w:t', 'w:br', 'w:tab', 'w:cr'].includes(node.name),
      );
    }
  }
  const content = properties
    ? [properties, ...wordValue(value)]
    : wordValue(value);
  first.children.push(
    red && value
      ? redRun(run, properties, value)
      : { ...run, children: content },
  );
}

export function fillDocument(
  document: XmlElement,
  report: EvaluatedReport,
  settings: Pick<TemplateSettings, 'red' | 'dropZeroLines'>,
  warnings: Set<string>,
) {
  const markers = documentMarkers([document]);
  for (const key of markers.keys) {
    if (!report.placeholders.has(key))
      warnings.add(`Chưa cấu hình khóa “${key}”.`);
  }
  for (const key of markers.tables) {
    if (!report.tables.has(key)) warnings.add(`Chưa cấu hình bảng “${key}”.`);
  }

  function valueOf(key: string): EvaluatedValue {
    return report.placeholders.get(key) ?? { text: '' };
  }

  function fillParagraph(
    paragraph: XmlElement,
    inBody: boolean,
    inTable: boolean,
  ) {
    const values = [...markerText(paragraph).matchAll(placeholder)].map(
      ([, key]) => valueOf(key),
    );
    if (
      inBody &&
      !inTable &&
      settings.dropZeroLines &&
      values.length &&
      values.every(({ numericZero }) => numericZero)
    )
      return [];
    replaceText(
      paragraph,
      placeholder,
      ([, key]) => valueOf(key).text,
      settings.red,
    );
    visit(paragraph, inBody, inTable);
    return [paragraph];
  }

  function fillTable(table: XmlElement, inBody: boolean): XmlElement[] {
    const rows = childrenOf(table, 'w:tr');
    const markers = rows.flatMap((row, index) =>
      childrenOf(row, 'w:tc').flatMap((cell) =>
        [...markerText(cell).matchAll(tableMarker)].map((match) => ({
          row,
          index,
          key: markerKey(match),
        })),
      ),
    );
    if (!markers.length) {
      visit(table, inBody, true);
      return [table];
    }
    const [marker] = markers;
    if (
      markers.some(
        ({ key, index }) => key !== marker.key || index !== marker.index,
      )
    ) {
      throw new DailyWordError(
        `Bảng “${marker.key}” có nhiều dòng hoặc khóa đánh dấu.`,
      );
    }
    const source = report.tables.get(marker.key);
    if (source?.whenEmpty === 'remove' && !source.rows.length) return [];

    const sample = rows[marker.index + 1];
    const totalIndex = rows.findIndex(
      (row, index) =>
        index > marker.index && /tổng\s+cộng/iu.test(visibleText(row)),
    );
    if (!sample || totalIndex === marker.index + 1) {
      throw new DailyWordError(`Bảng “${marker.key}” thiếu dòng mẫu.`);
    }
    for (const cell of childrenOf(marker.row, 'w:tc'))
      replaceText(cell, tableMarker, () => '', false);
    const examples = new Set(
      rows.slice(marker.index + 1, totalIndex === -1 ? undefined : totalIndex),
    );
    const generated = (source?.rows ?? []).map((values) => {
      const row = copyElement(sample);
      childrenOf(row, 'w:tc').forEach((cell, index) =>
        setCell(cell, values[index] ?? '', settings.red),
      );
      return row;
    });
    table.children = table.children.flatMap((child): XmlNode[] => {
      if (typeof child === 'string') return [child];
      if (child === sample) return generated;
      if (examples.has(child)) return [];
      visit(child, inBody, true);
      return [child];
    });
    return [table];
  }

  function visit(node: XmlElement, inBody: boolean, inTable: boolean) {
    node.children = node.children.flatMap((child): XmlNode[] => {
      if (typeof child === 'string') return [child];
      if (child.name === 'w:p') return fillParagraph(child, inBody, inTable);
      if (child.name === 'w:tbl') return fillTable(child, inBody);
      visit(child, inBody || child.name === 'w:body', inTable);
      return [child];
    });
  }

  visit(document, false, false);
}
