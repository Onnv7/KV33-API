import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { TableColumn } from '../domain/table-column';
import { columnPath } from './column-rows';
import { isMultiple } from './column-filters';

export async function countColumn<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
  column: TableColumn,
) {
  const options =
    column.type === 'BOOLEAN'
      ? [{ id: 'true', label: 'Có', hidden: false }]
      : column.options;
  const stored = `JSON_EXTRACT(facility.customValues, '${columnPath(column)}')`;
  const counts = query.clone().select([]);
  options.forEach(({ id }, index) => {
    const value =
      column.type === 'BOOLEAN'
        ? "JSON_EXTRACT('true', '$')"
        : `JSON_QUOTE(:choice${index})`;
    counts.addSelect(
      `COUNT(DISTINCT CASE WHEN JSON_CONTAINS(${stored}, ${value}) = 1 THEN facility.id END)`,
      `choice${index}`,
    );
    if (column.type !== 'BOOLEAN') counts.setParameter(`choice${index}`, id);
  });
  counts.addSelect(
    `COUNT(DISTINCT CASE WHEN ${stored} IS NULL OR JSON_TYPE(${stored}) = 'NULL' OR ${stored} = JSON_ARRAY() THEN facility.id END)`,
    'emptyCount',
  );
  const raw = await counts.getRawOne<Record<string, string | number>>();
  return {
    id: column.id,
    label: column.label,
    multiple: isMultiple(column),
    role: column.role,
    rows: [
      ...options.flatMap(({ id, label, hidden }, index) => {
        const count = Number(raw?.[`choice${index}`] ?? 0);
        return hidden && !count ? [] : [{ id, name: label, count }];
      }),
      { id: 'none', name: 'Chưa chọn', count: Number(raw?.emptyCount ?? 0) },
    ],
  };
}
