import { DailyWordError, type TemplateSettings } from '../domain/daily-word';
import type { EvaluatedReport, EvaluatedValue } from '../domain/evaluation';
import {
  configurationWarnings,
  markerText,
  placeholder,
  shouldDropLine,
  tableMarker,
  tableMarkers,
  textNodes,
  totalRowIndex,
} from './docx-template';
import {
  childrenOf,
  copyElement,
  descendants,
  element,
  textOf,
  wordText,
  wordValue,
  type XmlElement,
  type XmlNode,
} from './word-xml';
import { fillEmptyHeadings, splitLineBreaks } from './docx-outline-levels';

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

export function replaceText(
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

export function clearTableMarkers(row: XmlElement) {
  for (const cell of childrenOf(row, 'w:tc'))
    replaceText(cell, tableMarker, () => '', false);
}

export function setCell(cell: XmlElement, value: string, red: boolean) {
  const paragraphs = childrenOf(cell, 'w:p');
  const first = paragraphs[0] ?? element('w:p', []);
  if (!paragraphs.length) cell.children.push(first);
  const firstRun = descendants(first, 'w:r')[0];
  const run = firstRun ?? element('w:r', []);
  const properties = childrenOf(run, 'w:rPr')[0];
  for (const paragraph of paragraphs) {
    if (value) {
      for (const paragraphProperties of childrenOf(paragraph, 'w:pPr'))
        paragraphProperties.children = paragraphProperties.children.filter(
          (node) => typeof node === 'string' || node.name !== 'w:numPr',
        );
    }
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

export function appendNote(document: XmlElement, note: string) {
  const [root] = childrenOf(document, 'w:document');
  const [body] = root ? childrenOf(root, 'w:body') : [];
  if (!body) return;
  const fonts = childrenOf(body, 'w:p')
    .flatMap((paragraph) => childrenOf(paragraph, 'w:r'))
    .filter((run) => descendants(run, 'w:t').length)
    .flatMap((run) => childrenOf(run, 'w:rPr'))
    .at(-1)
    ?.children.filter(
      (child) =>
        typeof child !== 'string' &&
        ['w:rFonts', 'w:sz', 'w:szCs'].includes(child.name),
    );
  const paragraph = element('w:p', [
    element('w:r', [
      ...(fonts?.length ? [element('w:rPr', fonts)] : []),
      wordText(note),
    ]),
  ]);
  const section = body.children.findIndex(
    (child) => typeof child !== 'string' && child.name === 'w:sectPr',
  );
  body.children.splice(
    section === -1 ? body.children.length : section,
    0,
    paragraph,
  );
}

export function fillDocument(
  document: XmlElement,
  report: EvaluatedReport,
  settings: Pick<TemplateSettings, 'red' | 'dropZeroLines'>,
  warnings: Set<string>,
) {
  for (const warning of configurationWarnings(
    document,
    (key) => report.placeholders.has(key),
    (key) => report.tables.has(key),
  ))
    warnings.add(warning);

  function valueOf(key: string): EvaluatedValue {
    return report.placeholders.get(key) ?? { text: '' };
  }

  function fillParagraph(
    paragraph: XmlElement,
    inBody: boolean,
    inTable: boolean,
  ) {
    if (
      inBody &&
      !inTable &&
      shouldDropLine(
        markerText(paragraph),
        report.placeholders,
        settings.dropZeroLines,
      )
    )
      return [];
    const hadPlaceholder = markerText(paragraph).search(placeholder) !== -1;
    replaceText(
      paragraph,
      placeholder,
      ([, key]) => valueOf(key).text,
      settings.red,
    );
    if (inBody && !inTable && hadPlaceholder && !markerText(paragraph).trim())
      return [];
    visit(paragraph, inBody, inTable);
    return splitLineBreaks(paragraph);
  }

  function styledRun(run: XmlElement, value: string) {
    const properties = childrenOf(run, 'w:rPr')[0];
    if (settings.red) return redRun(run, properties, value);
    return {
      ...run,
      children: [...(properties ? [properties] : []), ...wordValue(value)],
    };
  }

  function fillTable(table: XmlElement, inBody: boolean): XmlElement[] {
    const rows = childrenOf(table, 'w:tr');
    const markers = tableMarkers(rows);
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
    const totalIndex = totalRowIndex(rows, marker.index);
    if (!sample || totalIndex === marker.index + 1) {
      throw new DailyWordError(`Bảng “${marker.key}” thiếu dòng mẫu.`);
    }
    clearTableMarkers(marker.row);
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
  const [root] = childrenOf(document, 'w:document');
  const [body] = root ? childrenOf(root, 'w:body') : [];
  if (!body) return;
  const blocks = body.children.filter(
    (child): child is XmlElement =>
      typeof child !== 'string' && child.name !== 'w:sectPr',
  );
  const removed = fillEmptyHeadings(blocks, styledRun);
  body.children = body.children.filter(
    (child) => typeof child === 'string' || !removed.has(child),
  );
}
