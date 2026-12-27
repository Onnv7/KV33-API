import type { DataSource, EntityManager } from 'typeorm';
import { TypeOrmTableColumnStore } from '../modules/table-column/infrastructure/typeorm-table-column-store';
import { convertFacilityColumns } from './convert-facility-columns';

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  position: number;
  hidden: boolean | number;
  type?: string;
  required?: boolean;
};

function database(
  initial: ColumnRow[] = [],
  migrated = false,
  mismatchAt = -1,
) {
  const rows = initial.map((row) => ({ ...row }));
  let verification = 0;
  const query = jest.fn((sql: string, parameters: unknown[] = []) => {
    if (sql.includes("'migration', 'facility-columns'")) {
      return Promise.resolve({ affectedRows: migrated ? 0 : 1 });
    }
    if (sql.startsWith('SELECT id, builtin_key'))
      return Promise.resolve([...rows]);
    if (sql.startsWith('INSERT INTO table_column')) {
      const [id] = parameters as [string];
      const converted = sql.includes("VALUES (?, 'facility', NULL");
      const [, key, label, required, position, hidden] = parameters;
      const existing = rows.find((row) => row.id === id);
      const row = converted
        ? {
            id,
            builtin_key: null,
            label: key as string,
            type: label as string,
            required: required as boolean,
            position: position as number,
            hidden: hidden as boolean,
          }
        : {
            id,
            builtin_key: key as string,
            label: label as string,
            position: required as number,
            hidden: position as boolean,
          };
      if (existing) {
        Object.assign(existing, row, {
          label: existing.label,
          hidden: existing.hidden,
        });
      } else rows.push(row);
    }
    if (sql.startsWith('UPDATE table_column SET position')) {
      rows.find(({ id }) => id === parameters[1]).position =
        parameters[0] as number;
    }
    if (sql.includes('AS mismatched')) {
      return Promise.resolve([
        { mismatched: verification++ === mismatchAt ? '1' : '0' },
      ]);
    }
    return Promise.resolve({ affectedRows: 0 });
  });
  const transaction = jest.fn(
    (operation: (manager: EntityManager) => Promise<void>) =>
      operation({ query } as unknown as EntityManager),
  );
  return {
    source: { transaction } as unknown as DataSource,
    rows,
    transaction,
    query,
  };
}

async function effectiveOrder(rows: ColumnRow[]) {
  const builder = {
    where: () => builder,
    andWhere: () => builder,
    getMany: () =>
      Promise.resolve(
        rows.map((row) => ({
          ...row,
          builtinKey: row.builtin_key,
        })),
      ),
  };
  const source = {
    manager: { getRepository: () => ({ createQueryBuilder: () => builder }) },
  } as unknown as DataSource;
  return (await new TypeOrmTableColumnStore(source).list('facility')).map(
    ({ label }) => label,
  );
}

it('converts an empty database in one transaction and preserves the default order', async () => {
  const { source, transaction, query, rows } = database();
  await convertFacilityColumns(source);
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][0]).toContain("'migration', 'facility-columns'");
  expect(
    rows.find(({ builtin_key }) => builtin_key === 'facilityStatus'),
  ).toMatchObject({ label: 'Trạng thái cơ sở', position: 2 });
  expect(await effectiveOrder(rows)).toEqual([
    'Tên cơ sở',
    'Trạng thái hồ sơ',
    'Mã PC07 / Mã Trung tâm chỉ huy',
    'Địa chỉ',
    'Năm thành lập',
    'Số tầng',
    'Tổng diện tích (m²)',
    'Thể tích (m³)',
    'Ngành nghề',
    'Đã khai báo CSDL trung tâm chỉ huy?',
    'Đã cam kết truyền tin?',
    'Đã lắp đặt thiết bị truyền tin?',
    'Cán bộ quản lý',
  ]);
  expect(
    rows
      .filter(({ builtin_key }) => builtin_key === null)
      .map(({ type, required }) => [type, required]),
  ).toEqual([
    ['INTEGER', true],
    ['INTEGER', true],
    ['NUMBER', true],
    ['NUMBER', true],
    ['BOOLEAN', false],
    ['BOOLEAN', false],
    ['BOOLEAN', false],
  ]);
});

it('keeps partial overrides and custom columns in order, including tied positions', async () => {
  const { source, rows } = database([
    {
      id: 'year',
      builtin_key: 'establishedYear',
      label: 'Year',
      position: 40,
      hidden: true,
    },
    {
      id: 'center',
      builtin_key: 'commandCenterStatus',
      label: 'Center',
      position: 2,
      hidden: true,
    },
    {
      id: 'custom',
      builtin_key: null,
      label: 'Custom',
      position: 3,
      hidden: false,
    },
    {
      id: 'name',
      builtin_key: 'name',
      label: 'Name override',
      position: -2,
      hidden: false,
    },
  ]);
  await convertFacilityColumns(source);
  expect(await effectiveOrder(rows)).toEqual([
    'Name override',
    'Trạng thái hồ sơ',
    'Center',
    'Đã cam kết truyền tin?',
    'Đã lắp đặt thiết bị truyền tin?',
    'Mã PC07 / Mã Trung tâm chỉ huy',
    'Custom',
    'Địa chỉ',
    'Số tầng',
    'Tổng diện tích (m²)',
    'Thể tích (m³)',
    'Ngành nghề',
    'Cán bộ quản lý',
    'Year',
  ]);
  expect(rows.find(({ id }) => id === 'year')).toMatchObject({
    position: 40,
    label: 'Year',
    hidden: true,
    builtin_key: null,
  });
  expect(rows.find(({ id }) => id === 'center')).toMatchObject({
    label: 'Center',
    hidden: true,
    builtin_key: null,
  });
  expect(
    rows.filter(({ type }) => type === 'BOOLEAN').map(({ hidden }) => hidden),
  ).toEqual([true, true, true]);
});

it('copies and verifies each value after metadata, using left joins and safe numeric comparisons', async () => {
  const { source, query } = database();
  await convertFacilityColumns(source);
  const calls = query.mock.calls;
  const firstUpdate = calls.findIndex(([sql]) =>
    sql.startsWith('UPDATE facility'),
  );
  expect(
    calls.slice(firstUpdate).filter(([sql]) => sql.startsWith('INSERT')),
  ).toHaveLength(0);
  const copies = calls.slice(firstUpdate);
  expect(copies).toHaveLength(14);
  for (let index = 0; index < copies.length; index += 2) {
    const [update, values] = copies[index];
    const [verify, paths] = copies[index + 1];
    expect(update).toContain('LEFT JOIN facility_scale');
    expect(verify).toContain('LEFT JOIN facility_scale');
    expect(update).toContain('f.updated_at = f.updated_at');
    expect(update).not.toContain('is_deleted');
    expect(verify).not.toContain('is_deleted');
    expect(verify).toContain('AS mismatched');
    expect(verify).toContain('ELSE JSON_EXTRACT(f.custom_values, ?) IS NULL');
    expect(verify.match(/\?/g)).toHaveLength(paths.length);
    expect(
      paths.every((path) => path === `$.${JSON.stringify(values[0])}`),
    ).toBe(true);
    if (index < 4) expect(verify).toContain('AS JSON)');
    if (index === 4 || index === 6)
      expect(verify).toContain('AS DECIMAL(65, 30)');
    if (index >= 8) {
      expect(update).toContain("JSON_EXTRACT('true', '$')");
      expect(update).toMatch(/WHERE c\.[a-z_]+ = 1$/);
    } else expect(update).toMatch(/WHERE [fs]\.[a-z_]+ IS NOT NULL$/);
  }
});

it('does nothing after a successful conversion', async () => {
  const { source, query } = database([], true);
  await convertFacilityColumns(source);
  expect(query).toHaveBeenCalledTimes(1);
});

it('covers a missing scale, nulls, zero, decimals and deleted facilities', async () => {
  type FacilityRow = {
    f: Record<string, unknown>;
    s: Record<string, unknown> | null;
    c: Record<string, unknown> | null;
    customValues: Record<string, unknown>;
  };
  const facilities: FacilityRow[] = [
    {
      f: { established_year: 2020, is_deleted: 0, updated_at: 'original' },
      s: null,
      c: null,
      customValues: { other: 'kept' },
    },
    {
      f: { established_year: null, is_deleted: 1, updated_at: 'original' },
      s: { number_of_floors: 0, total_area: '120.50', volume: null },
      c: {
        is_db_declared: 1,
        is_transmission_commitment: 0,
        has_installed_transmission: null,
      },
      customValues: {},
    },
  ];
  const { source, query } = database();
  const metadataQuery = query.getMockImplementation();
  const ids = new Map<string, string>();
  query.mockImplementation((sql, parameters = []) => {
    if (!sql.startsWith('UPDATE facility') && !sql.includes('AS mismatched')) {
      return metadataQuery(sql, parameters);
    }
    expect(sql).toContain('LEFT JOIN facility_scale');
    expect(sql).toContain('LEFT JOIN command_center');
    expect(sql).not.toContain('is_deleted');
    const [, alias, field, condition] = sql.match(
      /(?:WHERE |CASE WHEN )([fsc])\.([a-z_]+) (IS NOT NULL|= 1)/,
    );
    const updating = sql.startsWith('UPDATE facility');
    const id = updating
      ? (parameters[0] as string)
      : (JSON.parse((parameters[0] as string).slice(2)) as string);
    ids.set(field, id);
    let mismatched = 0;
    for (const facility of facilities) {
      const value = facility[alias as 'f' | 's' | 'c']?.[field];
      const present = condition === '= 1' ? value === 1 : value != null;
      const expected = present
        ? condition === '= 1'
          ? true
          : Number(value)
        : undefined;
      if (updating && present) facility.customValues[id] = expected;
      if (!updating && facility.customValues[id] !== expected) mismatched++;
    }
    return updating
      ? Promise.resolve({ affectedRows: 1 })
      : Promise.resolve([{ mismatched: String(mismatched) }]);
  });
  await convertFacilityColumns(source);
  expect(facilities[0].customValues).toEqual({
    other: 'kept',
    [ids.get('established_year')]: 2020,
  });
  expect(facilities[1].customValues).toEqual({
    [ids.get('number_of_floors')]: 0,
    [ids.get('total_area')]: 120.5,
    [ids.get('is_db_declared')]: true,
  });
  expect(facilities.map(({ f }) => f.updated_at)).toEqual([
    'original',
    'original',
  ]);
});

it.each([0, 1, 2, 3, 4, 5, 6])(
  'aborts on a mismatch in column %s',
  async (index) => {
    const { source, transaction } = database([], false, index);
    await expect(convertFacilityColumns(source)).rejects.toThrow(
      'did not convert exactly in 1 rows',
    );
    expect(transaction).toHaveBeenCalledTimes(1);
  },
);

test('keeps the limits the form used to enforce', async () => {
  const { source, query } = database();
  await convertFacilityColumns(source);
  const rules = query.mock.calls
    .filter(([sql]) => sql.includes("VALUES (?, 'facility', NULL"))
    .map(([, parameters]) => parameters.at(-1));
  expect(rules).toEqual([
    '{"min":1900}',
    '{"min":0}',
    '{"min":0.01}',
    '{"min":0.01}',
    null,
    null,
    null,
  ]);
});
