import type { DataSource, EntityManager } from 'typeorm';
import { convertFacilityStatus } from './convert-facility-status';

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  hidden: boolean;
  position: number;
};

function database(initial: ColumnRow[] = [], mismatchAt = -1) {
  let rows = initial.map((row) => ({ ...row }));
  let migrated = false;
  const query = jest.fn();
  const transaction = jest.fn(
    async (run: (manager: EntityManager) => Promise<void>) => {
      const working = rows.map((row) => ({ ...row }));
      let verification = 0;
      query.mockImplementation((sql: string, parameters: unknown[] = []) => {
        if (sql.includes("'migration', 'facility-status'"))
          return Promise.resolve({ affectedRows: migrated ? 0 : 1 });
        if (sql.startsWith('SELECT id, builtin_key'))
          return Promise.resolve(
            [...working].sort(
              (a, b) => a.position - b.position || a.id.localeCompare(b.id),
            ),
          );
        if (sql.startsWith('INSERT INTO table_column')) {
          const [id, label, position, hidden] = parameters as [
            string,
            string,
            number,
            boolean,
          ];
          const converted = { id, label, position, hidden, builtin_key: null };
          const existing = working.find((row) => row.id === id);
          if (existing) Object.assign(existing, converted);
          else working.push(converted);
        }
        if (sql.startsWith('UPDATE table_column SET position')) {
          working.find(({ id }) => id === parameters[1]).position =
            parameters[0] as number;
        }
        if (sql.includes('AS mismatched'))
          return Promise.resolve([
            { mismatched: verification++ === mismatchAt ? 1 : 0 },
          ]);
        return Promise.resolve({ affectedRows: 0 });
      });
      await run({ query } as unknown as EntityManager);
      rows = working;
      migrated = true;
    },
  );
  return {
    source: { transaction } as unknown as DataSource,
    query,
    transaction,
    rows: () => rows,
  };
}

it('creates the required SELECT role with enum codes and web labels on an empty database', async () => {
  const db = database();
  await convertFacilityStatus(db.source);
  expect(db.transaction).toHaveBeenCalledTimes(1);
  const [sql, parameters] = db.query.mock.calls.find(([sql]: [string]) =>
    sql.startsWith('INSERT INTO table_column'),
  ) as [string, unknown[]];
  expect(sql).toContain("'SELECT', 1");
  expect(sql).toContain("'facilityStatus'");
  expect(parameters.slice(1, 4)).toEqual(['Trạng thái cơ sở', 2, false]);
  expect(JSON.parse(parameters[4] as string)).toEqual([
    { id: 'ACTIVE', label: 'Đang hoạt động', hidden: false },
    {
      id: 'TEMPORARILY_SUSPENDED',
      label: 'Tạm ngưng hoạt động',
      hidden: false,
    },
    { id: 'INACTIVE', label: 'Ngưng hoạt động', hidden: false },
    { id: 'DISSOLVED', label: 'Giải thể', hidden: false },
  ]);
});

it('retains overrides and stable order, copies deleted facilities, clears only unreported inspections and verifies every value', async () => {
  const db = database([
    { id: 'b', builtin_key: null, label: 'B', position: 9, hidden: false },
    {
      id: 'a',
      builtin_key: 'facilityStatus',
      label: 'Renamed status',
      position: 9,
      hidden: true,
    },
    { id: 'c', builtin_key: null, label: 'C', position: 10, hidden: false },
  ]);
  await convertFacilityStatus(db.source);
  expect(db.rows()).toEqual(
    expect.arrayContaining([
      {
        id: 'a',
        builtin_key: null,
        label: 'Renamed status',
        position: 9,
        hidden: true,
      },
      { id: 'b', builtin_key: null, label: 'B', position: 10, hidden: false },
      { id: 'c', builtin_key: null, label: 'C', position: 11, hidden: false },
    ]),
  );
  const sql = db.query.mock.calls.map(([sql]: [string]) => sql).join('\n');
  expect(sql).toContain('ORDER BY position, id');
  expect(sql).toContain('f.updated_at = f.updated_at');
  expect(sql).not.toContain('is_deleted');
  expect(sql).toContain('JSON_EXTRACT(f.custom_values, ?) <=>');
  expect(sql).toContain('facility_status NOT IN (?, ?, ?, ?)');
  expect(sql).toContain(
    'WHERE reportedAt IS NULL AND facility_status IS NOT NULL',
  );
  expect(sql).toContain('updated_at = updated_at');
  expect(
    db.query.mock.calls.filter(([sql]: [string]) =>
      sql.includes('AS mismatched'),
    ),
  ).toHaveLength(2);
});

it.each([0, 1])(
  'rolls back the marker and all changes after mismatch %i',
  async (mismatchAt) => {
    const db = database([], mismatchAt);
    await expect(convertFacilityStatus(db.source)).rejects.toThrow(
      'did not convert exactly',
    );
    expect(db.rows()).toEqual([]);
    await expect(convertFacilityStatus(db.source)).rejects.toThrow(
      'did not convert exactly',
    );
  },
);

it('skips an already committed marker', async () => {
  const db = database();
  await convertFacilityStatus(db.source);
  const rows = db.rows();
  db.query.mockClear();
  await convertFacilityStatus(db.source);
  expect(db.query).toHaveBeenCalledTimes(1);
  expect(db.rows()).toEqual(rows);
});
