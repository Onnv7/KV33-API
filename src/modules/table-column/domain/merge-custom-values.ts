import {
  type CustomValues,
  type CustomValueChanges,
  type TableColumn,
  TableColumnError,
} from './table-column';

const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

function isEmpty(value: unknown) {
  return (
    value == null ||
    (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && value.length === 0)
  );
}

function isCalendarDay(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000')
  ) {
    return false;
  }
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function validValue(column: TableColumn, value: unknown, current: unknown) {
  function allowedOption(id: unknown) {
    const option = column.options.find((entry) => entry.id === id);
    return (
      option &&
      (!option.hidden ||
        current === id ||
        (Array.isArray(current) && current.includes(id)))
    );
  }

  switch (column.type) {
    case 'TEXT':
    case 'LONG_TEXT':
      return (
        typeof value === 'string' &&
        Array.from(value).length <= (column.type === 'TEXT' ? 255 : 2000)
      );
    case 'NUMBER':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        Math.abs(value) <= 1e15
      );
    case 'DATE':
      return isCalendarDay(value);
    case 'BOOLEAN':
      return typeof value === 'boolean';
    case 'SELECT':
      return typeof value === 'string' && allowedOption(value);
    case 'MULTI_SELECT':
      return (
        Array.isArray(value) &&
        new Set(value).size === value.length &&
        Array.from(value).every(allowedOption)
      );
    default:
      return false;
  }
}

export function mergeCustomValues(
  columns: readonly TableColumn[],
  current: CustomValues | null,
  changes: CustomValueChanges | undefined,
): CustomValues | null {
  if (changes === undefined) return current;
  if (
    !changes ||
    typeof changes !== 'object' ||
    (Object.getPrototypeOf(changes) !== Object.prototype &&
      Object.getPrototypeOf(changes) !== null)
  ) {
    throw new TableColumnError('invalid');
  }

  const custom = new Map(
    columns
      .filter((column) => !column.builtin)
      .map((column) => [column.id, column]),
  );
  const values = Object.fromEntries(
    Object.entries(current ?? {}).filter(([id]) => !unsafeKeys.has(id)),
  );

  for (const [id, value] of Object.entries(changes)) {
    const column = custom.get(id);
    if (!column || unsafeKeys.has(id)) throw new TableColumnError('invalid');
    if (column.hidden) continue;
    if (value !== undefined && isEmpty(value)) {
      delete values[id];
      continue;
    }
    const normalized =
      typeof value === 'string' && column.type === 'TEXT'
        ? value.trim()
        : value;
    const previous = Object.hasOwn(values, id) ? values[id] : undefined;
    if (!validValue(column, normalized, previous)) {
      throw new TableColumnError('invalid-value', column.label);
    }
    values[id] = Array.isArray(normalized) ? [...normalized] : normalized;
  }

  for (const column of custom.values()) {
    if (
      !column.hidden &&
      column.required &&
      (!Object.hasOwn(values, column.id) || isEmpty(values[column.id]))
    ) {
      throw new TableColumnError('required-value', column.label);
    }
  }

  return Object.keys(values).length ? values : null;
}
