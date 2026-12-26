import type { DataSource, EntityManager } from 'typeorm';
import { convertReportColumns } from './convert-report-columns';

type Agency = { id: string; name: string; is_active: number };

function database(agencies: Agency[] = [], migrated = false, mismatchAt = -1) {
  let verification = 0;
  const query = jest.fn((sql: string, parameters: unknown[] = []) => {
    if (sql.includes("'migration', 'report-columns'")) {
      return Promise.resolve({ affectedRows: migrated ? 0 : 1 });
    }
    if (sql.startsWith('SELECT id, name, is_active')) {
      return Promise.resolve(agencies);
    }
    if (sql.startsWith('SELECT id FROM table_column')) {
      return Promise.resolve([{ id: `${parameters[0] as string}-override` }]);
    }
    if (sql.includes('AS mismatched')) {
      return Promise.resolve([
        { mismatched: verification++ === mismatchAt ? '1' : '0' },
      ]);
    }
    return Promise.resolve({ affectedRows: 0 });
  });
  const manager = { query };
  const transaction = jest.fn(
    (operation: (manager: EntityManager) => Promise<void>) =>
      operation(manager as unknown as EntityManager),
  );
  return {
    source: { transaction } as unknown as DataSource,
    transaction,
    query,
  };
}

it('converts an empty database once with a TEXT agency column', async () => {
  const { source, query, transaction } = database();
  await convertReportColumns(source);
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][0]).toContain("'migration', 'report-columns'");
  const columns = query.mock.calls.filter(([sql]) =>
    sql.startsWith('UPDATE table_column'),
  );
  expect(columns.map(([, values]) => values)).toEqual([
    ['BOOLEAN', null, null, 'insurance', 'insurance-override'],
    ['TEXT', null, '[]', null, 'agency-override'],
    ['INTEGER', '{"min":0,"max":1000000}', null, null, 'guidelines-override'],
  ]);
  const updates = query.mock.calls.filter(([sql]) =>
    sql.startsWith('UPDATE inspection'),
  );
  expect(updates).toHaveLength(3);
  for (const [sql] of updates) {
    expect(sql).toContain('updated_at = updated_at');
    expect(sql).toContain(' WHERE ');
  }
  expect(updates[0][0]).toContain("JSON_EXTRACT('true', '$')");
  expect(updates[0][0]).toContain('WHERE i.has_insurance = 1');
  expect(updates[1][0]).toContain('WHERE EXISTS');
  expect(updates[2][0]).toContain('WHERE i.guideline_count IS NOT NULL');
  expect(
    query.mock.calls.filter(([sql]) => sql.includes('AS mismatched')),
  ).toHaveLength(3);
});

it('preserves override metadata and all agency ids, labels and visibility', async () => {
  const agencies = [
    { id: 'active-id', name: 'Cơ quan A', is_active: 1 },
    { id: 'inactive-id', name: 'Cơ quan B', is_active: 0 },
  ];
  const { source, query } = database(agencies);
  await convertReportColumns(source);
  expect(query).toHaveBeenCalledWith(
    'SELECT id, name, is_active FROM coordinating_agency ORDER BY name',
  );
  const updates = query.mock.calls.filter(([sql]) =>
    sql.startsWith('UPDATE table_column'),
  );
  for (const [sql] of updates) {
    expect(sql).not.toMatch(/\b(label|position|hidden)\s*=/);
  }
  expect(updates[1][1]).toEqual([
    'MULTI_DROPLIST',
    null,
    JSON.stringify([
      { id: 'active-id', label: 'Cơ quan A', hidden: false },
      { id: 'inactive-id', label: 'Cơ quan B', hidden: true },
    ]),
    null,
    'agency-override',
  ]);
  const checks = query.mock.calls.filter(([sql]) =>
    sql.includes('AS mismatched'),
  );
  for (const [sql, parameters] of checks) {
    expect(sql).toContain('ELSE JSON_EXTRACT(i.custom_values, ?) IS NULL');
    expect(sql).toContain('JSON_CONTAINS');
    expect(sql).toContain('JSON_LENGTH');
    expect(sql.match(/\?/g)).toHaveLength(parameters.length);
  }
});

it('does nothing when the marker already exists', async () => {
  const { source, query } = database([], true);
  await convertReportColumns(source);
  expect(query).toHaveBeenCalledTimes(1);
});

it.each([0, 1, 2])(
  'aborts the transaction on a value mismatch in column %s',
  async (index) => {
    const { source, transaction } = database([], false, index);
    await expect(convertReportColumns(source)).rejects.toThrow(
      'did not convert exactly in 1 rows',
    );
    expect(transaction).toHaveBeenCalledTimes(1);
  },
);
