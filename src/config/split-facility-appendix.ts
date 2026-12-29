import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

type Column = {
  id: string;
  role: string | null;
  position: number;
  group_id: string | null;
  options: { id: string; label: string; hidden?: boolean }[] | string | null;
};

const groupOptions = [
  { id: 'APPENDIX_2_GROUP_1', label: 'Nhóm 1', hidden: false },
  { id: 'APPENDIX_2_GROUP_2', label: 'Nhóm 2', hidden: false },
];

export async function splitFacilityAppendix(
  dataSource: DataSource,
): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const marker = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
        (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'split-facility-appendix', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!marker.affectedRows) return;
    const columns = await manager.query<Column[]>(
      `SELECT id, role, position, group_id, options FROM table_column
       WHERE table_name = 'facility' AND (builtin_key IS NULL OR builtin_key <> '__lock__')
       ORDER BY position, id`,
    );
    const appendix = columns.find((column) => column.role === 'appendix');
    if (!appendix) throw new Error('Facility appendix column is missing');
    const groups = await manager.query<{ id: string; position: number }[]>(
      `SELECT id, position FROM column_group WHERE table_name = 'facility' AND name = ?`,
      ['Phân loại PCCC'],
    );
    let groupId = groups[0]?.id;
    if (groupId) {
      await manager.query('UPDATE column_group SET name = ? WHERE id = ?', [
        'Phân loại cơ sở',
        groupId,
      ]);
    } else {
      groupId = randomUUID();
      await manager.query(
        `INSERT INTO column_group (id, table_name, name, position)
         SELECT ?, 'facility', ?, COALESCE(MAX(position), -1) + 1 FROM column_group WHERE table_name = 'facility'`,
        [groupId, 'Phân loại cơ sở'],
      );
    }
    const newId = randomUUID();
    const approval = columns.find((column) => column.role === 'approval');
    const ordered = columns.filter((column) => column.id !== approval?.id);
    const index = ordered.findIndex((column) => column.id === appendix.id);
    ordered.splice(index, 0, {
      id: newId,
      role: 'appendix2',
      position: appendix.position,
      group_id: groupId,
      options: groupOptions,
    });
    if (approval) ordered.splice(index + 2, 0, approval);
    await manager.query(
      `INSERT INTO table_column (id, table_name, builtin_key, label, type, required, position, hidden, role, options, group_id)
       VALUES (?, 'facility', NULL, ?, 'SELECT', 1, ?, 0, 'appendix2', ?, ?)`,
      [
        newId,
        'Phụ lục II',
        appendix.position,
        JSON.stringify(groupOptions),
        groupId,
      ],
    );
    const oldOptions =
      typeof appendix.options === 'string'
        ? (JSON.parse(appendix.options) as Column['options'])
        : appendix.options;
    const remaining = Array.isArray(oldOptions)
      ? oldOptions.filter(
          (option) => !groupOptions.some(({ id }) => id === option.id),
        )
      : [];
    await manager.query(
      'UPDATE table_column SET label = ?, required = 0, options = ?, group_id = ? WHERE id = ?',
      ['Phụ lục khác', JSON.stringify(remaining), groupId, appendix.id],
    );
    for (const [position, column] of ordered.entries()) {
      await manager.query(
        'UPDATE table_column SET position = ?, group_id = CASE WHEN id = ? THEN NULL ELSE group_id END WHERE id = ?',
        [position, approval?.id ?? '', column.id],
      );
    }
    const facilities = await manager.query<
      { id: string; custom_values: Record<string, unknown> | string | null }[]
    >('SELECT id, custom_values FROM facility WHERE custom_values IS NOT NULL');
    for (const facility of facilities) {
      const values =
        typeof facility.custom_values === 'string'
          ? (JSON.parse(facility.custom_values) as Record<string, unknown>)
          : facility.custom_values;
      const selected = values?.[appendix.id];
      if (!values || !Array.isArray(selected)) continue;
      const group = selected.filter((value: unknown) =>
        groupOptions.some(({ id }) => id === value),
      );
      if (group.length > 1)
        throw new Error(
          `Facility ${facility.id} has multiple appendix II groups`,
        );
      if (group.length) values[newId] = group[0];
      const rest = selected.filter(
        (value: unknown) => !groupOptions.some(({ id }) => id === value),
      );
      if (rest.length) values[appendix.id] = rest;
      else delete values[appendix.id];
      await manager.query(
        'UPDATE facility SET custom_values = ?, updated_at = updated_at WHERE id = ?',
        [JSON.stringify(values), facility.id],
      );
    }
  });
}
