import type { DataSource } from 'typeorm';

export async function convertPenalties(dataSource: DataSource) {
  const legacyColumn = await dataSource.query<unknown[]>(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'penalty'
       AND column_name = 'record_number'`,
  );
  if (!legacyColumn.length) return;

  const penalties = await dataSource.query<unknown[]>(
    'SELECT 1 FROM penalty LIMIT 1',
  );
  const violationTable = await dataSource.query<unknown[]>(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name = 'penalty_violation'`,
  );
  const violations = violationTable.length
    ? await dataSource.query<unknown[]>(
        'SELECT 1 FROM penalty_violation LIMIT 1',
      )
    : [];
  if (penalties.length || violations.length)
    throw new Error(
      'Legacy penalty or penalty_violation data exists. Migrate it before synchronizing the schema.',
    );

  await dataSource.query('DROP TABLE IF EXISTS penalty_violation');
}
