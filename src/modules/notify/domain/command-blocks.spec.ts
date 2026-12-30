import type { Source } from '../../daily-word/domain/daily-word';
import { periodRange } from './notify-rules';
import { validateBlockFields, validateCommand } from './notify-settings';

const sources: Source[] = [
  {
    id: 'penalty',
    label: 'Xử phạt',
    fields: [
      { id: 'facilityName', label: 'Tên cơ sở', type: 'text' },
      { id: 'fine', label: 'Tiền phạt', type: 'money' },
    ],
  },
];
const count = {
  kind: 'count' as const,
  source: 'penalty' as const,
  filters: [],
  format: 'plain' as const,
};
const command = {
  name: 'thongke',
  description: 'Thống kê',
  roles: [],
  reply: 'Chào {ten}: {so_phat}',
  enabled: true,
  blocks: { so_phat: count, thua: count },
  period: 'this_week',
  mine: true,
};

it.each([
  ['today', '2027-01-01', '2027-01-01'],
  ['yesterday', '2026-12-31', '2026-12-31'],
  ['this_week', '2026-12-28', '2027-01-01'],
  ['this_month', '2027-01-01', '2027-01-01'],
] as const)('computes %s in Vietnam time', (period, from, to) => {
  expect(periodRange(period, new Date('2026-12-31T17:30:00Z'))).toEqual({
    from,
    to,
  });
});

it('keeps only referenced blocks and defaults the new fields', () => {
  expect(validateCommand(command).blocks).toEqual({ so_phat: count });
  expect(
    validateCommand({
      name: 'chao',
      description: 'Chào',
      roles: [],
      reply: 'Chào {ten}',
      enabled: true,
    }),
  ).toMatchObject({ blocks: {}, period: 'today', mine: false });
});

it.each([
  [{ reply: '{la}' }, '{la}'],
  [{ reply: '{a}', blocks: { a: count } }, 'Tên khối'],
  [{ reply: '{ten}', blocks: { ten: count } }, 'Tên khối'],
  [{ blocks: { so_phat: { kind: 'count' } } }, 'Cấu hình khối'],
  [{ period: 'year' }, 'Kỳ số liệu'],
  [{ mine: 'yes' }, 'Kỳ số liệu'],
])('rejects %j', (change, message) => {
  expect(() => validateCommand({ ...command, ...change })).toThrow(message);
});

it('checks block columns against the sources', () => {
  const sum = { ...count, kind: 'sum' as const, fieldId: 'fine' };
  expect(() => validateBlockFields({ tien: sum }, sources)).not.toThrow();
  expect(() =>
    validateBlockFields({ tien: { ...sum, fieldId: 'facilityName' } }, sources),
  ).toThrow('cột không hợp lệ');
  expect(() =>
    validateBlockFields(
      { so: { ...count, filters: [{ fieldId: 'gone', op: 'nonEmpty' }] } },
      sources,
    ),
  ).toThrow('cột không hợp lệ');
  expect(() =>
    validateBlockFields(
      {
        ds: {
          kind: 'list',
          source: 'penalty',
          filters: [],
          item: '{Không có}',
          fallbackItem: null,
          separator: ', ',
          lastSeparator: ' và ',
          empty: '',
        },
      },
      sources,
    ),
  ).toThrow('nhãn cột không xác định');
});
