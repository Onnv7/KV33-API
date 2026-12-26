import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

const definitions = [
  {
    key: 'ownerType',
    label: 'Tổ chức/Cá nhân',
    role: 'ownerType',
    type: 'SELECT',
    required: true,
    options: [
      ['ORGANIZATION', 'Tổ chức'],
      ['INDIVIDUAL', 'Cá nhân'],
    ],
    source: "JSON_EXTRACT(JSON_QUOTE(f.owner_type), '$')",
    when: 'f.owner_type IS NOT NULL',
  },
  {
    key: 'facilityAppendixList',
    label: 'Phân loại cơ sở',
    role: 'appendix',
    type: 'MULTI_DROPLIST',
    required: true,
    options: [
      ['APPENDIX_2_GROUP_1', 'Phụ lục II - Nhóm 1'],
      ['APPENDIX_2_GROUP_2', 'Phụ lục II - Nhóm 2'],
      ['APPENDIX_3', 'Phụ lục III'],
      ['APPENDIX_7', 'Phụ lục VII'],
    ],
    source: `(SELECT JSON_ARRAYAGG(a.name) FROM facility_appendix fa
      INNER JOIN appendix a ON a.id = fa.appendix_id WHERE fa.facility_id = f.id)`,
    when: 'EXISTS (SELECT 1 FROM facility_appendix fa WHERE fa.facility_id = f.id)',
  },
  {
    key: 'fireSafetyApprovalStatus',
    label: 'Tình trạng PCCC',
    role: 'approval',
    type: 'SELECT',
    required: false,
    options: [
      ['NOT_APPROVED_NOT_ACCEPTED', 'Chưa thẩm duyệt, chưa nghiệm thu'],
      ['APPROVED_NOT_ACCEPTED', 'Đã thẩm duyệt, chưa nghiệm thu'],
      ['APPROVED_AND_ACCEPTED', 'Đã thẩm duyệt, đã nghiệm thu'],
    ],
    source: "JSON_EXTRACT(JSON_QUOTE(f.fire_safety_approval_status), '$')",
    when: 'f.fire_safety_approval_status IS NOT NULL',
  },
];

type ColumnRow = {
  id: string;
  builtin_key: string | null;
  label: string;
  position: number;
  hidden: number | boolean;
};

export async function convertFacilityClassification(dataSource: DataSource) {
  await dataSource.transaction(async (manager) => {
    const inserted = await manager.query<{ affectedRows: number }>(
      `INSERT IGNORE INTO table_column
         (id, table_name, builtin_key, label, required, position, hidden)
       VALUES (?, 'migration', 'facility-classification', '', 0, -1, 1)`,
      [randomUUID()],
    );
    if (!inserted.affectedRows) return;

    const rows = await manager.query<ColumnRow[]>(
      `SELECT id, builtin_key, label, position, hidden FROM table_column
       WHERE table_name = 'facility' AND (builtin_key IS NULL OR builtin_key <> '__lock__')
       ORDER BY position, id`,
    );
    for (const [key, label, position] of [
      ['name', 'Tên cơ sở', 0],
      ['fireSafetyApprovalStatus', 'Tình trạng PCCC', 6],
      ['facilityAppendixList', 'Phân loại cơ sở', 7],
    ] as const) {
      if (!rows.some((row) => row.builtin_key === key)) {
        rows.push({
          id: randomUUID(),
          builtin_key: key,
          label,
          position,
          hidden: false,
        });
      }
    }
    rows.sort((a, b) => a.position - b.position);
    const ordered = rows.flatMap((row) =>
      row.builtin_key === 'name'
        ? [
            row,
            {
              id: randomUUID(),
              builtin_key: 'ownerType',
              label: definitions[0].label,
              position: row.position + 1,
              hidden: false,
            },
          ]
        : [row],
    );
    let previousPosition = -Infinity;
    for (const row of ordered) {
      const position = Math.max(row.position, previousPosition + 1);
      previousPosition = position;
      const definition = definitions.find(({ key }) => key === row.builtin_key);
      if (!definition) {
        if (row.builtin_key === 'name') {
          await manager.query(
            `INSERT IGNORE INTO table_column
               (id, table_name, builtin_key, label, required, position, hidden)
             VALUES (?, 'facility', 'name', ?, 0, ?, ?)`,
            [row.id, row.label, position, row.hidden],
          );
        }
        if (position !== row.position) {
          await manager.query(
            'UPDATE table_column SET position = ? WHERE id = ?',
            [position, row.id],
          );
        }
        continue;
      }
      await manager.query(
        `INSERT INTO table_column
           (id, table_name, builtin_key, label, type, required, position, hidden, role, options)
         VALUES (?, 'facility', NULL, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE builtin_key = NULL, type = VALUES(type),
           required = VALUES(required), role = VALUES(role), options = VALUES(options),
           rules = NULL, position = VALUES(position)`,
        [
          row.id,
          row.label,
          definition.type,
          definition.required,
          position,
          row.hidden,
          definition.role,
          JSON.stringify(
            definition.options.map(([id, label]) => ({
              id,
              label,
              hidden: false,
            })),
          ),
        ],
      );
      const value =
        definition.role === 'appendix'
          ? `JSON_MERGE_PRESERVE(${definition.options
              .map(
                ([id]) => `IF(EXISTS (
            SELECT 1 FROM facility_appendix fa INNER JOIN appendix a ON a.id = fa.appendix_id
            WHERE fa.facility_id = f.id AND a.name = '${id}'
          ), JSON_ARRAY('${id}'), JSON_ARRAY())`,
              )
              .join(', ')})`
          : definition.source;
      await manager.query(
        `UPDATE facility f SET f.custom_values = JSON_MERGE_PATCH(
           COALESCE(f.custom_values, JSON_OBJECT()), JSON_OBJECT(?, ${value})
         ), f.updated_at = f.updated_at WHERE ${definition.when}`,
        [row.id],
      );
      const stored = 'JSON_EXTRACT(f.custom_values, ?)';
      const [{ mismatched }] = await manager.query<
        { mismatched: string | number }[]
      >(
        `SELECT COUNT(*) AS mismatched FROM facility f
         WHERE NOT (CASE WHEN ${definition.when} THEN
           JSON_CONTAINS(${stored}, ${definition.source}) = 1
           AND JSON_CONTAINS(${definition.source}, ${stored}) = 1
           AND JSON_LENGTH(${stored}) = JSON_LENGTH(${definition.source})
           ELSE ${stored} IS NULL END <=> 1)`,
        Array<string>(4).fill(`$.${JSON.stringify(row.id)}`),
      );
      if (Number(mismatched)) {
        throw new Error(
          `Facility classification column ${row.id} did not convert exactly in ${mismatched} rows.`,
        );
      }
    }
  });
}
