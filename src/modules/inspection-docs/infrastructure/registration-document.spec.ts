import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import {
  emptyValues,
  fieldKeys,
  templateKinds,
  type FacilityRow,
} from '../domain/inspection-docs';
import { bundledTemplatePath } from './jszip-registration-documents';
import {
  checkRegistrationTemplate,
  fillRegistrationDocument,
} from './registration-document';
import {
  childrenOf,
  descendants,
  parseXml,
  visibleText,
} from '../../daily-word/infrastructure/word-xml';

const values = Object.fromEntries(
  fieldKeys.map((key) => [key, `V_${key}`]),
) as Record<string, string>;

const rows: FacilityRow[] = [
  {
    name: 'Công ty A & B',
    address: '12 Lê Lợi',
    time: '05/01/2027',
    note: '',
  },
  {
    name: 'Cửa hàng <Xăng>',
    address: '3 Hai Bà Trưng',
    time: '06/01/2027',
    note: 'Ghi chú',
  },
  { name: 'Kho C', address: '9 Nguyễn Huệ', time: '07/01/2027', note: '' },
];

async function partsOf(file: Buffer) {
  const zip = await JSZip.loadAsync(file);
  return Promise.all(
    Object.values(zip.files)
      .filter((entry) =>
        /^word\/(document|header\d*|footer\d*)\.xml$/.test(entry.name),
      )
      .map(async (entry) => entry.async('string')),
  );
}

async function documentText(file: Buffer) {
  return (await partsOf(file))
    .map((xml) => visibleText(parseXml(xml)))
    .join('\n');
}

function listRows(xml: string) {
  return descendants(parseXml(xml), 'w:tr').map((row) =>
    childrenOf(row, 'w:tc').map(visibleText),
  );
}

describe('fillRegistrationDocument', () => {
  it.each(templateKinds)(
    'replaces every key in the %s template',
    async (kind) => {
      const template = await readFile(bundledTemplatePath(kind));
      const filled = await fillRegistrationDocument(
        template,
        values,
        kind === 'danh_sach' ? rows : undefined,
      );
      const text = await documentText(filled);
      expect(text).not.toContain('{{');
      expect(text).not.toContain('}}');
      expect(text).toContain('V_nguoi_ky');
    },
  );

  it('repeats the list row once per facility with numbering', async () => {
    const template = await readFile(bundledTemplatePath('danh_sach'));
    const filled = await fillRegistrationDocument(template, values, rows);
    const [main] = await partsOf(filled);
    const data = listRows(main).filter((cells) =>
      rows.some(({ name }) => cells.includes(name)),
    );
    expect(data).toHaveLength(3);
    expect(data.map((cells) => cells[0])).toEqual(['1', '2', '3']);
    expect(data[1]).toEqual(
      expect.arrayContaining([
        'Cửa hàng <Xăng>',
        '3 Hai Bà Trưng',
        '06/01/2027',
        'Ghi chú',
      ]),
    );
    expect(main).toContain('Công ty A &amp; B');
    expect(main).toContain('Cửa hàng &lt;Xăng&gt;');
  });

  it('removes the list row when there are no facilities', async () => {
    const template = await readFile(bundledTemplatePath('danh_sach'));
    const before = listRows((await partsOf(template))[0]).length;
    const filled = await fillRegistrationDocument(
      template,
      { ...emptyValues(), so_co_so: '0' },
      [],
    );
    const [main] = await partsOf(filled);
    expect(listRows(main)).toHaveLength(before - 1);
    expect(visibleText(parseXml(main))).not.toContain('{{');
  });

  it('uses exactly the contract keys in the bundled templates', async () => {
    const found = new Set<string>();
    for (const kind of templateKinds) {
      const text = await documentText(
        await readFile(bundledTemplatePath(kind)),
      );
      for (const [, key] of text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g))
        found.add(key);
    }
    const rowKeys = ['ten_co_so', 'dia_chi', 'thoi_gian_kiem_tra', 'ghi_chu'];
    expect([...found].filter((key) => !rowKeys.includes(key)).sort()).toEqual(
      [...fieldKeys].sort(),
    );
  });

  it('replaces a key split across several runs', async () => {
    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      '<w:document xmlns:w="w"><w:body><w:p>' +
        '<w:r><w:rPr><w:b/></w:rPr><w:t>Số: {{so_</w:t></w:r>' +
        '<w:r><w:t>van</w:t></w:r>' +
        '<w:r><w:t>_ban}}/TB và {{khong_co}}.</w:t></w:r>' +
        '</w:p></w:body></w:document>',
    );
    const template = await zip.generateAsync({ type: 'nodebuffer' });
    const filled = await fillRegistrationDocument(template, {
      so_van_ban: '12 & 13',
    });
    const [main] = await partsOf(filled);
    expect(visibleText(parseXml(main))).toBe('Số: 12 & 13/TB và .');
    expect(main).toContain('12 &amp; 13');
    expect(main).toContain('<w:b/>');
  });

  it('leaves unknown keys empty', async () => {
    const template = await readFile(bundledTemplatePath('thong_bao'));
    const text = await documentText(
      await fillRegistrationDocument(template, {}),
    );
    expect(text).not.toContain('{{');
  });

  it('rejects a file that is not a Word document', async () => {
    await expect(
      checkRegistrationTemplate(Buffer.from('not a zip')),
    ).rejects.toThrow('Tệp mẫu Word không hợp lệ.');
  });
});
