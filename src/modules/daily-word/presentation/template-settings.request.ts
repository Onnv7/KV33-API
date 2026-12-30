import {
  DailyWordError,
  sourceIds,
  type DailyWordConfig,
  type TableCell,
  type TableSource,
  type TemplateSettings,
} from '../domain/daily-word';
import {
  isFilterList,
  isPlaceholderSource,
  isRecord,
  oneOf,
  stringList,
} from '../domain/placeholder-source';
import { isSafeFileName, makeReportId } from '../domain/report-file-name';

function cell(value: unknown): value is TableCell {
  if (!isRecord(value)) return false;
  if (value.kind === 'template') return typeof value.text === 'string';
  return (
    value.kind === 'mark' &&
    typeof value.mark === 'string' &&
    isFilterList(value.filters)
  );
}

function table(value: unknown): value is TableSource {
  return (
    isRecord(value) &&
    oneOf(value.source, sourceIds) &&
    isFilterList(value.filters) &&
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
  if (
    !isRecord(value) ||
    !isRecord(value.placeholders) ||
    !isRecord(value.tables)
  ) {
    throw new DailyWordError('Cấu hình mẫu báo cáo Word không hợp lệ.');
  }
  return {
    placeholders: entries(value.placeholders, isPlaceholderSource),
    tables: entries(value.tables, table),
  };
}

export function templateSettings(value: unknown): TemplateSettings {
  if (!isRecord(value))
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
