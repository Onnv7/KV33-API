import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import {
  documentValues,
  emptyValues,
  fieldKeys,
  officerNames,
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

  it('repeats the list row once per facility and keeps Word numbering', async () => {
    const template = await readFile(bundledTemplatePath('danh_sach'));
    const filled = await fillRegistrationDocument(template, values, rows);
    const [main] = await partsOf(filled);
    const data = listRows(main).filter((cells) =>
      rows.some(({ name }) => cells.includes(name)),
    );
    expect(data).toHaveLength(3);
    expect(data.map((cells) => cells[0])).toEqual(['', '', '']);
    expect(main.match(/<w:numPr>/g)?.length).toBeGreaterThanOrEqual(3);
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
      [...fieldKeys, 'ke_hoach_noi_dung'].sort(),
    );
  });

  it('replaces a key split across several runs', async () => {
    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      '<w:document xmlns:w="w"><w:body><w:p>' +
        '<w:r><w:rPr><w:b/></w:rPr><w:t>Số: {{so_</w:t></w:r>' +
        '<w:r><w:t>ke</w:t></w:r>' +
        '<w:r><w:t>_hoach}}/TB và {{khong_co}}.</w:t></w:r>' +
        '</w:p></w:body></w:document>',
    );
    const template = await zip.generateAsync({ type: 'nodebuffer' });
    const filled = await fillRegistrationDocument(template, {
      so_ke_hoach: '12 & 13',
    });
    const [main] = await partsOf(filled);
    expect(visibleText(parseXml(main))).toBe('Số: 12 & 13/TB và       .');
    expect(main).toContain('12 &amp; 13');
    expect(main).toContain('<w:b/>');
  });

  it('renders empty values as six preserved spaces', async () => {
    const template = await readFile(bundledTemplatePath('thong_bao'));
    const filled = await fillRegistrationDocument(template, {
      ...emptyValues(),
      nam_ky: '2026',
    });
    const text = await documentText(filled);
    expect(text).toContain('Số:             /TB-PC07-KV33');
    expect(text).toContain('ngày     tháng     năm 2026');
    const [main] = await partsOf(filled);
    expect(main).toContain('<w:t xml:space="preserve">      </w:t>');
  });

  describe('list numbering', () => {
    const row = (paragraph: string) =>
      '<w:tr><w:tc>' +
      paragraph +
      '</w:tc><w:tc><w:p><w:r><w:t>{{ten_co_so}}</w:t></w:r></w:p></w:tc></w:tr>';

    async function listTemplate(paragraph: string, styles?: string) {
      const zip = new JSZip();
      zip.file(
        'word/document.xml',
        '<w:document xmlns:w="w"><w:body><w:tbl>' +
          row(paragraph) +
          '</w:tbl></w:body></w:document>',
      );
      if (styles) zip.file('word/styles.xml', styles);
      return zip.generateAsync({ type: 'nodebuffer' });
    }

    async function firstCells(template: Buffer) {
      const [main] = await partsOf(
        await fillRegistrationDocument(template, values, rows),
      );
      return listRows(main).map((cells) => cells[0]);
    }

    it('writes the number when the cell has no auto numbering', async () => {
      const template = await listTemplate('<w:p><w:pPr><w:jc/></w:pPr></w:p>');
      expect(await firstCells(template)).toEqual(['1', '2', '3']);
    });

    it('writes the number into an stt key without numbering', async () => {
      const template = await listTemplate(
        '<w:p><w:r><w:t>{{stt}}</w:t></w:r></w:p>',
      );
      expect(await firstCells(template)).toEqual(['1', '2', '3']);
    });

    it('skips the number when the paragraph has numPr', async () => {
      const template = await listTemplate(
        '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr></w:p>',
      );
      expect(await firstCells(template)).toEqual(['', '', '']);
    });

    it('skips the number when the paragraph style is numbered', async () => {
      const template = await listTemplate(
        '<w:p><w:pPr><w:pStyle w:val="Numbered"/></w:pPr><w:r><w:t>{{stt}}</w:t></w:r></w:p>',
        '<w:styles xmlns:w="w">' +
          '<w:style w:type="paragraph" w:styleId="Base"><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style>' +
          '<w:style w:type="paragraph" w:styleId="Numbered"><w:basedOn w:val="Base"/></w:style>' +
          '</w:styles>',
      );
      expect(await firstCells(template)).toEqual(['', '', '']);
    });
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

it('orders a Vietnamese officer name as family name then given name', () => {
  expect(officerNames('Hà', 'Bùi Thị')).toEqual({
    name: 'Bùi Thị Hà',
    givenName: 'Hà',
  });
  expect(officerNames(null, 'Nguyễn Văn')).toEqual({
    name: 'Nguyễn Văn',
    givenName: '',
  });
});

it('keeps the document number and signing day blank for handwriting', async () => {
  for (const kind of templateKinds) {
    const template = await readFile(bundledTemplatePath(kind));
    const filled = await fillRegistrationDocument(template, emptyValues());
    const [main] = await partsOf(filled);
    const text = visibleText(parseXml(main));
    expect(text).not.toMatch(
      /so_van_ban|ngay_ky|thang_ky|so_thong_bao|ngay_thong_bao/,
    );
    if (kind !== 'danh_sach') expect(text).toContain('Số:             /');
  }
});

it('uses the plan paragraph whole in the decision and its content in the notice', async () => {
  const plan =
    'Căn cứ Kế hoạch số 9/KH-PC07 ngày 2 tháng 1 năm 2027 của Phòng X năm 2027;';
  const values = documentValues({ ...emptyValues(), ke_hoach: plan }, []);
  const text = async (kind: 'thong_bao' | 'quyet_dinh') => {
    const filled = await fillRegistrationDocument(
      await readFile(bundledTemplatePath(kind)),
      values,
    );
    const [main] = await partsOf(filled);
    return visibleText(parseXml(main));
  };
  expect(await text('quyet_dinh')).toContain(plan);
  expect(await text('quyet_dinh')).not.toContain('Căn cứ Căn cứ');
  expect(await text('thong_bao')).toContain(
    'Thực hiện Kế hoạch số 9/KH-PC07 ngày 2 tháng 1 năm 2027 của Phòng X năm 2027.',
  );
});

it('defaults the copy count to the number of facilities', () => {
  const rows = [{}, {}, {}] as FacilityRow[];
  expect(documentValues(emptyValues(), rows).so_ban).toBe('3');
  expect(documentValues({ ...emptyValues(), so_ban: '40' }, rows).so_ban).toBe(
    '40',
  );
});

it('colours filled text red only when asked', async () => {
  const template = await readFile(bundledTemplatePath('danh_sach'));
  const values = { ...emptyValues(), so_co_so: '2' };
  const rows = [
    { name: 'Cơ sở A', address: 'phường X', time: '04/01/2027', note: '' },
  ];
  const plain = (
    await partsOf(await fillRegistrationDocument(template, values, rows))
  )[0];
  const red = (
    await partsOf(await fillRegistrationDocument(template, values, rows, true))
  )[0];
  const redRuns = (xml: string) =>
    (
      xml.match(
        /<w:r>(?:(?!<\/w:r>)[\s\S])*FF0000(?:(?!<\/w:r>)[\s\S])*Cơ sở A/g,
      ) ?? []
    ).length;
  expect(redRuns(plain)).toBe(0);
  expect(redRuns(red)).toBeGreaterThan(0);
});
