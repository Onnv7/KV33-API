import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

const definitions = [
  {
    name: 'Quy mô',
    labels: [
      'Năm thành lập',
      'Số tầng',
      'Tổng diện tích (m²)',
      'Thể tích (m³)',
    ],
    roles: [],
  },
  {
    name: 'Trung tâm chỉ huy',
    labels: [
      'Đã khai báo CSDL trung tâm chỉ huy?',
      'Đã cam kết truyền tin?',
      'Đã lắp đặt thiết bị truyền tin?',
    ],
    roles: [],
  },
  { name: 'Phân loại PCCC', labels: [], roles: ['appendix', 'approval'] },
];

export async function createFacilityGroups(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'facility-groups', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!inserted.affectedRows) return;
    const columns = await manager.query<
      { id: string; label: string; role: string | null }[]
    >(
      `SELECT id, label, role FROM table_column WHERE table_name = 'facility' AND builtin_key IS NULL AND group_id IS NULL`,
    );
    const groups = await manager.query<
      { id: string; name: string; position: number }[]
    >(
      `SELECT id, name, position FROM column_group WHERE table_name = 'facility' ORDER BY position`,
    );
    let position = groups.length
      ? Math.max(...groups.map((group) => group.position)) + 1
      : 0;
    for (const definition of definitions) {
      const found = columns.filter(
        (column) =>
          definition.labels.includes(column.label) ||
          (column.role !== null && definition.roles.includes(column.role)),
      );
      if (!found.length) continue;
      let group = groups.find(
        (item) => item.name.toLowerCase() === definition.name.toLowerCase(),
      );
      if (!group) {
        group = {
          id: randomUUID(),
          name: definition.name,
          position: position++,
        };
        await manager.query(
          `INSERT INTO column_group (id, table_name, name, position) VALUES (?, 'facility', ?, ?)`,
          [group.id, group.name, group.position],
        );
        groups.push(group);
      }
      for (const column of found) {
        await manager.query(
          `UPDATE table_column SET group_id = ? WHERE id = ? AND group_id IS NULL`,
          [group.id, column.id],
        );
      }
    }
  });
}
