import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

const marker = ['migration', 'penalty-columns'];

const columns = [
  {
    key: 'shortcomings',
    label: 'Tồn tại thiếu sót',
    type: 'INTEGER',
    required: true,
    rules: { min: 1, max: 1_000_000 },
    position: 5,
    value: 'shortcoming_count',
  },
  {
    key: 'violations',
    label: 'Hành vi VPHC',
    type: 'INTEGER',
    required: true,
    rules: { min: 1, max: 1_000_000 },
    position: 6,
    value: 'violation_count',
  },
  {
    key: 'fine',
    label: 'Tiền phạt',
    type: 'MONEY',
    required: true,
    rules: { min: 1 },
    position: 7,
    value: 'CAST(fine_millions * 1000000 AS SIGNED)',
  },
  {
    key: 'description',
    label: 'Mô tả lỗi',
    type: 'LONG_TEXT',
    required: false,
    rules: null,
    position: 8,
    value: "NULLIF(TRIM(violation_description), '')",
  },
];

export async function convertPenaltyColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, ?, ?, '', 0, -1, 1)`,
      [randomUUID(), ...marker],
    );
    if (!inserted.affectedRows) return;

    await manager.query(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'penalty', 'updated', 'Cập nhật cuối', 0, 9, 0)`,
      [randomUUID()],
    );
    const moved: { id: string; value: string }[] = [];
    for (const column of columns) {
      await manager.query(
        `INSERT IGNORE INTO table_column
           (id, table_name, builtin_key, label, required, position, hidden)
         VALUES (?, 'penalty', ?, ?, 0, ?, 0)`,
        [randomUUID(), column.key, column.label, column.position],
      );
      const [{ id }] = await manager.query<{ id: string }[]>(
        `SELECT id FROM table_column
         WHERE table_name = 'penalty' AND builtin_key = ?`,
        [column.key],
      );
      await manager.query(
        `UPDATE table_column
         SET builtin_key = NULL, type = ?, required = ?, rules = ?
         WHERE id = ?`,
        [
          column.type,
          column.required,
          column.rules && JSON.stringify(column.rules),
          id,
        ],
      );
      moved.push({ id, value: column.value });
    }

    await manager.query(
      `UPDATE penalty SET custom_values = JSON_MERGE_PATCH(
         COALESCE(custom_values, JSON_OBJECT()),
         JSON_OBJECT(${moved.map(({ value }) => `?, ${value}`).join(', ')})
       )
       WHERE shortcoming_count IS NOT NULL`,
      moved.map(({ id }) => id),
    );
    const [{ mismatched }] = await manager.query<
      { mismatched: string | number }[]
    >(
      `SELECT COUNT(*) AS mismatched FROM penalty
       WHERE shortcoming_count IS NOT NULL AND NOT (${moved
         .map(
           ({ value }) =>
             `JSON_UNQUOTE(JSON_EXTRACT(custom_values, ?)) <=> CONVERT(${value} USING utf8mb4)`,
         )
         .join(' AND ')})`,
      moved.map(({ id }) => `$.${JSON.stringify(id)}`),
    );
    if (Number(mismatched)) {
      throw new Error(
        `Penalty values did not convert exactly in ${mismatched} rows.`,
      );
    }
  });
}
