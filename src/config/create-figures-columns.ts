import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { builtinColumns } from '../modules/table-column/domain/builtin-columns';

const marker = ['migration', 'figures-columns'];

const customLabels = [
  'Tuyên truyền, cam kết lắp đặt truyền tin báo cháy',
  'Số lượt khai báo cơ sở dữ liệu',
  'Gọi điện thoại nhắc nhở cơ sở',
  'Số cơ sở tuyên truyền qua Gmail',
  'Số cơ sở ngưng hoạt động',
  'Số cơ sở mới',
];

export async function createFiguresColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, ?, ?, '', 0, -1, 1)`,
      [randomUUID(), ...marker],
    );
    if (!inserted.affectedRows) return;

    for (const [position, { key, label }] of builtinColumns.figures.entries()) {
      await manager.query(
        `INSERT IGNORE INTO table_column
           (id, table_name, builtin_key, label, required, position, hidden)
         VALUES (?, 'figures', ?, ?, 0, ?, 0)`,
        [randomUUID(), key, label, position],
      );
    }

    const ids = customLabels.map(() => randomUUID());
    for (const [index, label] of customLabels.entries()) {
      await manager.query(
        `INSERT INTO table_column
           (id, table_name, builtin_key, label, type, required, rules, position, hidden)
         VALUES (?, 'figures', NULL, ?, 'INTEGER', 0, ?, ?, 0)`,
        [
          ids[index],
          label,
          JSON.stringify({ min: 0 }),
          builtinColumns.figures.length + index,
        ],
      );
    }

    const groupId = randomUUID();
    await manager.query(
      `INSERT INTO column_group (id, table_name, name, position) VALUES (?, 'figures', ?, ?)`,
      [groupId, 'Điều tra cơ bản', 0],
    );
    await manager.query(
      `UPDATE table_column SET group_id = ? WHERE id IN (?, ?)`,
      [groupId, ...ids.slice(-2)],
    );
  });
}
