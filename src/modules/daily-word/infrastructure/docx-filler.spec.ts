import JSZip from 'jszip';
import { buildDefaultConfig } from '../domain/default-config';
import type { EvaluatedReport } from '../domain/evaluation';
import { JszipWordDocument } from './jszip-word-document';
import {
  childrenOf,
  descendants,
  parseXml,
  visibleText,
  xmlOf,
} from './word-xml';

const adapter = new JszipWordDocument();
const documentPath = 'word/document.xml';
const options = { red: true, dropZeroLines: true };
let bundled: Buffer;

beforeAll(async () => {
  bundled = (await adapter.bundledTemplate()).file;
});

async function fixture(edit: (xml: string) => string, headers = false) {
  const zip = await JSZip.loadAsync(bundled);
  zip.file(documentPath, edit(await zip.file(documentPath).async('string')));
  if (headers) {
    for (const [part, tag] of [
      ['header1', 'hdr'],
      ['footer1', 'ftr'],
    ]) {
      zip.file(
        'word/' + part + '.xml',
        '<w:' +
          tag +
          ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>{{zero}} {{missing}}</w:t></w:r></w:p></w:' +
          tag +
          '>',
      );
    }
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

function values(): EvaluatedReport {
  return {
    placeholders: new Map([
      ['split', { text: 'A & <B>\nC' }],
      ['zero', { text: '00', numericZero: true }],
      ['otherZero', { text: '0', numericZero: true }],
      ['textZero', { text: '0' }],
      ['so_hd', { text: '09', numericZero: false }],
    ]),
    tables: new Map([
      [
        'kiem_tra',
        { rows: [['1', 'Cơ sở & A', 'Dĩ An', 'X']], whenEmpty: 'remove' },
      ],
    ]),
  };
}

it('recognizes all default keys and the bundled legacy marker', async () => {
  const markers = await adapter.markers(bundled);
  expect(markers.keys.sort()).toEqual(
    Object.keys(buildDefaultConfig([]).placeholders).sort(),
  );
  expect(markers.tables).toEqual(['kiem_tra']);
});

it('merges split runs, escapes XML, inserts breaks and preserves run formatting in red', async () => {
  const file = await fixture(
    (xml) =>
      xml.replace(
        '<w:body>',
        '<w:body>' +
          '<w:p><w:r><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="26"/></w:rPr><w:t>Before {{s</w:t></w:r>' +
          '<w:r><w:rPr><w:i/></w:rPr><w:t>pl</w:t></w:r><w:r><w:t>it}} after</w:t></w:r></w:p>' +
          '<w:p><w:r><w:t>Drop both {{zero}} {{otherZero}}</w:t></w:r></w:p>' +
          '<w:p><w:r><w:t>Keep text {{zero}} {{textZero}}</w:t></w:r></w:p>',
      ),
    true,
  );
  const result = await adapter.render(file, values(), options);
  const zip = await JSZip.loadAsync(result.file);
  const xml = await zip.file(documentPath).async('string');
  const paragraph = descendants(parseXml(xml), 'w:p').find((entry) =>
    visibleText(entry).startsWith('Before'),
  );
  expect(visibleText(paragraph)).toBe('Before A & <B>C after');
  expect(xmlOf(paragraph)).toContain(
    '<w:rPr><w:b/><w:color w:val="FF0000"/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">A &amp; &lt;B&gt;</w:t><w:br/>',
  );
  expect(xmlOf(paragraph)).toContain('<w:i/>');
  expect(xml).not.toContain('Drop both');
  expect(xml).toContain('Keep text');
  expect(result.warnings).toContain('Chưa cấu hình khóa “missing”.');
  for (const name of ['header1', 'footer1']) {
    const part = await zip.file('word/' + name + '.xml').async('string');
    expect(part).toContain('00');
    expect(part).not.toContain('{{missing}}');
  }
});

it.each(['[KIEM_TRA_TABLE]', '[BANG:kiem_tra]'])(
  'renders the table marked %s and keeps totals',
  async (marker) => {
    const file = await fixture((xml) =>
      xml.replace('[KIEM_TRA_TABLE]', marker),
    );
    const result = await adapter.render(file, values(), {
      ...options,
      red: false,
    });
    const zip = await JSZip.loadAsync(result.file);
    const xml = await zip.file(documentPath).async('string');
    const table = descendants(parseXml(xml), 'w:tbl').find((entry) =>
      /Tổng cộng/u.test(visibleText(entry)),
    );
    const rows = childrenOf(table, 'w:tr');
    expect(rows).toHaveLength(3);
    expect(childrenOf(rows[1], 'w:tc').map(visibleText)).toEqual([
      '1',
      'Cơ sở & A',
      'Dĩ An',
      'X',
      '',
      '',
      '',
      '',
    ]);
    expect(visibleText(rows[2])).toContain('Tổng cộng');
    expect(visibleText(rows[2])).toContain('09');
    expect(visibleText(rows[0])).not.toContain(marker);
  },
);

it('removes an empty table or keeps its marker and totals rows per setting', async () => {
  for (const whenEmpty of ['remove', 'keep'] as const) {
    const report = values();
    report.tables.set('kiem_tra', { rows: [], whenEmpty });
    const { file } = await adapter.render(bundled, report, options);
    const zip = await JSZip.loadAsync(file);
    const xml = await zip.file(documentPath).async('string');
    const table = descendants(parseXml(xml), 'w:tbl').find((entry) =>
      /Tổng cộng/u.test(visibleText(entry)),
    );
    if (whenEmpty === 'keep') expect(childrenOf(table, 'w:tr')).toHaveLength(2);
    else expect(table).toBeUndefined();
  }
});

it('rejects an ordinary zip and invalid Word XML', async () => {
  const zip = new JSZip().file('readme.txt', 'test');
  await expect(
    adapter.markers(await zip.generateAsync({ type: 'nodebuffer' })),
  ).rejects.toThrow('Tệp mẫu Word không hợp lệ');
  await expect(
    adapter.markers(await fixture(() => '<w:document>')),
  ).rejects.toThrow('Tệp mẫu Word không hợp lệ');
});

it('appends the generated figures note before the section properties', async () => {
  const note = 'Ghi chú: Số liệu ngày có 3 ô tự sinh.';
  const { file } = await adapter.render(bundled, values(), options, note);
  const zip = await JSZip.loadAsync(file);
  const xml = parseXml(await zip.file(documentPath).async('string'));
  const [body] = childrenOf(childrenOf(xml, 'w:document')[0], 'w:body');
  const elements = body.children.filter((child) => typeof child !== 'string');
  const section = elements.findIndex((child) => child.name === 'w:sectPr');

  expect(visibleText(elements[section - 1])).toBe(note);
});
