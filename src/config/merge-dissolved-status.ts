import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

type Option = { id: string; label: string; hidden?: boolean };

const dissolved = 'DISSOLVED';
const inactive = 'INACTIVE';

export async function mergeDissolvedStatus(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const marker = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'merge-dissolved-status', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!marker.affectedRows) return;
    const columns = await manager.query<
      { id: string; options: Option[] | string | null }[]
    >(
      `SELECT id, options FROM table_column
       WHERE table_name = 'facility' AND role = 'facilityStatus'`,
    );
    for (const column of columns) {
      const options: Option[] =
        typeof column.options === 'string'
          ? (JSON.parse(column.options) as Option[])
          : (column.options ?? []);
      await manager.query('UPDATE table_column SET options = ? WHERE id = ?', [
        JSON.stringify(options.filter(({ id }) => id !== dissolved)),
        column.id,
      ]);
      const path = `$.${JSON.stringify(column.id)}`;
      await manager.query(
        `UPDATE facility SET custom_values = JSON_SET(custom_values, ?, ?),
           updated_at = updated_at
         WHERE JSON_UNQUOTE(JSON_EXTRACT(custom_values, ?)) = ?`,
        [path, inactive, path, dissolved],
      );
    }
    await manager.query(
      `UPDATE facility SET facility_status = ?, updated_at = updated_at
       WHERE facility_status = ?`,
      [inactive, dissolved],
    );
    await manager.query(
      `UPDATE inspection SET facility_status = ?, updated_at = updated_at
       WHERE facility_status = ?`,
      [inactive, dissolved],
    );
  });
}
