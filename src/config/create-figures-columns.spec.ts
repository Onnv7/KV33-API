import type { DataSource, EntityManager } from 'typeorm';
import { defaultColumns } from '../modules/table-column/domain/builtin-columns';
import { createFiguresColumns } from './create-figures-columns';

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

it('seeds figures columns and groups the last two in the marker transaction', async () => {
  const { query, transaction, source } = sourceWithMarker(1);
  await createFiguresColumns(source);
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledTimes(10);

  const [marker, builtin, ...inserts] = query.mock.calls;
  expect(marker[0]).toContain('INSERT IGNORE INTO table_column');
  expect(marker[1].slice(1)).toEqual(['migration', 'figures-columns']);
  expect(builtin[0]).toContain("'figures'");
  expect(builtin[1].slice(1)).toEqual(['officer', 'Cán bộ', 0]);
  expect(defaultColumns('figures')).toMatchObject([
    { id: 'officer', locked: true, hidden: false },
  ]);

  const columns = inserts.slice(0, 6);
  expect(
    columns.map(([sql, params]) => {
      expect(sql).toContain("'figures', NULL, ?, 'INTEGER', 0");
      return params.slice(1);
    }),
  ).toEqual([
    ['Tuyên truyền, cam kết lắp đặt truyền tin báo cháy', '{"min":0}', 1],
    ['Số lượt khai báo cơ sở dữ liệu', '{"min":0}', 2],
    ['Gọi điện thoại nhắc nhở cơ sở', '{"min":0}', 3],
    ['Số cơ sở tuyên truyền qua Gmail', '{"min":0}', 4],
    ['Số cơ sở ngưng hoạt động', '{"min":0}', 5],
    ['Số cơ sở mới', '{"min":0}', 6],
  ]);
  const [group, update] = inserts.slice(6);
  expect(group[0]).toContain('INSERT INTO column_group');
  expect(group[0]).toContain("'figures'");
  expect(group[1].slice(1)).toEqual(['Điều tra cơ bản', 0]);
  expect(update[0]).toContain(
    'UPDATE table_column SET group_id = ? WHERE id IN (?, ?)',
  );
  expect(update[1]).toEqual([group[1][0], columns[4][1][0], columns[5][1][0]]);
});

it('leaves existing settings alone when the marker is already present', async () => {
  const { query, source } = sourceWithMarker(0);
  await createFiguresColumns(source);
  expect(query).toHaveBeenCalledTimes(1);
});
