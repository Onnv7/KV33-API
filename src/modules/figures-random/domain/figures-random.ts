import { automaticReportDay } from '../../daily-word/domain/calendar';
import type { CustomValues } from '../../table-column/domain/table-column';

export type RandomColumnConfig = {
  columnId: string;
  enabled: boolean;
  min: number | null;
  max: number | null;
};
export type RandomColumn = RandomColumnConfig & {
  label: string;
  group: string | null;
  type: 'INTEGER' | 'NUMBER';
  ruleMin: number | null;
  ruleMax: number | null;
};
export type RandomRange = { columnId: string; min: number; max: number };
export type RandomSchedule = {
  autoTime: string | null;
  weekdays: number[];
  lastRun: string | null;
};
export type RandomSettingsInput = {
  autoTime: string | null;
  weekdays: number[];
  columns: RandomColumnConfig[];
};

export class FiguresRandomError extends Error {
  constructor(
    readonly reason: 'forbidden' | 'invalid',
    message: string,
  ) {
    super(message);
  }
}

export const allWeekdays = [0, 1, 2, 3, 4, 5, 6];

const invalidData = 'Dữ liệu cấu hình số ngẫu nhiên không hợp lệ.';
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const limit = 2_147_483_647;

function invalid(message: string): never {
  throw new FiguresRandomError('invalid', message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function bound(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    Math.abs(value) > limit
  ) {
    invalid(`Cột “${label}”: Min và Max phải là số nguyên.`);
  }
  return value;
}

function columnConfig(
  input: unknown,
  columns: Map<string, RandomColumn>,
): RandomColumnConfig {
  if (
    !isRecord(input) ||
    typeof input.columnId !== 'string' ||
    typeof input.enabled !== 'boolean'
  ) {
    invalid(invalidData);
  }
  const column = columns.get(input.columnId);
  if (!column) invalid('Cột không tồn tại hoặc không thể tạo số ngẫu nhiên.');
  const { label, ruleMin, ruleMax } = column;
  const min = bound(input.min, label);
  const max = bound(input.max, label);
  if (input.enabled && (min === null || max === null)) {
    invalid(`Cột “${label}”: vui lòng nhập Min và Max khi bật.`);
  }
  if (min !== null && max !== null && min > max) {
    invalid(`Cột “${label}”: Min không được lớn hơn Max.`);
  }
  for (const value of [min, max]) {
    if (value === null) continue;
    if (ruleMin !== null && value < ruleMin) {
      invalid(`Cột “${label}”: giá trị không được nhỏ hơn ${ruleMin}.`);
    }
    if (ruleMax !== null && value > ruleMax) {
      invalid(`Cột “${label}”: giá trị không được lớn hơn ${ruleMax}.`);
    }
  }
  return { columnId: column.columnId, enabled: input.enabled, min, max };
}

function timeOf(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !timePattern.test(value)) {
    invalid('Giờ chạy phải có dạng HH:mm.');
  }
  return value;
}

export function validateSettings(
  input: unknown,
  columns: RandomColumn[],
): RandomSettingsInput {
  if (
    !isRecord(input) ||
    !Array.isArray(input.weekdays) ||
    !Array.isArray(input.columns)
  ) {
    invalid(invalidData);
  }
  const autoTime = timeOf(input.autoTime);
  const weekdays: unknown[] = input.weekdays;
  if (!weekdays.every((day) => allWeekdays.includes(day as number))) {
    invalid('Thứ chạy không hợp lệ.');
  }
  const byId = new Map(columns.map((column) => [column.columnId, column]));
  const configs = (input.columns as unknown[]).map((item) =>
    columnConfig(item, byId),
  );
  if (new Set(configs.map(({ columnId }) => columnId)).size < configs.length) {
    invalid(invalidData);
  }
  return {
    autoTime,
    weekdays: [...new Set(weekdays as number[])].sort((a, b) => a - b),
    columns: configs,
  };
}

export function enabledRanges(columns: RandomColumn[]): RandomRange[] {
  return columns.flatMap(
    ({ columnId, enabled, min, max, ruleMin, ruleMax }) => {
      if (!enabled || min === null || max === null) return [];
      const low = Math.max(min, Math.ceil(ruleMin ?? min));
      const high = Math.min(max, Math.floor(ruleMax ?? max));
      return low <= high ? [{ columnId, min: low, max: high }] : [];
    },
  );
}

export function fillRow(
  values: CustomValues | null,
  ranges: RandomRange[],
  random: () => number,
) {
  const filled: CustomValues = { ...values };
  const generated: string[] = [];
  for (const { columnId, min, max } of ranges) {
    const current: unknown = filled[columnId];
    if (current !== undefined && current !== null && current !== '') continue;
    filled[columnId] = min + Math.floor(random() * (max - min + 1));
    generated.push(columnId);
  }
  return { values: filled, generated };
}

export function due(
  now: Date,
  { autoTime, weekdays, lastRun }: RandomSchedule,
) {
  const day = automaticReportDay(now, autoTime, lastRun);
  return day && weekdays.includes(new Date(day).getUTCDay()) ? day : null;
}
