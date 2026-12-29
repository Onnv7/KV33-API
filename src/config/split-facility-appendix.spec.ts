import type { DataSource, EntityManager } from 'typeorm';
import { splitFacilityAppendix } from './split-facility-appendix';

it('moves group values, preserves other options and does not run twice', async () => {
  let marked = false;
  const calls: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    calls.push({ sql, params });
    if (sql.includes('INSERT IGNORE')) {
      const affectedRows = marked ? 0 : 1;
      marked = true;
      return Promise.resolve({ affectedRows });
    }
    if (sql.includes('SELECT id, role'))
      return Promise.resolve([
        {
          id: 'old',
          role: 'appendix',
          position: 2,
          group_id: 'group',
          options: [
            { id: 'APPENDIX_2_GROUP_1', label: 'old' },
            { id: 'APPENDIX_3', label: 'III' },
          ],
        },
        {
          id: 'approval',
          role: 'approval',
          position: 3,
          group_id: 'group',
          options: [],
        },
      ]);
    if (sql.includes('SELECT id, position FROM column_group'))
      return Promise.resolve([{ id: 'group', position: 0 }]);
    if (sql.includes('SELECT id, custom_values FROM facility'))
      return Promise.resolve([
        {
          id: 'f1',
          custom_values: {
            old: ['APPENDIX_2_GROUP_1', 'APPENDIX_3'],
            other: 'kept',
          },
        },
        { id: 'f2', custom_values: { old: ['APPENDIX_2_GROUP_2'] } },
      ]);
    return Promise.resolve({});
  });
  const manager = { query } as unknown as EntityManager;
  const source = {
    transaction: (fn: (manager: EntityManager) => Promise<void>) => fn(manager),
  } as DataSource;
  await splitFacilityAppendix(source);
  const insert = calls.find(({ sql }) => sql.includes("'appendix2'"));
  const newId = insert?.params[0] as string;
  expect(JSON.parse(insert?.params[3] as string)).toEqual([
    { id: 'APPENDIX_2_GROUP_1', label: 'Nhóm 1', hidden: false },
    { id: 'APPENDIX_2_GROUP_2', label: 'Nhóm 2', hidden: false },
  ]);
  const oldUpdate = calls.find(({ sql }) => sql.includes('SET label = ?'));
  expect(JSON.parse(oldUpdate?.params[1] as string)).toEqual([
    { id: 'APPENDIX_3', label: 'III' },
  ]);
  const updates = calls.filter(({ sql }) =>
    sql.includes('UPDATE facility SET'),
  );
  expect(JSON.parse(updates[0].params[0] as string)).toEqual({
    old: ['APPENDIX_3'],
    other: 'kept',
    [newId]: 'APPENDIX_2_GROUP_1',
  });
  expect(JSON.parse(updates[1].params[0] as string)).toEqual({
    [newId]: 'APPENDIX_2_GROUP_2',
  });
  const count = calls.length;
  await splitFacilityAppendix(source);
  expect(calls).toHaveLength(count + 1);
});
