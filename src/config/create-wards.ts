import type { DataSource } from 'typeorm';

const defaultWards = ['Dĩ An', 'Tân Đông Hiệp', 'Đông Hòa'];

export async function createWards(dataSource: DataSource) {
  await dataSource.query(
    `INSERT IGNORE INTO ward (id, name, is_active)
    SELECT UUID(), name, 1 FROM (
      SELECT TRIM(ward) AS name FROM facility WHERE ward IS NOT NULL AND TRIM(ward) <> ''
      UNION SELECT TRIM(ward) FROM outreach WHERE ward IS NOT NULL AND TRIM(ward) <> ''
      UNION SELECT ? UNION SELECT ? UNION SELECT ?
    ) names`,
    defaultWards,
  );
}
