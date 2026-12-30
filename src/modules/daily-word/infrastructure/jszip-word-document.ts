import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import JSZip from 'jszip';
import type { WordDocument } from '../application/daily-word-ports';
import { DailyWordError } from '../domain/daily-word';
import { appendNote, fillDocument } from './docx-filler';
import { extractOutline } from './docx-outline';
import { documentMarkers } from './docx-template';
import { applyTextEdits } from './docx-text-patch';
import { childrenOf, parseXml, xmlOf, type XmlElement } from './word-xml';

const mainDocument = 'word/document.xml';
const partName = /^word\/(?:document|header[^/]*|footer[^/]*)\.xml$/;

async function readDocument(file: Buffer, mainOnly = false) {
  try {
    const zip = await JSZip.loadAsync(file);
    if (!zip.file(mainDocument)) throw new Error('Missing document XML');

    const parts: { name: string; xml: XmlElement }[] = [];
    for (const entry of Object.values(zip.files)) {
      if (entry.dir || !partName.test(entry.name)) continue;
      if (mainOnly && entry.name !== mainDocument) continue;
      const xml = parseXml(await entry.async('string'));
      if (
        entry.name === mainDocument &&
        !childrenOf(xml, 'w:document').length
      ) {
        throw new Error('Invalid Word document XML');
      }
      parts.push({ name: entry.name, xml });
    }
    return { zip, parts };
  } catch {
    throw new DailyWordError('Tệp mẫu Word không hợp lệ.');
  }
}

export class JszipWordDocument implements WordDocument {
  async bundledTemplate() {
    const fileName = 'default-template.docx';
    const path = resolve(process.cwd(), 'assets', 'daily-word', fileName);
    return { file: await readFile(path), fileName };
  }

  async markers(file: Buffer) {
    const { parts } = await readDocument(file);
    return documentMarkers(parts.map(({ xml }) => xml));
  }

  async outline(
    file: Buffer,
    report: Parameters<WordDocument['outline']>[1],
    settings: Parameters<WordDocument['outline']>[2],
  ) {
    const { parts } = await readDocument(file, true);
    return extractOutline(parts[0].xml, report, settings);
  }

  async editText(file: Buffer, edits: Parameters<WordDocument['editText']>[1]) {
    const { zip, parts } = await readDocument(file, true);
    applyTextEdits(parts[0].xml, edits);
    zip.file(mainDocument, xmlOf(parts[0].xml));
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }

  async render(
    file: Buffer,
    report: Parameters<WordDocument['render']>[1],
    settings: Parameters<WordDocument['render']>[2],
    note?: string | null,
  ) {
    const { zip, parts } = await readDocument(file);
    const warnings = new Set<string>();
    for (const { name, xml } of parts) {
      fillDocument(xml, report, settings, warnings);
      if (note && name === mainDocument) appendNote(xml, note);
      zip.file(name, xmlOf(xml));
    }
    return {
      file: await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
      }),
      warnings: [...warnings],
    };
  }
}
