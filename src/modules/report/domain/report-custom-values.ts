import type {
  CustomValueChanges,
  TableColumn,
} from '../../table-column/domain/table-column';

export function reportCustomChanges(
  columns: TableColumn[],
  insuranceRequired: boolean,
  changes: CustomValueChanges,
): CustomValueChanges {
  if (
    insuranceRequired ||
    !changes ||
    typeof changes !== 'object' ||
    (Object.getPrototypeOf(changes) !== Object.prototype &&
      Object.getPrototypeOf(changes) !== null)
  )
    return changes;
  const insurance = columns.find(
    (column) =>
      !column.hidden &&
      column.role === 'insurance' &&
      column.type === 'BOOLEAN',
  );
  return insurance ? { ...changes, [insurance.id]: null } : changes;
}
