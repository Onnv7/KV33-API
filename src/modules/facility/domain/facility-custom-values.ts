import type {
  CustomValueChanges,
  TableColumn,
} from '../../table-column/domain/table-column';

export function facilityCustomValues(
  columns: TableColumn[],
  changes: CustomValueChanges,
): CustomValueChanges {
  if (
    !changes ||
    typeof changes !== 'object' ||
    (Object.getPrototypeOf(changes) !== Object.prototype &&
      Object.getPrototypeOf(changes) !== null)
  ) {
    return changes;
  }
  const booleans = new Set(
    columns.filter(({ type }) => type === 'BOOLEAN').map(({ id }) => id),
  );
  return Object.fromEntries(
    Object.entries(changes).map(([id, value]) => [
      id,
      booleans.has(id) && value === false ? null : value,
    ]),
  );
}
