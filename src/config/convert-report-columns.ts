import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

export async function convertReportColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'report-columns', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!inserted.affectedRows) return;

    const agencies = await manager.query<
      { id: string; name: string; is_active: number | boolean }[]
    >('SELECT id, name, is_active FROM coordinating_agency ORDER BY name');
    const columns = [
      {
        key: 'insurance',
        label: 'Đã mua bảo hiểm',
        type: 'BOOLEAN',
        rules: null,
        options: null,
        position: 7,
        role: 'insurance',
      },
      {
        key: 'agency',
        label: 'Cơ quan phối hợp',
        type: agencies.length ? 'MULTI_DROPLIST' : 'TEXT',
        rules: null,
        options: agencies.map(({ id, name, is_active }) => ({
          id,
          label: name,
          hidden: !is_active,
        })),
        position: 8,
        role: null,
      },
      {
        key: 'guidelines',
        label: 'Số hướng dẫn',
        type: 'INTEGER',
        rules: { min: 0, max: 1_000_000 },
        options: null,
        position: 9,
        role: null,
      },
    ];
    const ids: string[] = [];
    for (const column of columns) {
      await manager.query(
        `INSERT IGNORE INTO table_column
           (id, table_name, builtin_key, label, required, position, hidden)
         VALUES (?, 'report', ?, ?, 0, ?, 0)`,
        [randomUUID(), column.key, column.label, column.position],
      );
      const [{ id }] = await manager.query<{ id: string }[]>(
        `SELECT id FROM table_column
         WHERE table_name = 'report' AND builtin_key = ?`,
        [column.key],
      );
      await manager.query(
        `UPDATE table_column
         SET builtin_key = NULL, type = ?, required = 0, rules = ?, options = ?, role = ?
         WHERE id = ?`,
        [
          column.type,
          column.rules && JSON.stringify(column.rules),
          column.options && JSON.stringify(column.options),
          column.role,
          id,
        ],
      );
      ids.push(id);
    }
    const [insuranceId, agencyId, guidelinesId] = ids;
    const agencyValues = `(SELECT JSON_ARRAYAGG(link.agency_id)
      FROM inspection_coordinating_agency link WHERE link.inspection_id = i.id)`;
    const moved = [
      {
        id: insuranceId,
        value: "JSON_EXTRACT('true', '$')",
        when: 'i.has_insurance = 1',
      },
      {
        id: agencyId,
        value: agencyValues,
        when: `EXISTS (SELECT 1 FROM inspection_coordinating_agency link WHERE link.inspection_id = i.id)`,
      },
      {
        id: guidelinesId,
        value: 'CAST(i.guideline_count AS JSON)',
        when: 'i.guideline_count IS NOT NULL',
      },
    ];
    for (const column of moved) {
      await manager.query(
        `UPDATE inspection i SET custom_values = JSON_MERGE_PATCH(
           COALESCE(custom_values, JSON_OBJECT()), JSON_OBJECT(?, ${column.value})
         ), updated_at = updated_at WHERE ${column.when}`,
        [column.id],
      );
      const stored = 'JSON_EXTRACT(i.custom_values, ?)';
      const [{ mismatched }] = await manager.query<
        { mismatched: string | number }[]
      >(
        `SELECT COUNT(*) AS mismatched FROM inspection i
         WHERE NOT (CASE WHEN ${column.when} THEN
           JSON_CONTAINS(${stored}, ${column.value}) = 1
           AND JSON_CONTAINS(${column.value}, ${stored}) = 1
           AND JSON_LENGTH(${stored}) = JSON_LENGTH(${column.value})
           ELSE ${stored} IS NULL END <=> 1)`,
        Array<string>(4).fill(`$.${JSON.stringify(column.id)}`),
      );
      if (Number(mismatched)) {
        throw new Error(
          `Report column ${column.id} did not convert exactly in ${mismatched} rows.`,
        );
      }
    }
  });
}
