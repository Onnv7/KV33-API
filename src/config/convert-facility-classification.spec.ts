import type { DataSource, EntityManager } from 'typeorm';
import { convertFacilityClassification } from './convert-facility-classification';

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  position: number;
  hidden: boolean | number;
  type?: string;
  role?: string;
  required?: boolean;
  options?: { id: string; label: string; hidden: boolean }[];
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
        if (sql.includes("'migration', 'facility-classification'"))
          return Promise.resolve({ affectedRows: migrated ? 0 : 1 });
        if (sql.startsWith('SELECT id, builtin_key'))
          return Promise.resolve(
            [...working].sort((a, b) => a.position - b.position),
          );
        if (sql.startsWith('INSERT INTO table_column')) {
          const [id, label, type, required, position, hidden, role, options] =
            parameters as [
              string,
              string,
              string,
              boolean,
              number,
              boolean,
              string,
              string,
            ];
          const existing = working.find((row) => row.id === id);
          const converted = {
            id,
            builtin_key: null,
            label,
            type,
            required,
            position,
            hidden,
            role,
            options: JSON.parse(options) as ColumnRow['options'],
          };
          if (existing)
            Object.assign(existing, converted, {
              label: existing.label,
              hidden: existing.hidden,
            });
          else working.push(converted);
        }
        if (
          sql.startsWith('INSERT IGNORE INTO table_column') &&
          sql.includes("'facility', 'name'")
        ) {
          if (!working.some((row) => row.builtin_key === 'name'))
            working.push({
              id: parameters[0] as string,
              builtin_key: 'name',
              label: parameters[1] as string,
              position: parameters[2] as number,
              hidden: parameters[3] as boolean,
            });
        }
        if (sql.startsWith('UPDATE table_column SET position'))
          working.find(({ id }) => id === parameters[1]).position =
            parameters[0] as number;
        if (sql.includes('AS mismatched'))
          return Promise.resolve([
            { mismatched: verification++ === mismatchAt ? '1' : '0' },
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

it('creates dropdown classification columns on an empty database in one transaction', async () => {
  const db = database();
  await convertFacilityClassification(db.source);
  expect(db.transaction).toHaveBeenCalledTimes(1);
  const columns = db.rows().filter(({ role }) => role);
  expect(
    columns.map(({ role, type, required }) => ({ role, type, required })),
  ).toEqual([
    { role: 'ownerType', type: 'SELECT', required: true },
    { role: 'approval', type: 'SELECT', required: false },
    { role: 'appendix', type: 'MULTI_DROPLIST', required: true },
  ]);
  expect(columns[0].options).toEqual([
    { id: 'ORGANIZATION', label: 'Tổ chức', hidden: false },
    { id: 'INDIVIDUAL', label: 'Cá nhân', hidden: false },
  ]);
  expect(columns[1].options.map(({ label }) => label)).toEqual([
    'Chưa thẩm duyệt, chưa nghiệm thu',
    'Đã thẩm duyệt, chưa nghiệm thu',
    'Đã thẩm duyệt, đã nghiệm thu',
  ]);
  expect(columns[2].options.map(({ id }) => id)).toEqual([
    'APPENDIX_2_GROUP_1',
    'APPENDIX_2_GROUP_2',
    'APPENDIX_3',
    'APPENDIX_7',
  ]);
  const sorted = db.rows().sort((a, b) => a.position - b.position);
  expect(sorted[0].builtin_key).toBe('name');
  expect(sorted[1].role).toBe('ownerType');
});

it('preserves overrides, custom columns and stable tied ordering around the new owner column', async () => {
  const db = database([
    {
      id: 'name',
      builtin_key: 'name',
      label: 'Name override',
      position: 10,
      hidden: false,
    },
    {
      id: 'approval',
      builtin_key: 'fireSafetyApprovalStatus',
      label: 'Approval override',
      position: 20,
      hidden: true,
    },
    {
      id: 'appendix',
      builtin_key: 'facilityAppendixList',
      label: 'Appendix override',
      position: 21,
      hidden: true,
    },
    {
      id: 'custom',
      builtin_key: null,
      label: 'Custom',
      position: 21,
      hidden: false,
    },
  ]);
  await convertFacilityClassification(db.source);
  expect(db.rows().find(({ id }) => id === 'approval')).toMatchObject({
    label: 'Approval override',
    position: 20,
    hidden: true,
    builtin_key: null,
    role: 'approval',
  });
  expect(db.rows().find(({ id }) => id === 'appendix')).toMatchObject({
    label: 'Appendix override',
    position: 21,
    hidden: true,
    builtin_key: null,
    role: 'appendix',
  });
  expect(db.rows().find(({ id }) => id === 'custom')).toMatchObject({
    position: 22,
    label: 'Custom',
  });
  expect(db.rows().find(({ role }) => role === 'ownerType').position).toBe(11);
});

it('copies all facilities without changing timestamps and verifies JSON values as sets', async () => {
  const db = database();
  await convertFacilityClassification(db.source);
  const updates = db.query.mock.calls.filter(([sql]: [string]) =>
    sql.startsWith('UPDATE facility f'),
  ) as [string, unknown[]][];
  expect(updates).toHaveLength(3);
  for (const [sql] of updates) {
    expect(sql).toContain('f.updated_at = f.updated_at');
    expect(sql).not.toMatch(
      /is_deleted|APPENDIX_3.*fire_safety_approval_status/s,
    );
  }
  const approval = updates.find(([sql]) =>
    sql.includes('f.fire_safety_approval_status'),
  )[0];
  expect(approval).not.toContain('facility_appendix');
  expect(approval).toContain(
    "JSON_EXTRACT(JSON_QUOTE(f.fire_safety_approval_status), '$')",
  );
  const appendix = updates.find(([sql]) =>
    sql.includes('JSON_MERGE_PRESERVE'),
  )[0];
  const ids = [
    'APPENDIX_2_GROUP_1',
    'APPENDIX_2_GROUP_2',
    'APPENDIX_3',
    'APPENDIX_7',
  ];
  expect(ids.map((id) => appendix.indexOf(id))).toEqual(
    [...ids.map((id) => appendix.indexOf(id))].sort((a, b) => a - b),
  );
  const checks = db.query.mock.calls.filter(([sql]: [string]) =>
    sql.includes('AS mismatched'),
  ) as [string, unknown[]][];
  expect(checks).toHaveLength(3);
  for (const [sql, parameters] of checks) {
    expect(sql.match(/JSON_CONTAINS/g)).toHaveLength(2);
    expect(sql).toContain('ELSE JSON_EXTRACT(f.custom_values, ?) IS NULL');
    expect(sql).not.toMatch(/is_deleted/);
    expect(parameters).toHaveLength(4);
  }
});

it.each([0, 1, 2])(
  'rolls back the marker and all columns on verification mismatch %i',
  async (mismatchAt) => {
    const db = database([], mismatchAt);
    await expect(convertFacilityClassification(db.source)).rejects.toThrow(
      'did not convert exactly',
    );
    expect(db.rows()).toEqual([]);
    await expect(convertFacilityClassification(db.source)).rejects.toThrow(
      'did not convert exactly',
    );
  },
);

it('skips an already committed migration without duplicating columns or values', async () => {
  const db = database();
  await convertFacilityClassification(db.source);
  const original = db.rows();
  db.query.mockClear();
  await convertFacilityClassification(db.source);
  expect(db.query).toHaveBeenCalledTimes(1);
  expect(db.rows()).toEqual(original);
});
