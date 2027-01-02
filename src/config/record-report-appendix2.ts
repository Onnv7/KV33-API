import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

export async function recordReportAppendix2(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const marker = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'record-report-appendix2', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!marker.affectedRows) return;
    const [column] = await manager.query<{ id: string }[]>(
      `SELECT id FROM table_column
       WHERE table_name = 'facility' AND role = 'appendix2' AND type = 'SELECT'
       LIMIT 1`,
    );
    if (!column) return;
    const path = `$.${JSON.stringify(column.id)}`;
    await manager.query(
      `UPDATE inspection i INNER JOIN facility f ON f.id = i.facility_id
       SET i.appendix2 = JSON_UNQUOTE(JSON_EXTRACT(f.custom_values, ?)),
         i.updated_at = i.updated_at
       WHERE i.reportedAt IS NOT NULL AND i.appendix2 IS NULL
         AND JSON_TYPE(JSON_EXTRACT(f.custom_values, ?)) = 'STRING'`,
      [path, path],
    );
  });
}
