import type { DataSource, EntityManager } from 'typeorm';
import { createFacilityGroups } from './create-facility-groups';

it('creates populated facility groups once, reusing existing names and preserving assigned columns', async () => {
  let migrated = false;
  const columns: {
    id: string;
    label: string;
    role: string | null;
    groupId: string | null;
  }[] = [
    { id: 'a', label: 'Năm thành lập', role: null, groupId: null },
    { id: 'b', label: 'Đã cam kết truyền tin?', role: null, groupId: null },
    { id: 'c', label: 'Khác', role: 'approval', groupId: null },
    { id: 'd', label: 'Số tầng', role: null, groupId: 'other' },
  ];
  const groups = [{ id: 'existing', name: 'quy mô', position: 4 }];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    if (sql.includes("'migration', 'facility-groups'"))
      return Promise.resolve({ affectedRows: migrated ? 0 : 1 });
    if (sql.startsWith('SELECT id, label'))
      return Promise.resolve(columns.filter((column) => !column.groupId));
    if (sql.startsWith('SELECT id, name')) return Promise.resolve([...groups]);
    if (sql.startsWith('INSERT INTO column_group'))
      groups.push({
        id: params[0] as string,
        name: params[1] as string,
        position: params[2] as number,
      });
    if (sql.startsWith('UPDATE table_column'))
      columns.find((column) => column.id === params[1]).groupId =
        params[0] as string;
    return Promise.resolve({ affectedRows: 1 });
  });
  const source = {
    transaction: async (
      operation: (manager: EntityManager) => Promise<void>,
    ) => {
      await operation({ query } as unknown as EntityManager);
      migrated = true;
    },
  } as DataSource;
  await createFacilityGroups(source);
  expect(groups.map((group) => group.name)).toEqual([
    'quy mô',
    'Trung tâm chỉ huy',
    'Phân loại PCCC',
  ]);
  expect(columns.map((column) => column.groupId)).toEqual([
    'existing',
    groups[1].id,
    groups[2].id,
    'other',
  ]);
  await createFacilityGroups(source);
  expect(groups).toHaveLength(3);
  expect(
    query.mock.calls.filter(([sql]) => sql.startsWith('UPDATE table_column')),
  ).toHaveLength(3);
});
