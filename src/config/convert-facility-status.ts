import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { FacilityStatus } from '../shared/domain/enums';

const options = [
  [FacilityStatus.ACTIVE, 'Đang hoạt động'],
  [FacilityStatus.TEMPORARILY_SUSPENDED, 'Tạm ngưng hoạt động'],
  [FacilityStatus.INACTIVE, 'Ngưng hoạt động'],
  [FacilityStatus.DISSOLVED, 'Giải thể'],
].map(([id, label]) => ({ id, label, hidden: false }));

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  position: number;
  hidden: boolean | number;
};

export async function convertFacilityStatus(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'facility-status', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!inserted.affectedRows) return;

    const rows = await manager.query<ColumnRow[]>(
      `SELECT id, builtin_key, label, position, hidden FROM table_column
       WHERE table_name = 'facility' AND (builtin_key IS NULL OR builtin_key <> '__lock__')
       ORDER BY position, id`,
    );
    if (!rows.some((row) => row.builtin_key === 'facilityStatus')) {
      rows.push({
        id: randomUUID(),
        builtin_key: 'facilityStatus',
        label: 'Trạng thái cơ sở',
        position: 2,
        hidden: false,
      });
      rows.sort((a, b) => a.position - b.position);
    }
    let previousPosition = -Infinity;
    for (const row of rows) {
      const position = Math.max(row.position, previousPosition + 1);
      previousPosition = position;
      if (row.builtin_key !== 'facilityStatus') {
        if (position !== row.position) {
          await manager.query(
            'UPDATE table_column SET position = ? WHERE id = ?',
            [position, row.id],
          );
        }
        continue;
      }
      await manager.query(
        `INSERT INTO table_column
           (id, table_name, builtin_key, label, type, required, position, hidden, role, options)
         VALUES (?, 'facility', NULL, ?, 'SELECT', 1, ?, ?, 'facilityStatus', ?)
         ON DUPLICATE KEY UPDATE builtin_key = NULL, type = VALUES(type),
           required = VALUES(required), role = VALUES(role), options = VALUES(options),
           rules = NULL, position = VALUES(position)`,
        [row.id, row.label, position, row.hidden, JSON.stringify(options)],
      );
      await manager.query(
        `UPDATE facility f SET f.custom_values = JSON_MERGE_PATCH(
           COALESCE(f.custom_values, JSON_OBJECT()), JSON_OBJECT(?, f.facility_status)
         ), f.updated_at = f.updated_at`,
        [row.id],
      );
      const [{ mismatched }] = await manager.query<
        { mismatched: string | number }[]
      >(
        `SELECT COUNT(*) AS mismatched FROM facility f
         WHERE NOT (JSON_EXTRACT(f.custom_values, ?) <=>
           JSON_EXTRACT(JSON_QUOTE(f.facility_status), '$'))
           OR (f.facility_status IS NOT NULL AND f.facility_status NOT IN (?, ?, ?, ?))`,
        [`$.${JSON.stringify(row.id)}`, ...options.map(({ id }) => id)],
      );
      if (Number(mismatched)) {
        throw new Error(
          `Facility status column ${row.id} did not convert exactly in ${mismatched} rows.`,
        );
      }
    }
    await manager.query(
      `UPDATE inspection SET facility_status = NULL, updated_at = updated_at
       WHERE reportedAt IS NULL AND facility_status IS NOT NULL`,
    );
    const [{ mismatched }] = await manager.query<
      { mismatched: string | number }[]
    >(
      `SELECT COUNT(*) AS mismatched FROM inspection
       WHERE facility_status IS NOT NULL AND
         (reportedAt IS NULL OR facility_status NOT IN (?, ?, ?, ?))`,
      options.map(({ id }) => id),
    );
    if (Number(mismatched)) {
      throw new Error(
        `Inspection facility status did not convert exactly in ${mismatched} rows.`,
      );
    }
  });
}
