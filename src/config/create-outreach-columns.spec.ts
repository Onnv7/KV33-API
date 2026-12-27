import type { DataSource, EntityManager } from 'typeorm';
import { createOutreachColumns } from './create-outreach-columns';

function sourceWithMarker(affectedRows: number) {
  const query = jest
    .fn<Promise<{ affectedRows: number }>, [string, unknown[]]>()
    .mockResolvedValueOnce({ affectedRows });
  const manager = { query } as unknown as EntityManager;
  const transaction = jest.fn(
    (work: (manager: EntityManager) => Promise<void>) => work(manager),
  );
  return {
    query,
    transaction,
    source: { transaction } as unknown as DataSource,
  };
}

it('seeds ordered outreach columns and option IDs in the marker transaction', async () => {
  const { source, query, transaction } = sourceWithMarker(1);
  await createOutreachColumns(source);
  expect(transaction).toHaveBeenCalledTimes(1);
  const [marker, ...inserts] = query.mock.calls;
  expect(marker[0]).toContain('INSERT IGNORE INTO table_column');
  expect(marker[1]).toEqual([
    expect.any(String),
    'migration',
    'outreach-columns',
  ]);

  const builtin = inserts.slice(0, 5).map(([, args]) => args.slice(1));
  expect(builtin).toEqual([
    ['officer', 'Cán bộ thực hiện', 0],
    ['organisation', 'Tên cơ sở / đơn vị', 1],
    ['ward', 'Phường', 2],
    ['date', 'Ngày', 3],
    ['updated', 'Cập nhật cuối', 4],
  ]);

  const custom = inserts.slice(5).map(([sql, args]) => {
    expect(sql).toContain("'outreach', NULL");
    const [, label, type, required, rules, options, role, position] = args;
    return [
      label,
      type,
      required,
      typeof rules === 'string' ? (JSON.parse(rules) as unknown) : rules,
      typeof options === 'string' ? (JSON.parse(options) as unknown) : options,
      role,
      position,
    ];
  });
  const labels = [
    'Trực tiếp',
    'Gmail',
    'Mạng xã hội',
    'Tài liệu/tờ rơi',
    'Hướng dẫn 114',
    'An toàn điện',
    'Trang thiết bị PCCC',
  ];
  expect(custom).toEqual([
    ['Địa chỉ', 'TEXT', false, { maxLength: 255 }, null, 'outreachAddress', 5],
    [
      'Hình thức',
      'MULTI_SELECT',
      false,
      null,
      labels.map((label) => ({
        id: expect.stringMatching(/^[\da-f-]{36}$/) as unknown,
        label,
        hidden: false,
      })),
      null,
      6,
    ],
    ['Số buổi', 'INTEGER', true, { min: 0, max: 1_000_000 }, null, null, 7],
    [
      'Số người tham dự',
      'INTEGER',
      true,
      { min: 0, max: 1_000_000 },
      null,
      null,
      8,
    ],
    ['Thành phần', 'TEXT', false, null, null, null, 9],
    ['Ghi chú', 'LONG_TEXT', false, null, null, null, 10],
  ]);
  const options = custom[1][4] as { id: string }[];
  expect(new Set(options.map(({ id }) => id)).size).toBe(labels.length);
});

it('leaves existing settings alone when the marker is already present', async () => {
  const { source, query } = sourceWithMarker(0);
  await createOutreachColumns(source);
  expect(query).toHaveBeenCalledTimes(1);
});
