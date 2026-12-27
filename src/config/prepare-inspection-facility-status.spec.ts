import type { DataSource } from 'typeorm';
import { prepareInspectionFacilityStatus } from './prepare-inspection-facility-status';

it.each([
  { columns: [], alters: false },
  {
    columns: [
      { COLUMN_TYPE: 'enum', IS_NULLABLE: 'NO', COLUMN_DEFAULT: 'ACTIVE' },
    ],
    alters: true,
  },
  {
    columns: [
      { COLUMN_TYPE: 'varchar(36)', IS_NULLABLE: 'NO', COLUMN_DEFAULT: null },
    ],
    alters: true,
  },
  {
    columns: [
      {
        COLUMN_TYPE: 'varchar(36)',
        IS_NULLABLE: 'YES',
        COLUMN_DEFAULT: 'ACTIVE',
      },
    ],
    alters: true,
  },
  {
    columns: [
      { COLUMN_TYPE: 'varchar(36)', IS_NULLABLE: 'YES', COLUMN_DEFAULT: null },
    ],
    alters: false,
  },
])(
  'preserves existing values and timestamps before synchronization: %j',
  async ({ columns, alters }) => {
    const query = jest.fn().mockResolvedValue(columns);
    await prepareInspectionFacilityStatus({ query } as unknown as DataSource);
    expect(query).toHaveBeenCalledTimes(alters ? 2 : 1);
    if (alters) {
      expect(query).toHaveBeenLastCalledWith(
        'ALTER TABLE inspection MODIFY COLUMN facility_status varchar(36) NULL',
      );
    }
    expect(JSON.stringify(query.mock.calls)).not.toMatch(/DROP|UPDATE/);
  },
);

it('does not alter a second time after the column has been prepared', async () => {
  const query = jest
    .fn()
    .mockResolvedValueOnce([
      { COLUMN_TYPE: 'enum', IS_NULLABLE: 'NO', COLUMN_DEFAULT: 'ACTIVE' },
    ])
    .mockResolvedValueOnce(undefined)
    .mockResolvedValue([
      { COLUMN_TYPE: 'varchar(36)', IS_NULLABLE: 'YES', COLUMN_DEFAULT: null },
    ]);
  const source = { query } as unknown as DataSource;
  await prepareInspectionFacilityStatus(source);
  await prepareInspectionFacilityStatus(source);
  expect(
    query.mock.calls.filter(([sql]: [string]) => sql.startsWith('ALTER')),
  ).toHaveLength(1);
});
