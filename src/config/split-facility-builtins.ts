import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

type Row = {
  id: string;
  builtin_key: string | null;
  position: number;
  hidden: boolean | number;
  rules: { fields?: Record<string, unknown> } | string | null;
};

const splits = {
  facilityCodes: [
    ['pc07Code', 'Mã PC07', 'pc07RecordCode'],
    ['commandCenterCode', 'Mã Trung tâm chỉ huy', 'commandCenterCode'],
  ],
  address: [
    ['streetName', 'Số nhà, đường', 'streetName'],
    ['neighborhood', 'Khu phố', 'neighborhood'],
    ['ward', 'Phường', 'ward'],
  ],
} as const;

export async function splitFacilityBuiltins(
  dataSource: DataSource,
): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const marker = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'split-facility-builtins', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!marker.affectedRows) return;
    const rows = await manager.query<Row[]>(
      `SELECT id, builtin_key, position, hidden, rules FROM table_column
       WHERE table_name = 'facility' AND (builtin_key IS NULL OR builtin_key <> '__lock__')
       ORDER BY position, id`,
    );
    const groups = await manager.query<{ position: number }[]>(
      `SELECT position FROM column_group WHERE table_name = 'facility'`,
    );
    const groupId = randomUUID();
    await manager.query(
      `INSERT INTO column_group (id, table_name, name, position) VALUES (?, 'facility', ?, ?)`,
      [
        groupId,
        'Lĩnh vực / Ngành nghề',
        groups.length
          ? Math.max(...groups.map((group) => group.position)) + 1
          : 0,
      ],
    );
    let position = 0;
    for (const row of rows) {
      if (row.builtin_key === 'industry') {
        await manager.query(
          `INSERT INTO table_column (id, table_name, builtin_key, label, required, position, hidden, group_id)
           VALUES (?, 'facility', 'field', ?, 0, ?, 0, ?)`,
          [randomUUID(), 'Lĩnh vực', position++, groupId],
        );
      }
      const definitions = splits[row.builtin_key as keyof typeof splits];
      if (definitions) {
        const rules =
          typeof row.rules === 'string'
            ? (JSON.parse(row.rules) as Row['rules'])
            : row.rules;
        for (const [index, [key, label, field]] of definitions.entries()) {
          const fieldRules =
            rules && typeof rules !== 'string'
              ? rules.fields?.[field]
              : undefined;
          const value = fieldRules
            ? JSON.stringify({ fields: { [field]: fieldRules } })
            : null;
          if (index === 0) {
            await manager.query(
              `UPDATE table_column SET builtin_key = ?, label = ?, position = ?, rules = ? WHERE id = ?`,
              [key, label, position++, value, row.id],
            );
          } else {
            await manager.query(
              `INSERT INTO table_column (id, table_name, builtin_key, label, required, position, hidden, rules)
               VALUES (?, 'facility', ?, ?, 0, ?, ?, ?)`,
              [randomUUID(), key, label, position++, row.hidden, value],
            );
          }
        }
      } else {
        await manager.query(
          `UPDATE table_column SET position = ?, group_id = CASE WHEN builtin_key = 'industry' THEN ? ELSE group_id END WHERE id = ?`,
          [position++, groupId, row.id],
        );
      }
    }
  });
}
