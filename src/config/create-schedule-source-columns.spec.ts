import type { DataSource } from 'typeorm';
import { createScheduleSourceColumns } from './create-schedule-source-columns';

function setup(affected: (sql: string) => number) {
  const query = jest.fn((sql: string, parameters: unknown[]) =>
    Promise.resolve({ affectedRows: affected(sql), parameters }),
  );
  const dataSource = {
    transaction: (work: (manager: { query: typeof query }) => unknown) =>
      work({ query }),
  } as unknown as DataSource;
  return { query, dataSource };
}

it('does nothing once the marker exists', async () => {
  const { query, dataSource } = setup(() => 0);
  await createScheduleSourceColumns(dataSource);
  expect(query).toHaveBeenCalledTimes(1);
});

it('converts existing rows and creates the missing source columns', async () => {
  const { query, dataSource } = setup((sql) =>
    sql.includes('UPDATE') ? 0 : 1,
  );
  await createScheduleSourceColumns(dataSource);
  const sources = query.mock.calls.filter(([sql]) => sql.includes('DUAL'));
  expect(sources.map(([, parameters]) => parameters[1])).toEqual([
    'name',
    'pc07Code',
    'streetName',
    'neighborhood',
    'ward',
  ]);
});
