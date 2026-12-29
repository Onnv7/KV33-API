import { withinLimits } from './column-rules';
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

const phonePattern = /^\+?\d(?:[ .-]?\d){7,14}$/;
const emailPattern = /^[^\s@]{1,64}@[^\s@.]+(?:\.[^\s@.]+)+$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function matches(value: unknown, pattern: RegExp) {
  return (
    typeof value === 'string' && value.length <= 255 && pattern.test(value)
  );
}

function inNumberRange(value: unknown, min: number, max: number) {
  return typeof value === 'number' && value >= min && value <= max;
}

function isWebLink(value: unknown) {
  return (
    typeof value === 'string' &&
    value.length <= 2000 &&
    /^https?:\/\/\S+$/i.test(value) &&
    URL.canParse(value)
  );
}

function isLocation(value: unknown): boolean {
  if (
    typeof value !== 'string' ||
    !/^-?\d{1,2}(?:\.\d{1,6})?,-?\d{1,3}(?:\.\d{1,6})?$/.test(value)
  ) {
    return false;
  }
  const [latitude, longitude] = value.split(',').map(Number);
  return (
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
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
    case 'PHONE':
      return matches(value, phonePattern);
    case 'EMAIL':
      return matches(value, emailPattern);
    case 'URL':
      return isWebLink(value);
    case 'LOCATION':
      return isLocation(value);
    case 'NUMBER':
      return inNumberRange(value, -1e15, 1e15);
    case 'INTEGER':
      return Number.isInteger(value) && inNumberRange(value, -1e15, 1e15);
    case 'MONEY':
      return Number.isInteger(value) && inNumberRange(value, 0, 1e15);
    case 'PERCENT':
      return inNumberRange(value, 0, 100);
    case 'DATE':
      return isCalendarDay(value);
    case 'TIME':
      return matches(value, timePattern);
    case 'DATETIME':
      return (
        typeof value === 'string' &&
        value[10] === 'T' &&
        isCalendarDay(value.slice(0, 10)) &&
        timePattern.test(value.slice(11))
      );
    case 'BOOLEAN':
      return typeof value === 'boolean';
    case 'ENUM':
    case 'SELECT':
      return typeof value === 'string' && allowedOption(value);
    case 'MULTI_DROPLIST':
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
  isOptional: (column: TableColumn, values: CustomValues) => boolean = () =>
    false,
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
    if (column.hidden || column.sourceKey != null) continue;
    if (value !== undefined && isEmpty(value)) {
      delete values[id];
      continue;
    }
    const normalized =
      typeof value === 'string' && column.type === 'TEXT'
        ? value.trim()
        : value;
    const previous = Object.hasOwn(values, id) ? values[id] : undefined;
    if (
      !validValue(column, normalized, previous) ||
      !withinLimits(column.rules, normalized)
    ) {
      throw new TableColumnError('invalid-value', column.label);
    }
    values[id] = Array.isArray(normalized) ? [...normalized] : normalized;
  }

  for (const column of custom.values()) {
    if (
      !column.hidden &&
      column.sourceKey == null &&
      column.required &&
      !isOptional(column, values) &&
      (!Object.hasOwn(values, column.id) || isEmpty(values[column.id]))
    ) {
      throw new TableColumnError('required-value', column.label);
    }
  }

  return Object.keys(values).length ? values : null;
}
