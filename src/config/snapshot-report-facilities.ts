import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { captureFacilitySnapshot } from '../modules/report/infrastructure/facility-report-snapshot';

export async function snapshotReportFacilities(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const marker = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'snapshot-report-facilities', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!marker.affectedRows) return;
    const facilities = await manager.query<{ id: string }[]>(
      `SELECT DISTINCT facility_id AS id FROM inspection
       WHERE reportedAt IS NOT NULL AND facility_snapshot IS NULL`,
    );
    for (const { id } of facilities) {
      const snapshot = await captureFacilitySnapshot(manager, id);
      if (!snapshot) continue;
      await manager.query(
        `UPDATE inspection SET facility_snapshot = ?, updated_at = updated_at
         WHERE facility_id = ? AND reportedAt IS NOT NULL
           AND facility_snapshot IS NULL`,
        [JSON.stringify(snapshot), id],
      );
    }
  });
}
