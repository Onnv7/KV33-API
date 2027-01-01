import { markerText } from './docx-template';
import { copyElement, descendants, element, type XmlElement } from './word-xml';

const levelPatterns = [
  /^[IVXLC]+\.\s/,
  /^\d+\.\s/,
  /^[a-zđ]\.\s/i,
  /^-\s*/,
  /^\+\s*/,
];

type Node = {
  block: XmlElement;
  level: number;
  children: Node[];
  empty: boolean;
};

export function outlineLevel(text: string) {
  const trimmed = text.trim();
  const level = levelPatterns.findIndex((pattern) => pattern.test(trimmed));
  return level === -1 ? Infinity : level;
}

function isHeading(node: Node) {
  return (
    node.block.name === 'w:p' &&
    Number.isFinite(node.level) &&
    markerText(node.block).trim().endsWith(':')
  );
}

function appendNone(
  paragraph: XmlElement,
  styleRun: (run: XmlElement, value: string) => XmlElement,
) {
  const runs = descendants(paragraph, 'w:r').filter(
    (run) => descendants(run, 'w:t').length,
  );
  const last = runs.at(-1);
  const run = last ? copyElement(last) : element('w:r', []);
  paragraph.children.push(styleRun(run, ' Không.'));
}

export function fillEmptyHeadings(
  blocks: XmlElement[],
  styleRun: (run: XmlElement, value: string) => XmlElement,
) {
  const root: Node = {
    block: blocks[0],
    level: -1,
    children: [],
    empty: false,
  };
  const stack = [root];
  for (const block of blocks) {
    const text = block.name === 'w:p' ? markerText(block) : null;
    if (text !== null && !text.trim()) continue;
    const level = text === null ? Infinity : outlineLevel(text);
    while (stack.length > 1 && stack.at(-1).level >= level) stack.pop();
    const node: Node = { block, level, children: [], empty: false };
    stack.at(-1).children.push(node);
    stack.push(node);
  }

  const removed = new Set<XmlElement>();
  function resolve(node: Node) {
    node.children.forEach(resolve);
    if (!isHeading(node)) return;
    if (!node.children.every((child) => child.empty)) return;
    const drop = (child: Node) => {
      removed.add(child.block);
      child.children.forEach(drop);
    };
    node.children.forEach(drop);
    appendNone(node.block, styleRun);
    node.empty = true;
  }
  root.children.forEach(resolve);
  return removed;
}

export function splitLineBreaks(paragraph: XmlElement): XmlElement[] {
  const isBreak = (node: XmlElement | string) =>
    typeof node !== 'string' &&
    node.name === 'w:br' &&
    !/w:type=/.test(node.open);
  const hasBreak = descendants(paragraph, 'w:r').some((run) =>
    run.children.some(isBreak),
  );
  if (!hasBreak) return [paragraph];
  const properties = paragraph.children.filter(
    (child) => typeof child !== 'string' && child.name === 'w:pPr',
  );
  const lines: (XmlElement | string)[][] = [[]];
  for (const child of paragraph.children) {
    if (typeof child !== 'string' && child.name === 'w:pPr') continue;
    if (typeof child === 'string' || child.name !== 'w:r') {
      lines.at(-1).push(child);
      continue;
    }
    const runProperties = child.children.filter(
      (node) => typeof node !== 'string' && node.name === 'w:rPr',
    );
    let current: (XmlElement | string)[] = [];
    const flush = () => {
      if (current.length)
        lines
          .at(-1)
          .push({ ...child, children: [...runProperties, ...current] });
      current = [];
    };
    for (const node of child.children) {
      if (typeof node !== 'string' && node.name === 'w:rPr') continue;
      if (isBreak(node)) {
        flush();
        lines.push([]);
      } else current.push(node);
    }
    flush();
  }
  return lines.map((children, index) => ({
    ...paragraph,
    open: index
      ? paragraph.open.replace(/\s+w14:(paraId|textId)="[^"]*"/g, '')
      : paragraph.open,
    children: [
      ...properties.map((node) => copyElement(node as XmlElement)),
      ...children,
    ],
  }));
}
