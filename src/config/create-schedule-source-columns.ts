import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

const marker = ['migration', 'schedule-sources'];

const layout: [key: string, label: string, sourceKey?: string][] = [
  ['inspectionDate', 'Ngày kiểm tra'],
  ['facilityName', 'Tên cơ sở', 'name'],
  ['pc07Code', 'Mã PC07', 'pc07Code'],
  ['streetName', 'Số nhà/đường', 'streetName'],
  ['neighborhood', 'Khu phố', 'neighborhood'],
  ['ward', 'Phường', 'ward'],
  ['officer', 'Cán bộ kiểm tra'],
  ['inspectionType', 'Loại kiểm tra'],
  ['status', 'Trạng thái'],
  ['note', 'Ghi chú'],
];

export async function createScheduleSourceColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, ?, ?, '', 0, -1, 1)`,
      [randomUUID(), ...marker],
    );
    if (!inserted.affectedRows) return;

    for (const [position, [key, label, sourceKey]] of layout.entries()) {
      if (!sourceKey) {
        await manager.query(
          `INSERT IGNORE INTO table_column
             (id, table_name, builtin_key, label, required, position, hidden)
           VALUES (?, 'schedule', ?, ?, 0, ?, 0)`,
          [randomUUID(), key, label, position],
        );
        continue;
      }
      const converted = await manager.query<{ affectedRows: number }>(
        `UPDATE table_column
         SET builtin_key = NULL, source_key = ?, type = 'TEXT',
             hidden = IF(? = 'name', 0, hidden)
         WHERE table_name = 'schedule' AND builtin_key = ?`,
        [sourceKey, sourceKey, key],
      );
      if (converted.affectedRows) continue;
      await manager.query(
        `INSERT INTO table_column
           (id, table_name, source_key, label, type, required, position, hidden)
         SELECT ?, 'schedule', ?, ?, 'TEXT', 0, ?, 0 FROM DUAL
         WHERE NOT EXISTS (
           SELECT 1 FROM (
             SELECT id FROM table_column
             WHERE table_name = 'schedule' AND source_key = ?
           ) existing
         )`,
        [randomUUID(), sourceKey, label, position, sourceKey],
      );
    }
  });
}
