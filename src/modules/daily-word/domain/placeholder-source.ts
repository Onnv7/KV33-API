import {
  dateFormats,
  numberFormats,
  sourceIds,
  type Filter,
  type PlaceholderSource,
} from './daily-word';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function oneOf<T extends string>(
  value: unknown,
  choices: readonly T[],
): value is T {
  return (
    typeof value === 'string' && choices.some((choice) => choice === value)
  );
}

export function stringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === 'string')
  );
}

function filter(value: unknown): value is Filter {
  if (!isRecord(value) || typeof value.fieldId !== 'string') return false;
  if (value.op === 'includes') return stringList(value.optionIds);
  if (value.op === 'contains') return typeof value.text === 'string';
  return oneOf(value.op, ['isTrue', 'isFalse', 'nonEmpty']);
}

export function isFilterList(value: unknown): value is Filter[] {
  return Array.isArray(value) && value.every(filter);
}

export function isPlaceholderSource(
  value: unknown,
): value is PlaceholderSource {
  if (!isRecord(value)) return false;
  if (value.kind === 'date') return oneOf(value.format, dateFormats);
  if (value.kind === 'text') return typeof value.text === 'string';
  if (!oneOf(value.source, sourceIds) || !isFilterList(value.filters))
    return false;
  if (value.kind === 'count') return oneOf(value.format, numberFormats);
  if (value.kind === 'sum')
    return (
      typeof value.fieldId === 'string' && oneOf(value.format, numberFormats)
    );
  if (value.kind !== 'list') return false;
  const fallback = value.fallbackItem;
  return (
    typeof value.item === 'string' &&
    typeof value.separator === 'string' &&
    typeof value.lastSeparator === 'string' &&
    typeof value.empty === 'string' &&
    (fallback === null ||
      (isRecord(fallback) &&
        typeof fallback.whenZero === 'string' &&
        typeof fallback.item === 'string'))
  );
}
