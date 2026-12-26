import {
  type ColumnRules,
  type ColumnType,
  TableColumnError,
} from './table-column';

const uniqueTypes: ColumnType[] = ['TEXT', 'PHONE', 'EMAIL', 'URL', 'INTEGER'];
const numericTypes: ColumnType[] = ['INTEGER', 'NUMBER', 'MONEY', 'PERCENT'];
const longestText: Partial<Record<ColumnType, number>> = {
  TEXT: 255,
  LONG_TEXT: 2000,
};

export function normalizeRules(
  type: ColumnType,
  { unique, min, max, maxLength }: ColumnRules,
): ColumnRules {
  const limit = longestText[type];
  const hasRange = min !== undefined || max !== undefined;
  if (
    (unique && !uniqueTypes.includes(type)) ||
    (hasRange && !numericTypes.includes(type)) ||
    [min, max].some(
      (bound) =>
        bound !== undefined &&
        (!Number.isFinite(bound) || Math.abs(bound) > 1e15),
    ) ||
    (min !== undefined && max !== undefined && min > max) ||
    (maxLength !== undefined &&
      (limit === undefined ||
        !Number.isInteger(maxLength) ||
        maxLength < 1 ||
        maxLength > limit))
  ) {
    throw new TableColumnError('invalid');
  }
  return {
    ...(unique && { unique }),
    ...(min !== undefined && { min }),
    ...(max !== undefined && { max }),
    ...(maxLength !== undefined && { maxLength }),
  };
}

export function withinLimits(
  { min, max, maxLength }: ColumnRules,
  value: unknown,
) {
  if (typeof value === 'number') {
    return (
      (min === undefined || value >= min) && (max === undefined || value <= max)
    );
  }
  if (typeof value === 'string' && maxLength !== undefined) {
    return Array.from(value).length <= maxLength;
  }
  return true;
}
