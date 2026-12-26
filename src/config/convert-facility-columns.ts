import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

const previousBuiltins = [
  ['name', 'Tên cơ sở'],
  ['facilityRecordStatus', 'Trạng thái hồ sơ'],
  ['facilityStatus', 'Trạng thái cơ sở'],
  ['facilityCodes', 'Mã PC07 / Mã Trung tâm chỉ huy'],
  ['address', 'Địa chỉ'],
  ['establishedYear', 'Năm thành lập'],
  ['fireSafetyApprovalStatus', 'Tình trạng PCCC'],
  ['facilityAppendixList', 'Phân loại cơ sở'],
  ['numberOfFloors', 'Số tầng'],
  ['totalArea', 'Tổng diện tích (m²)'],
  ['volume', 'Thể tích (m³)'],
  ['industry', 'Ngành nghề'],
  ['commandCenterStatus', 'Đã khai báo CSDL trung tâm chỉ huy?'],
  ['managementOfficer', 'Cán bộ quản lý'],
];

const convertedColumns = [
  {
    key: 'establishedYear',
    type: 'INTEGER',
    source: 'f.established_year',
    rules: { min: 1900 },
  },
  {
    key: 'numberOfFloors',
    type: 'INTEGER',
    source: 's.number_of_floors',
    rules: { min: 0 },
  },
  {
    key: 'totalArea',
    type: 'NUMBER',
    source: 's.total_area',
    rules: { min: 0.01 },
  },
  {
    key: 'volume',
    type: 'NUMBER',
    source: 's.volume',
    rules: { min: 0.01 },
  },
  { key: 'commandCenterStatus', type: 'BOOLEAN', source: 'c.is_db_declared' },
  {
    key: 'transmissionCommitment',
    label: 'Đã cam kết truyền tin?',
    type: 'BOOLEAN',
    source: 'c.is_transmission_commitment',
  },
  {
    key: 'installedTransmission',
    label: 'Đã lắp đặt thiết bị truyền tin?',
    type: 'BOOLEAN',
    source: 'c.has_installed_transmission',
  },
];

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  position: number;
  hidden: number | boolean;
};

const joinedFacilities = `facility f
  LEFT JOIN facility_scale s ON s.id = f.facility_scale_id
  LEFT JOIN command_center c ON c.id = f.command_center_id`;

export async function convertFacilityColumns(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'facility-columns', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!inserted.affectedRows) return;

    const rows = await manager.query<ColumnRow[]>(
      `SELECT id, builtin_key, label, position, hidden FROM table_column
       WHERE table_name = 'facility' AND (builtin_key IS NULL OR builtin_key <> '__lock__')`,
    );
    const overrides = new Map(rows.map((row) => [row.builtin_key, row]));
    const ordered = [
      ...previousBuiltins.map(([key, label], position) => ({
        id: randomUUID(),
        builtin_key: key,
        label,
        position,
        hidden: false,
        ...overrides.get(key),
      })),
      ...rows.filter((row) => row.builtin_key === null),
    ].sort((a, b) => a.position - b.position);
    const expanded = ordered.flatMap((row) =>
      row.builtin_key === 'commandCenterStatus'
        ? [
            row,
            ...convertedColumns.slice(5).map((column) => ({
              ...row,
              id: randomUUID(),
              builtin_key: column.key,
              label: column.label,
            })),
          ]
        : [row],
    );
    const moved: { id: string; source: string; type: string }[] = [];
    let previousPosition = -Infinity;
    for (const row of expanded) {
      const position = Math.max(row.position, previousPosition + 1);
      previousPosition = position;
      const column = convertedColumns.find(
        ({ key }) => key === row.builtin_key,
      );
      if (column) {
        await manager.query(
          `INSERT INTO table_column
             (id, table_name, builtin_key, label, type, required, position, hidden, rules)
           VALUES (?, 'facility', NULL, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE builtin_key = NULL, type = VALUES(type),
             required = VALUES(required), rules = VALUES(rules), options = NULL, position = VALUES(position)`,
          [
            row.id,
            row.label,
            column.type,
            column.type !== 'BOOLEAN',
            position,
            row.hidden,
            column.rules ? JSON.stringify(column.rules) : null,
          ],
        );
        moved.push({ id: row.id, source: column.source, type: column.type });
      } else if (row.builtin_key !== null) {
        await manager.query(
          `INSERT INTO table_column
             (id, table_name, builtin_key, label, required, position, hidden)
           VALUES (?, 'facility', ?, ?, 0, ?, ?)
           ON DUPLICATE KEY UPDATE position = VALUES(position)`,
          [row.id, row.builtin_key, row.label, position, row.hidden],
        );
      } else if (position !== row.position) {
        await manager.query(
          'UPDATE table_column SET position = ? WHERE id = ?',
          [position, row.id],
        );
      }
    }

    for (const column of moved) {
      const when =
        column.type === 'BOOLEAN'
          ? `${column.source} = 1`
          : `${column.source} IS NOT NULL`;
      const value =
        column.type === 'BOOLEAN'
          ? "JSON_EXTRACT('true', '$')"
          : `CAST(${column.source} AS JSON)`;
      await manager.query(
        `UPDATE ${joinedFacilities}
         SET f.custom_values = JSON_MERGE_PATCH(
           COALESCE(f.custom_values, JSON_OBJECT()), JSON_OBJECT(?, ${value})
         ), f.updated_at = f.updated_at WHERE ${when}`,
        [column.id],
      );
      const stored = 'JSON_EXTRACT(f.custom_values, ?)';
      const comparison =
        column.type === 'NUMBER'
          ? `JSON_TYPE(${stored}) IN ('INTEGER', 'DOUBLE', 'DECIMAL')
           AND CAST(JSON_UNQUOTE(${stored}) AS DECIMAL(65, 30)) = CAST(${column.source} AS DECIMAL(65, 30))`
          : `JSON_CONTAINS(${stored}, ${value}) = 1
           AND JSON_CONTAINS(${value}, ${stored}) = 1
           AND JSON_LENGTH(${stored}) = JSON_LENGTH(${value})`;
      const [{ mismatched }] = await manager.query<
        { mismatched: string | number }[]
      >(
        `SELECT COUNT(*) AS mismatched FROM ${joinedFacilities}
         WHERE NOT (CASE WHEN ${when} THEN ${comparison}
           ELSE ${stored} IS NULL END <=> 1)`,
        Array<string>(column.type === 'NUMBER' ? 3 : 4).fill(
          `$.${JSON.stringify(column.id)}`,
        ),
      );
      if (Number(mismatched)) {
        throw new Error(
          `Facility column ${column.id} did not convert exactly in ${mismatched} rows.`,
        );
      }
    }
  });
}
