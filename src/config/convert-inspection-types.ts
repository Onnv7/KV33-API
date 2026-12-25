import type { DataSource } from 'typeorm';
import { readSeed } from '../database/seeds/seed-data';

export async function convertInspectionTypes(dataSource: DataSource) {
  const legacyColumn = await dataSource.query<unknown[]>(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'inspection'
       AND column_name = 'type' AND data_type = 'enum'`,
  );
  if (!legacyColumn.length) return;

  await dataSource.query(
    `CREATE TABLE IF NOT EXISTS inspection_type (
       id varchar(36) NOT NULL PRIMARY KEY,
       name varchar(150) NOT NULL,
       is_active tinyint NOT NULL DEFAULT 1
     )`,
  );
  for (const { id, name } of readSeed<{ id: string; name: string }>(
    './src/database/seeds/data/inspection-type.data.json',
  )) {
    await dataSource.query(
      'INSERT IGNORE INTO inspection_type (id, name) VALUES (?, ?)',
      [id, name],
    );
  }
  await dataSource.query(
    'ALTER TABLE inspection CHANGE COLUMN `type` type_id varchar(36) NOT NULL',
  );
}
