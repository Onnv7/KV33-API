export type XmlElement = {
  name: string;
  open: string;
  children: XmlNode[];
  close: string;
};
export type XmlNode = XmlElement | string;

const xmlToken =
  /<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[[^]*?\]\]>|<\/?[\w:.-]+(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/gy;

export function parseXml(xml: string) {
  const root: XmlElement = { name: '', open: '', children: [], close: '' };
  const stack = [root];
  const tokens = new RegExp(xmlToken);
  while (tokens.lastIndex < xml.length) {
    const match = tokens.exec(xml);
    if (!match) throw new Error('Invalid XML token');
    const token = match[0];
    const parent = stack.at(-1);
    if (token.startsWith('</')) {
      if (stack.length === 1 || token.slice(2, -1).trim() !== parent.name) {
        throw new Error('Invalid XML closing element');
      }
      parent.close = token;
      stack.pop();
    } else if (/^<[\w:]/.test(token)) {
      const name = /^<([\w:.-]+)/.exec(token)[1];
      const element = { name, open: token, children: [], close: '' };
      parent.children.push(element);
      if (!token.endsWith('/>')) stack.push(element);
    } else {
      parent.children.push(token);
    }
  }
  if (stack.length !== 1) throw new Error('Unclosed XML element');
  return root;
}

export function xmlOf(node: XmlNode): string {
  return typeof node === 'string'
    ? node
    : node.open + node.children.map(xmlOf).join('') + node.close;
}

export function element(
  name: string,
  children: XmlNode[],
  attributes = '',
): XmlElement {
  return {
    name,
    children,
    open: '<' + name + attributes + '>',
    close: '</' + name + '>',
  };
}

export function childrenOf(node: XmlElement, name: string): XmlElement[] {
  return node.children.filter(
    (child): child is XmlElement =>
      typeof child !== 'string' && child.name === name,
  );
}

export function descendants(
  node: XmlElement,
  name: string,
  stopAt?: string,
): XmlElement[] {
  const matches: XmlElement[] = [];
  for (const child of node.children) {
    if (typeof child === 'string' || child.name === stopAt) continue;
    if (child.name === name) matches.push(child);
    matches.push(...descendants(child, name, stopAt));
  }
  return matches;
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function textOf(node: XmlElement) {
  return node.children
    .map(xmlOf)
    .join('')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, code: string) => {
      if (code.startsWith('#x'))
        return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
      if (code.startsWith('#'))
        return String.fromCodePoint(Number(code.slice(1)));
      return entities[code];
    });
}

export function visibleText(node: XmlElement) {
  return descendants(node, 'w:t').map(textOf).join('');
}

export function escapeXml(value: string) {
  return value
    .replace(/[^\t\r\n\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wordText(text: string) {
  return element('w:t', [escapeXml(text)], ' xml:space="preserve"');
}

export function wordValue(value: string): XmlElement[] {
  return value
    .split(/\r\n|\r|\n/)
    .flatMap((line, index) =>
      index
        ? [
            { name: 'w:br', open: '<w:br/>', children: [], close: '' },
            wordText(line),
          ]
        : [wordText(line)],
    );
}

export function copyElement(node: XmlElement): XmlElement {
  return {
    ...node,
    children: node.children.map((child) =>
      typeof child === 'string' ? child : copyElement(child),
    ),
  };
}
