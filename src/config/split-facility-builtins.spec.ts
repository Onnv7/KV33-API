import type { DataSource, EntityManager } from 'typeorm';
import { splitFacilityBuiltins } from './split-facility-builtins';

it('splits rows, copies field rules, orders columns, groups industry and runs once', async () => {
  let migrated = false;
  const rows = [
    { id: 'n', builtin_key: 'name', position: 0, hidden: false, rules: null },
    {
      id: 'c',
      builtin_key: 'facilityCodes',
      position: 1,
      hidden: true,
      rules: {
        fields: {
          pc07RecordCode: { required: false },
          commandCenterCode: { maxLength: 20 },
        },
      },
    },
    {
      id: 'a',
      builtin_key: 'address',
      position: 2,
      hidden: true,
      rules: { fields: { ward: { required: false } } },
    },
    {
      id: 'i',
      builtin_key: 'industry',
      position: 3,
      hidden: false,
      rules: null,
    },
    { id: 'x', builtin_key: null, position: 4, hidden: false, rules: null },
  ];
  const query = jest.fn((sql: string) => {
    if (sql.includes("'migration', 'split-facility-builtins'")) {
      const affectedRows = migrated ? 0 : 1;
      migrated = true;
      return Promise.resolve({ affectedRows });
    }
    if (sql.startsWith('SELECT id')) return Promise.resolve(rows);
    if (sql.startsWith('SELECT position'))
      return Promise.resolve([{ position: 4 }]);
    return Promise.resolve({ affectedRows: 1 });
  });
  const source = {
    transaction: async (run: (manager: EntityManager) => Promise<void>) =>
      run({ query } as unknown as EntityManager),
  } as unknown as DataSource;
  await splitFacilityBuiltins(source);
  const calls = query.mock.calls as unknown as [string, unknown[]][];
  const group = calls.find(([sql]) =>
    sql.startsWith('INSERT INTO column_group'),
  )[1];
  expect(group.slice(1)).toEqual(['Lĩnh vực / Ngành nghề', 5]);
  const updates = calls.filter(([sql]) =>
    sql.startsWith('UPDATE table_column'),
  );
  expect(updates.find(([, p]) => p.includes('c'))[1]).toEqual([
    'pc07Code',
    'Mã PC07',
    1,
    JSON.stringify({ fields: { pc07RecordCode: { required: false } } }),
    'c',
  ]);
  expect(updates.find(([, p]) => p.includes('a'))[1]).toEqual([
    'streetName',
    'Số nhà, đường',
    3,
    null,
    'a',
  ]);
  expect(updates.find(([, p]) => p.includes('i'))[1]).toEqual([
    7,
    group[0],
    'i',
  ]);
  expect(updates.find(([, p]) => p.includes('x'))[1]).toEqual([
    8,
    group[0],
    'x',
  ]);
  const inserts = calls.filter(([sql]) =>
    sql.startsWith('INSERT INTO table_column'),
  );
  expect(inserts.map(([, p]) => p.slice(1))).toEqual([
    [
      'commandCenterCode',
      'Mã Trung tâm chỉ huy',
      2,
      true,
      JSON.stringify({ fields: { commandCenterCode: { maxLength: 20 } } }),
    ],
    ['neighborhood', 'Khu phố', 4, true, null],
    [
      'ward',
      'Phường',
      5,
      true,
      JSON.stringify({ fields: { ward: { required: false } } }),
    ],
    ['Lĩnh vực', 6, group[0]],
  ]);
  query.mockClear();
  await splitFacilityBuiltins(source);
  expect(query).toHaveBeenCalledTimes(1);
});
