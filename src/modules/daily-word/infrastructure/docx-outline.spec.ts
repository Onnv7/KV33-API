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
          segments: [{ text: 'Số lượt: ' }, zero],
          dropped: true,
        },
        {
          kind: 'table',
          key: 'kiem_tra',
          removed: false,
          rows: [
            { generated: false, cells: [[{ text: 'Kiểm tra' }]] },
            { generated: false, cells: [[{ text: 'Tên\nCơ sở' }]] },
            { generated: true, cells: [[{ text: '1' }]] },
            { generated: false, cells: [[{ text: 'Tổng cộng ' }, zero]] },
            { generated: false, cells: [[{ text: 'Ghi chú' }]] },
          ],
        },
        {
          kind: 'table',
          key: null,
          removed: false,
          rows: [
            {
              generated: false,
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
