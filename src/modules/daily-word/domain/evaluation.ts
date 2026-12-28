import { formatDate } from './calendar';
import {
  DailyWordError,
  normalizeLabel,
  type DailyData,
  type DailyWordConfig,
  type Field,
  type Filter,
  type NumberFormat,
  type Row,
  type Source,
  type SourceId,
  type Value,
} from './daily-word';

const fieldToken = /\{([^{}]+)\}/g;
const optionalSegment = /\[([^[\]]*)\]/g;
const formattedNumber = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 20,
});

function numberOf(value: Value) {
  const number =
    typeof value === 'number' || typeof value === 'string' ? Number(value) : 0;
  return Number.isFinite(number) ? number : 0;
}

export function formatNumber(value: number, format: NumberFormat) {
  switch (format) {
    case 'plain':
      return String(value);
    case 'pad2': {
      const [integer, decimal] = String(Math.abs(value)).split('.');
      return (
        (value < 0 ? '-' : '') +
        integer.padStart(2, '0') +
        (decimal ? '.' + decimal : '')
      );
    }
    case 'thousands':
      return formattedNumber.format(value);
    case 'money':
      return formattedNumber.format(Math.round(value * 1_000_000));
  }
}

function isEmpty(value: Value) {
  return (
    value == null ||
    (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && !value.length)
  );
}

function isBlank(value: Value) {
  return isEmpty(value) || value === false || value === 0;
}

function display(value: Value, field?: Field): string {
  if (isEmpty(value)) return '';
  if (field?.type === 'number') return formatNumber(numberOf(value), 'pad2');
  if (field?.type === 'money') return formatNumber(numberOf(value), 'money');
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (field?.options) {
    return (Array.isArray(value) ? value : [value])
      .map(
        (id) => field.options.find((option) => option.id === id)?.label ?? id,
      )
      .join(', ');
  }
  return Array.isArray(value) ? value.join(', ') : String(value);
}

function fieldMatcher(fields: Field[], key: string) {
  const byLabel = new Map(
    fields.map((field) => [normalizeLabel(field.label), field]),
  );
  return (label: string) => {
    const field = byLabel.get(normalizeLabel(label));
    if (!field)
      throw new DailyWordError(
        `Khóa “${key}” có nhãn cột không xác định: “${label}”.`,
      );
    return field;
  };
}

function rowTemplate(text: string, findField: ReturnType<typeof fieldMatcher>) {
  function fieldOf(label: string) {
    return normalizeLabel(label) === 'stt' ? undefined : findField(label);
  }
  for (const [, label] of text.matchAll(fieldToken)) fieldOf(label);
  return (row: Row, index: number) => {
    const valueOf = (field?: Field) => (field ? row[field.id] : index + 1);
    return text
      .replace(optionalSegment, (_, segment: string) =>
        [...segment.matchAll(fieldToken)].some(([, label]) =>
          isBlank(valueOf(fieldOf(label))),
        )
          ? ''
          : segment,
      )
      .replace(fieldToken, (_, label: string) => {
        const field = fieldOf(label);
        return display(valueOf(field), field);
      });
  };
}

function matches(row: Row, filter: Filter, fields: Map<string, Field>) {
  const value = row[filter.fieldId];
  switch (filter.op) {
    case 'includes':
      return filter.optionIds.some((id) =>
        Array.isArray(value) ? value.includes(id) : value === id,
      );
    case 'isTrue':
      return value === true;
    case 'isFalse':
      return value === false;
    case 'nonEmpty':
      return !isEmpty(value);
    case 'contains':
      return display(value, fields.get(filter.fieldId))
        .toLocaleLowerCase('vi')
        .includes(filter.text.toLocaleLowerCase('vi'));
  }
}

function compareValues(left: Value, right: Value, field?: Field) {
  if (typeof left === 'number' && typeof right === 'number')
    return left - right;
  return display(left, field).localeCompare(display(right, field), 'vi', {
    numeric: true,
  });
}

export type EvaluatedValue = { text: string; numericZero?: boolean };
export type EvaluatedTable = { rows: string[][]; whenEmpty: 'remove' | 'keep' };

export function evaluate(
  config: DailyWordConfig,
  sources: Source[],
  data: DailyData,
  date: string,
) {
  const byId = new Map(sources.map(({ id, fields }) => [id, fields]));
  function rowsFor(source: SourceId, filters: Filter[]) {
    const fields = byId.get(source) ?? [];
    const fieldIds = new Map(fields.map((field) => [field.id, field]));
    const passes = (row: Row, conditions: Filter[]) =>
      conditions.every((filter) => matches(row, filter, fieldIds));
    return {
      fields,
      fieldIds,
      passes,
      rows: data[source].filter((row) => passes(row, filters)),
    };
  }

  const placeholders = new Map<string, EvaluatedValue>();
  for (const [key, source] of Object.entries(config.placeholders)) {
    if (source.kind === 'date') {
      placeholders.set(key, { text: formatDate(date, source.format) });
    } else if (source.kind === 'text') {
      placeholders.set(key, {
        text: source.text,
        numericZero: /^\s*0+\s*$/.test(source.text),
      });
    } else {
      const { rows, fields } = rowsFor(source.source, source.filters);
      if (source.kind === 'list') {
        const findField = fieldMatcher(fields, key);
        const item = rowTemplate(source.item, findField);
        const fallback = source.fallbackItem && {
          field: findField(source.fallbackItem.whenZero),
          render: rowTemplate(source.fallbackItem.item, findField),
        };
        const items = rows.map((row, index) =>
          fallback &&
          (isEmpty(row[fallback.field.id]) || row[fallback.field.id] === 0)
            ? fallback.render(row, index)
            : item(row, index),
        );
        const last = items.pop();
        const text =
          last === undefined
            ? source.empty
            : items.length
              ? items.join(source.separator) + source.lastSeparator + last
              : last;
        placeholders.set(key, { text });
      } else {
        const value =
          source.kind === 'count'
            ? rows.length
            : rows.reduce((sum, row) => sum + numberOf(row[source.fieldId]), 0);
        placeholders.set(key, {
          text: formatNumber(value, source.format),
          numericZero: value === 0,
        });
      }
    }
  }

  const tables = new Map<string, EvaluatedTable>();
  for (const [key, table] of Object.entries(config.tables)) {
    const { rows, fields, fieldIds, passes } = rowsFor(
      table.source,
      table.filters,
    );
    const findField = fieldMatcher(fields, key);
    const renderers = table.cells.map((cell) =>
      cell.kind === 'template'
        ? rowTemplate(cell.text, findField)
        : (row: Row) => (passes(row, cell.filters) ? cell.mark : ''),
    );
    if (table.sortBy.length) {
      rows.sort((left, right) => {
        for (const id of table.sortBy) {
          const comparison = compareValues(
            left[id],
            right[id],
            fieldIds.get(id),
          );
          if (comparison) return comparison;
        }
        return 0;
      });
    }
    tables.set(key, {
      whenEmpty: table.whenEmpty,
      rows: rows.map((row, index) =>
        renderers.map((render) => render(row, index)),
      ),
    });
  }
  return { placeholders, tables };
}

export type EvaluatedReport = ReturnType<typeof evaluate>;
