import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { builtinColumns } from '../modules/table-column/domain/builtin-columns';
import type {
  ColumnRules,
  ColumnType,
  TableColumn,
} from '../modules/table-column/domain/table-column';

const marker = ['migration', 'outreach-columns'];

const forms = [
  'Trực tiếp',
  'Gmail',
  'Mạng xã hội',
  'Tài liệu/tờ rơi',
  'Hướng dẫn 114',
  'An toàn điện',
  'Trang thiết bị PCCC',
];

const customColumns: {
  label: string;
  type: ColumnType;
  required: boolean;
  rules?: ColumnRules;
  options?: string[];
  role?: TableColumn['role'];
}[] = [
  {
    label: 'Địa chỉ',
    type: 'TEXT',
    required: false,
    rules: { maxLength: 255 },
    role: 'outreachAddress',
  },
  { label: 'Hình thức', type: 'MULTI_SELECT', required: false, options: forms },
  {
    label: 'Số buổi',
    type: 'INTEGER',
    required: true,
    rules: { min: 0, max: 1_000_000 },
  },
  {
    label: 'Số người tham dự',
    type: 'INTEGER',
    required: true,
    rules: { min: 0, max: 1_000_000 },
  },
  { label: 'Thành phần', type: 'TEXT', required: false },
  { label: 'Ghi chú', type: 'LONG_TEXT', required: false },
];

export async function createOutreachColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, ?, ?, '', 0, -1, 1)`,
      [randomUUID(), ...marker],
    );
    if (!inserted.affectedRows) return;

    for (const [
      position,
      { key, label },
    ] of builtinColumns.outreach.entries()) {
      await manager.query(
        `INSERT IGNORE INTO table_column
           (id, table_name, builtin_key, label, required, position, hidden)
         VALUES (?, 'outreach', ?, ?, 0, ?, 0)`,
        [randomUUID(), key, label, position],
      );
    }
    for (const [index, column] of customColumns.entries()) {
      const options = column.options?.map((label) => ({
        id: randomUUID(),
        label,
        hidden: false,
      }));
      await manager.query(
        `INSERT INTO table_column
           (id, table_name, builtin_key, label, type, required, rules, options, \`role\`, position, hidden)
         VALUES (?, 'outreach', NULL, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          randomUUID(),
          column.label,
          column.type,
          column.required,
          column.rules ? JSON.stringify(column.rules) : null,
          options ? JSON.stringify(options) : null,
          column.role ?? null,
          builtinColumns.outreach.length + index,
        ],
      );
    }
  });
}
