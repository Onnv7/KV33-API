import type { CustomValue, TableColumn } from './table-column';

function dayText(value: string) {
  return value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
}

export function customValueText(
  column: TableColumn,
  value: CustomValue | null | undefined,
): string {
  if (column.type === 'BOOLEAN') return value ? 'Có' : 'Không';
  if (value === null || value === undefined) return '';

  switch (column.type) {
    case 'INTEGER':
    case 'NUMBER':
    case 'MONEY':
    case 'PERCENT': {
      if (typeof value !== 'number') return String(value);
      const text = value.toLocaleString('vi-VN', {
        useGrouping: column.type === 'INTEGER' ? 'min2' : 'always',
        maximumFractionDigits: 10,
      });
      if (column.type === 'MONEY') return `${text} đ`;
      return column.type === 'PERCENT' ? `${text}%` : text;
    }
    case 'DATE':
      return dayText(String(value));
    case 'DATETIME': {
      const [day, time] = String(value).split('T');
      return `${dayText(day)} ${time ?? ''}`.trim();
    }
    case 'ENUM':
    case 'SELECT':
      return column.options.find(({ id }) => id === value)?.label ?? '';
    case 'MULTI_DROPLIST':
    case 'MULTI_SELECT':
      if (!Array.isArray(value)) return '';
      return value
        .map(
          (selected) => column.options.find(({ id }) => id === selected)?.label,
        )
        .filter(Boolean)
        .join(', ');
    default:
      return String(value);
  }
}
