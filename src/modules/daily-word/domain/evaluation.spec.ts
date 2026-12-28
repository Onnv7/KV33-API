import type { DailyData, DailyWordConfig, Source } from './daily-word';
import { evaluate, formatNumber } from './evaluation';

const sources: Source[] = [
  {
    id: 'penalty',
    label: 'Xử phạt',
    fields: [
      { id: 'name', label: 'Tên cơ sở', type: 'text' },
      { id: 'ward', label: 'Phường', type: 'text' },
      { id: 'fine', label: 'Tiền phạt', type: 'money' },
      { id: 'errors', label: 'Tồn tại thiếu sót', type: 'number' },
      { id: 'approved', label: 'Đã duyệt', type: 'boolean' },
      { id: 'groups', label: 'Nhóm phụ lục', type: 'multi' },
    ],
  },
];

const data: DailyData = {
  inspection: [],
  outreach: [],
  figures: [],
  penalty: [
    {
      name: 'A',
      ward: 'Dĩ An',
      fine: 1.25,
      errors: 2,
      approved: true,
      groups: ['one', 'two'],
    },
    {
      name: 'B',
      ward: '',
      fine: 0,
      errors: 0,
      approved: false,
      groups: ['two'],
    },
    { name: 'C', fine: 2, errors: 0, approved: null, groups: ['one'] },
  ],
};
const config: DailyWordConfig = {
  placeholders: {
    count: {
      kind: 'count',
      source: 'penalty',
      filters: [
        { fieldId: 'groups', op: 'includes', optionIds: ['one'] },
        { fieldId: 'approved', op: 'isTrue' },
        { fieldId: 'ward', op: 'contains', text: 'DĨ' },
      ],
      format: 'pad2',
    },
    total: {
      kind: 'sum',
      source: 'penalty',
      fieldId: 'fine',
      filters: [{ fieldId: 'groups', op: 'includes', optionIds: ['one'] }],
      format: 'money',
    },
    previous: { kind: 'date', format: 'previous' },
    list: {
      kind: 'list',
      source: 'penalty',
      filters: [],
      item: '{STT}. { tên  CƠ SỞ }[ tại {Phường}] - {Tiền phạt}[ ({Tồn tại thiếu sót})][ {Đã duyệt}]',
      fallbackItem: {
        whenZero: 'Tiền phạt',
        item: '{STT}. {Tên cơ sở}[ {Phường} {Tồn tại thiếu sót}]',
      },
      separator: ', ',
      lastSeparator: ' và ',
      empty: 'Không.',
    },
  },
  tables: {
    sorted: {
      source: 'penalty',
      filters: [],
      sortBy: ['ward', 'name'],
      whenEmpty: 'keep',
      cells: [
        { kind: 'template', text: '{STT} {Tên cơ sở}' },
        {
          kind: 'mark',
          filters: [{ fieldId: 'approved', op: 'isFalse' }],
          mark: 'X',
        },
      ],
    },
  },
};

it('applies filters, formats values, joins lists, and renders the fallback per row', () => {
  const { placeholders, tables } = evaluate(
    config,
    sources,
    data,
    '2026-01-01',
  );
  expect(placeholders.get('count')).toEqual({ text: '01', numericZero: false });
  expect(placeholders.get('total')).toEqual({
    text: '3.250.000',
    numericZero: false,
  });
  expect(placeholders.get('previous')?.text).toBe('31/12/2025');
  expect(placeholders.get('list')?.text).toBe(
    '1. A tại Dĩ An - 1.250.000 (02) Có, 2. B và 3. C - 2.000.000',
  );
  expect(tables.get('sorted')?.rows).toEqual([
    ['1 B', 'X'],
    ['2 C', ''],
    ['3 A', ''],
  ]);
  expect(formatNumber(1234, 'thousands')).toBe('1.234');
  expect(formatNumber(5, 'pad2')).toBe('05');
});

it('distinguishes empty lists and numeric zero and validates labels without rows', () => {
  const empty = { ...data, penalty: [] };
  const { placeholders } = evaluate(config, sources, empty, '2026-01-01');
  expect(placeholders.get('count')).toEqual({ text: '00', numericZero: true });
  expect(placeholders.get('list')?.text).toBe('Không.');
  expect(() =>
    evaluate(
      {
        ...config,
        tables: {
          tableKey: {
            ...config.tables.sorted,
            cells: [{ kind: 'template', text: '[{Nhãn sai}]' }],
          },
        },
      },
      sources,
      empty,
      '2026-01-01',
    ),
  ).toThrow('Khóa “tableKey” có nhãn cột không xác định: “Nhãn sai”.');
});

it('treats fixed text made only of zeros as a zero number', () => {
  const { placeholders } = evaluate(
    {
      placeholders: {
        zero: { kind: 'text', text: '0' },
        padded: { kind: 'text', text: ' 00 ' },
        words: { kind: 'text', text: 'Không.' },
      },
      tables: {},
    },
    sources,
    data,
    '2026-12-18',
  );
  expect(placeholders.get('zero')?.numericZero).toBe(true);
  expect(placeholders.get('padded')?.numericZero).toBe(true);
  expect(placeholders.get('words')?.numericZero).toBe(false);
});
