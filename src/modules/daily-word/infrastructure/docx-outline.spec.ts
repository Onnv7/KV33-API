import type { TemplateSettings } from '../domain/daily-word';
import type { EvaluatedReport } from '../domain/evaluation';
import { extractOutline } from './docx-outline';
import { parseXml } from './word-xml';

const paragraph = (...runs: string[]) =>
  `<w:p>${runs.map((text) => `<w:r><w:t>${text}</w:t></w:r>`).join('')}</w:p>`;
const cell = (...paragraphs: string[]) => `<w:tc>${paragraphs.join('')}</w:tc>`;
const row = (...cells: string[]) => `<w:tr>${cells.join('')}</w:tr>`;
const table = (...rows: string[]) => `<w:tbl>${rows.join('')}</w:tbl>`;

function fixture(marker: string) {
  return parseXml(
    '<w:document><w:body>' +
      paragraph('Ngày {{da', 'te}}: {{missing}}') +
      paragraph('Số lượt: {{zero}}') +
      '\n<w:bookmarkStart w:id="0" w:name="a"/>' +
      table(
        row(cell(paragraph('Kiểm tra'))),
        row(cell(paragraph(`${marker}Tên`), paragraph('Cơ sở'))),
        row(cell(paragraph('Ví dụ 1'))),
        row(cell(paragraph('Ví dụ 2'))),
        row(cell(paragraph('Tổng cộng {{zero}}'))),
        row(cell(paragraph('Ghi chú'))),
      ) +
      table(row(cell(paragraph('Dòng một'), paragraph('Dòng hai {{date}}')))) +
      paragraph('') +
      '</w:body></w:document>',
  );
}

const settings: Pick<TemplateSettings, 'config' | 'dropZeroLines'> = {
  dropZeroLines: true,
  config: {
    placeholders: {
      date: { kind: 'date', format: 'report' },
      zero: { kind: 'text', text: '00' },
    },
    tables: {
      kiem_tra: {
        source: 'inspection',
        filters: [],
        sortBy: [],
        cells: [{ kind: 'template', text: '{STT}' }],
        whenEmpty: 'remove',
      },
    },
  },
};

const report: EvaluatedReport = {
  placeholders: new Map([
    ['date', { text: '28/12/2026' }],
    ['zero', { text: '00', numericZero: true }],
  ]),
  tables: new Map([['kiem_tra', { rows: [['1']], whenEmpty: 'remove' }]]),
};

it.each(['[BANG:kiem_tra]', '[KIEM_TRA_TABLE]'])(
  'extracts paragraphs and tables in body order with marker %s',
  (marker) => {
    const date = {
      key: 'date',
      value: '28/12/2026',
      zero: false,
      configured: true,
    };
    const zero = { key: 'zero', value: '00', zero: true, configured: true };
    expect(extractOutline(fixture(marker), report, settings)).toEqual({
      blocks: [
        {
          kind: 'paragraph',
          path: { kind: 'paragraph', body: 0 },
          text: 'Ngày {{date}}: {{missing}}',
          locked: null,
          segments: [
            { text: 'Ngày ' },
            date,
            { text: ': ' },
            { key: 'missing', value: '', zero: false, configured: false },
          ],
          dropped: false,
        },
        {
          kind: 'paragraph',
          path: { kind: 'paragraph', body: 1 },
          text: 'Số lượt: {{zero}}',
          locked: null,
          segments: [{ text: 'Số lượt: ' }, zero],
          dropped: true,
        },
        {
          kind: 'table',
          body: 3,
          key: 'kiem_tra',
          removed: false,
          rows: [
            {
              generated: false,
              row: 0,
              texts: ['Kiểm tra'],
              locked: [null],
              cells: [[{ text: 'Kiểm tra' }]],
            },
            {
              generated: false,
              row: 1,
              texts: [`${marker}Tên\nCơ sở`],
              locked: [null],
              cells: [[{ text: 'Tên\nCơ sở' }]],
            },
            {
              generated: true,
              row: null,
              texts: null,
              locked: null,
              cells: [[{ text: '1' }]],
            },
            {
              generated: false,
              row: 4,
              texts: ['Tổng cộng {{zero}}'],
              locked: [null],
              cells: [[{ text: 'Tổng cộng ' }, zero]],
            },
            {
              generated: false,
              row: 5,
              texts: ['Ghi chú'],
              locked: [null],
              cells: [[{ text: 'Ghi chú' }]],
            },
          ],
        },
        {
          kind: 'table',
          body: 4,
          key: null,
          removed: false,
          rows: [
            {
              generated: false,
              row: 0,
              texts: ['Dòng một\nDòng hai {{date}}'],
              locked: [null],
              cells: [[{ text: 'Dòng một\nDòng hai ' }, date]],
            },
          ],
        },
      ],
      warnings: ['Chưa cấu hình khóa “missing”.'],
    });
  },
);

it('flags a configured empty table and retains its template rows', () => {
  const empty = {
    ...report,
    tables: new Map([['kiem_tra', { rows: [], whenEmpty: 'remove' as const }]]),
  };
  const { blocks } = extractOutline(fixture('[KIEM_TRA_TABLE]'), empty, {
    ...settings,
    dropZeroLines: false,
  });
  expect(blocks[1]).toMatchObject({ dropped: false });
  expect(blocks[2]).toMatchObject({ removed: true });
  expect(blocks[2]).toHaveProperty('rows.length', 4);
});

it('warns when a marked table has no configuration', () => {
  const { blocks, warnings } = extractOutline(
    fixture('[BANG:other]'),
    report,
    settings,
  );
  expect(blocks[2]).toMatchObject({ key: 'other', removed: false });
  expect(warnings).toEqual([
    'Chưa cấu hình khóa “missing”.',
    'Chưa cấu hình bảng “other”.',
  ]);
});

it('locks a paragraph with a tab and a table cell with a line break', () => {
  const document = parseXml(
    '<w:document><w:body>' +
      '<w:p><w:r><w:t>Số</w:t><w:tab/><w:t>{{date}}</w:t></w:r></w:p>' +
      paragraph('Bình thường') +
      table(
        row(
          cell('<w:p><w:r><w:t>A</w:t><w:br/><w:t>B</w:t></w:r></w:p>'),
          cell(paragraph('Ô sửa được'), paragraph('')),
        ),
      ) +
      '</w:body></w:document>',
  );
  const { blocks } = extractOutline(document, report, settings);
  const [tabbed, plain, grid] = blocks;
  expect(tabbed.kind === 'paragraph' && tabbed.locked).toContain('tab');
  expect(plain.kind === 'paragraph' && plain.locked).toBeNull();
  const locks = grid.kind === 'table' ? grid.rows[0].locked : null;
  expect(locks?.[0]).toContain('tab');
  expect(locks?.[1]).toBeNull();
});
