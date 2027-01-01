import type { DataSource, EntityManager } from 'typeorm';
import { mergeDissolvedStatus } from './merge-dissolved-status';

it('moves Giải thể into Ngưng hoạt động once', async () => {
  let marked = false;
  const calls: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    calls.push({ sql, params });
    if (sql.includes('INSERT IGNORE')) {
      const affectedRows = marked ? 0 : 1;
      marked = true;
      return Promise.resolve({ affectedRows });
    }
    if (sql.includes('SELECT id, options'))
      return Promise.resolve([
        {
          id: 'status',
          options: JSON.stringify([
            { id: 'ACTIVE', label: 'Đang hoạt động' },
            { id: 'INACTIVE', label: 'Ngưng hoạt động' },
            { id: 'DISSOLVED', label: 'Giải thể' },
          ]),
        },
      ]);
    return Promise.resolve({});
  });
  const manager = { query } as unknown as EntityManager;
  const source = {
    transaction: (run: (manager: EntityManager) => Promise<void>) =>
      run(manager),
  } as unknown as DataSource;

  await mergeDissolvedStatus(source);
  await mergeDissolvedStatus(source);

  const options = calls.find(({ sql }) => sql.includes('SET options'));
  expect(JSON.parse(options.params[0] as string)).toEqual([
    { id: 'ACTIVE', label: 'Đang hoạt động' },
    { id: 'INACTIVE', label: 'Ngưng hoạt động' },
  ]);
  const updates = calls.filter(
    ({ sql }) =>
      sql.startsWith('UPDATE facility') || sql.startsWith('UPDATE inspection'),
  );
  expect(updates).toHaveLength(3);
  updates.forEach(({ params }) => {
    expect(params).toContain('INACTIVE');
    expect(params).toContain('DISSOLVED');
  });
  expect(calls.filter(({ sql }) => sql.includes('INSERT IGNORE'))).toHaveLength(
    2,
  );
  expect(calls).toHaveLength(7);
});
