import {
  DailyWordError,
  dateFormats,
  numberFormats,
  sourceIds,
  type DailyWordConfig,
  type Filter,
  type PlaceholderSource,
  type TableCell,
  type TableSource,
  type TemplateSettings,
} from '../domain/daily-word';
import { isSafeFileName, makeReportId } from '../domain/report-file-name';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(
  value: unknown,
  choices: readonly T[],
): value is T {
  return (
    typeof value === 'string' && choices.some((choice) => choice === value)
  );
}

function stringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === 'string')
  );
}

function filter(value: unknown): value is Filter {
  if (!record(value) || typeof value.fieldId !== 'string') return false;
  if (value.op === 'includes') return stringList(value.optionIds);
  if (value.op === 'contains') return typeof value.text === 'string';
  return oneOf(value.op, ['isTrue', 'isFalse', 'nonEmpty']);
}

function filters(value: unknown): value is Filter[] {
  return Array.isArray(value) && value.every(filter);
}

function placeholder(value: unknown): value is PlaceholderSource {
  if (!record(value)) return false;
  if (value.kind === 'date') return oneOf(value.format, dateFormats);
  if (value.kind === 'text') return typeof value.text === 'string';
  if (!oneOf(value.source, sourceIds) || !filters(value.filters)) return false;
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
      (record(fallback) &&
        typeof fallback.whenZero === 'string' &&
        typeof fallback.item === 'string'))
  );
}

function cell(value: unknown): value is TableCell {
  if (!record(value)) return false;
  if (value.kind === 'template') return typeof value.text === 'string';
  return (
    value.kind === 'mark' &&
    typeof value.mark === 'string' &&
    filters(value.filters)
  );
}

function table(value: unknown): value is TableSource {
  return (
    record(value) &&
    oneOf(value.source, sourceIds) &&
    filters(value.filters) &&
    stringList(value.sortBy) &&
    Array.isArray(value.cells) &&
    value.cells.every(cell) &&
    oneOf(value.whenEmpty, ['remove', 'keep'])
  );
}

function entries<T>(
  values: Record<string, unknown>,
  validate: (value: unknown) => value is T,
) {
  const checked: [string, T][] = [];
  for (const [key, value] of Object.entries(values)) {
    if (!key.trim() || key.length > 255 || !validate(value)) {
      throw new DailyWordError(`Cấu hình khóa “${key}” không hợp lệ.`);
    }
    checked.push([key, value]);
  }
  return Object.fromEntries(checked);
}

function config(value: unknown): DailyWordConfig {
  if (!record(value) || !record(value.placeholders) || !record(value.tables)) {
    throw new DailyWordError('Cấu hình mẫu báo cáo Word không hợp lệ.');
  }
  return {
    placeholders: entries(value.placeholders, placeholder),
    tables: entries(value.tables, table),
  };
}

export function templateSettings(value: unknown): TemplateSettings {
  if (!record(value))
    throw new DailyWordError('Thiết lập mẫu báo cáo Word không hợp lệ.');
  const { autoTime, red, dropZeroLines, outputName } = value;
  if (
    autoTime !== null &&
    (typeof autoTime !== 'string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(autoTime))
  ) {
    throw new DailyWordError('Giờ tự tạo báo cáo phải có định dạng HH:mm.');
  }
  if (typeof red !== 'boolean' || typeof dropZeroLines !== 'boolean') {
    throw new DailyWordError(
      'Thiết lập tô đỏ hoặc bỏ dòng có tổng bằng 0 không hợp lệ.',
    );
  }
  if (typeof outputName !== 'string' || !isSafeFileName(outputName)) {
    throw new DailyWordError('Tên tệp báo cáo không hợp lệ.');
  }
  makeReportId(outputName, '2026-12-31');
  return {
    config: config(value.config),
    autoTime: typeof autoTime === 'string' ? autoTime : null,
    red,
    dropZeroLines,
    outputName,
  };
}
