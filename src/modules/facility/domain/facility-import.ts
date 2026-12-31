import { normalizeBuiltinValues } from '../../table-column/domain/builtin-columns';
import { mergeCustomValues } from '../../table-column/domain/merge-custom-values';
import {
  type ColumnField,
  type CustomValue,
  type CustomValueChanges,
  type TableColumn,
  TableColumnError,
} from '../../table-column/domain/table-column';
import { classificationRules } from './facility-classification';
import { facilityCustomValues } from './facility-custom-values';

export type ImportCell = string | number | boolean | null | undefined;

export const facilityImportSheet = 'Danh sách cơ sở';

const fixedHeaders = {
  name: 'Tên cơ sở',
  pc07RecordCode: 'Mã hồ sơ PC07',
  commandCenterCode: 'Mã trung tâm chỉ huy (13 số)',
  streetName: 'Tên đường',
  neighborhood: 'Khu phố',
  ward: 'Phường',
  field: 'Lĩnh vực hoạt động',
  industry: 'Ngành nghề hoạt động',
  username: 'Tên đăng nhập cán bộ',
};

type FixedKey = keyof typeof fixedHeaders;

export type FacilityImportCatalogs = {
  officers: { id: string; username: string }[];
  industries: { id: string; name: string; field: string }[];
  wards: string[];
  builtinFields: ColumnField[];
  columns: TableColumn[];
  existingPc07Codes: string[];
  existingCommandCenterCodes: string[];
  existingCustomValues: Record<string, CustomValue>[];
};

export type FacilityImportItem = {
  name: string;
  pc07RecordCode: string | null;
  commandCenter: { code: string | null };
  streetName: string | null;
  neighborhood: string | null;
  ward: string | null;
  industryId: string | null;
  accountId: string;
  customValues: CustomValueChanges;
};

export type FacilityImportError = {
  row: number;
  message: string;
  value?: string;
};

export function normalizeImportText(value: ImportCell) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi');
}

function cellText(value: ImportCell) {
  return String(value ?? '').trim();
}

function headerLabel(value: ImportCell) {
  return cellText(value)
    .replace(/\s*\*\s*$/, '')
    .trim();
}

function withoutSuffix(value: string) {
  return normalizeImportText(value)
    .replace(/\s*(?:\(m[²³]\)|\?)\s*$/, '')
    .trim();
}

function matchHeaders(rows: ImportCell[][], columns: TableColumn[]) {
  const errors: FacilityImportError[] = [];
  const fail = (message: string) => errors.push({ row: 1, message });
  const headers = Array.from(
    { length: rows.reduce((width, row) => Math.max(width, row.length), 0) },
    (_, index) => headerLabel(rows[0]?.[index]),
  );
  const fixed = {} as Record<FixedKey, number>;
  for (const [key, label] of Object.entries(fixedHeaders)) {
    const positions = headers.flatMap((header, index) =>
      normalizeImportText(header) === normalizeImportText(label) ? [index] : [],
    );
    if (positions.length === 0) fail(`Thiếu cột "${label}"`);
    if (positions.length > 1) fail(`Tiêu đề cột "${label}" bị lặp`);
    fixed[key as FixedKey] = positions[0];
  }

  const editable = columns.filter(
    (column) => !column.builtin && !column.hidden && column.sourceKey == null,
  );
  const custom = new Map<string, number>();
  const fixedPositions = new Set(Object.values(fixed));
  headers.forEach((header, index) => {
    if (fixedPositions.has(index)) return;
    let candidates = editable.filter(
      (column) =>
        normalizeImportText(column.label) === normalizeImportText(header),
    );
    if (!candidates.length)
      candidates = editable.filter(
        (column) => withoutSuffix(column.label) === withoutSuffix(header),
      );
    const name = header || `#${index + 1}`;
    if (candidates.length > 1) {
      fail(`Tiêu đề cột "${name}" khớp với nhiều cột cơ sở`);
    } else if (!candidates.length) {
      if (rows.slice(1).some((row) => cellText(row[index])))
        fail(`Cột "${name}" có dữ liệu nhưng không khớp cột cơ sở nào`);
    } else if (custom.has(candidates[0].id)) {
      fail(`Tiêu đề cột "${candidates[0].label}" bị lặp`);
    } else {
      custom.set(candidates[0].id, index);
    }
  });
  return { fixed, custom, errors };
}

function findOption(column: TableColumn, label: string) {
  return column.options.find(
    (option) =>
      !option.hidden &&
      (normalizeImportText(option.label) === normalizeImportText(label) ||
        option.id === label.trim()),
  );
}

const numberPattern = /^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/;

function readCustomCell(
  column: TableColumn,
  raw: ImportCell,
): { value?: CustomValue; problem?: string; invalid?: string } {
  const text = cellText(raw);
  if (!text || column.type === 'LOCATION') return {};
  switch (column.type) {
    case 'ENUM':
    case 'SELECT': {
      const option = findOption(column, text);
      return option
        ? { value: option.id }
        : { problem: 'Lựa chọn không hợp lệ', invalid: text };
    }
    case 'MULTI_DROPLIST':
    case 'MULTI_SELECT': {
      const labels = text.split(';').filter((label) => label.trim());
      const unknown = labels.filter((label) => !findOption(column, label));
      return unknown.length
        ? { problem: 'Lựa chọn không hợp lệ', invalid: unknown.join('; ') }
        : { value: labels.map((label) => findOption(column, label).id) };
    }
    case 'BOOLEAN': {
      const answer = normalizeImportText(text);
      if (answer === 'có') return { value: true };
      if (answer === 'không') return { value: false };
      return { problem: 'Phải nhập Có hoặc Không', invalid: text };
    }
    case 'INTEGER':
    case 'NUMBER':
    case 'MONEY':
    case 'PERCENT': {
      if (typeof raw === 'number') return { value: raw };
      return numberPattern.test(text)
        ? { value: Number(text.replace(/\./g, '').replace(',', '.')) }
        : { problem: 'Không phải là số', invalid: text };
    }
    default:
      return { value: text };
  }
}

export function parseFacilityImport(
  rows: ImportCell[][],
  catalogs: FacilityImportCatalogs,
): { items: FacilityImportItem[]; errors: FacilityImportError[] } {
  const { fixed, custom, errors } = matchHeaders(rows, catalogs.columns);
  if (errors.length) return { items: [], errors };

  const officers = new Map(
    catalogs.officers.map((officer) => [
      normalizeImportText(officer.username),
      officer.id,
    ]),
  );
  const industryKey = (field: string, name: string) =>
    JSON.stringify([normalizeImportText(field), normalizeImportText(name)]);
  const industries = new Map(
    catalogs.industries.map((industry) => [
      industryKey(industry.field, industry.name),
      industry.id,
    ]),
  );
  const wards = new Map(
    catalogs.wards.map((ward) => [normalizeImportText(ward), ward]),
  );
  const columns = catalogs.columns.filter(
    (column) => !column.builtin && !column.hidden && column.sourceKey == null,
  );

  const takenCodes = (codes: string[]) => ({
    database: new Set(codes.map(normalizeImportText)),
    file: new Map<string, number>(),
  });
  const pc07Codes = takenCodes(catalogs.existingPc07Codes);
  const commandCenterCodes = takenCodes(catalogs.existingCommandCenterCodes);
  const uniqueValues = new Map(
    columns
      .filter((column) => column.rules.unique)
      .map((column) => [
        column.id,
        takenCodes(
          catalogs.existingCustomValues.flatMap((values) =>
            values[column.id] === undefined ? [] : [String(values[column.id])],
          ),
        ),
      ]),
  );

  const items: FacilityImportItem[] = [];
  rows.slice(1).forEach((cells, index) => {
    if (!cells.some((cell) => cellText(cell))) return;
    const row = index + 2;
    const before = errors.length;
    const fail = (message: string, value?: string) =>
      errors.push({ row, message, ...(value && { value }) });
    const read = (key: FixedKey) => cellText(cells[fixed[key]]);
    const unique = (
      taken: ReturnType<typeof takenCodes>,
      label: string,
      value: string,
    ) => {
      if (!value) return;
      const code = normalizeImportText(value);
      if (taken.database.has(code))
        fail(`${label} đã có trong cơ sở dữ liệu`, value);
      const first = taken.file.get(code);
      if (first) fail(`${label} bị trùng trong tệp`, `${value}, dòng ${first}`);
      else taken.file.set(code, row);
    };

    const username = read('username');
    const accountId = officers.get(normalizeImportText(username));
    if (!username) fail(`Thiếu giá trị cột "${fixedHeaders.username}"`);
    else if (!accountId)
      fail(
        `Tên đăng nhập "${username}" không phải cán bộ kiểm tra đang hoạt động`,
      );

    const field = read('field');
    const industry = read('industry');
    const industryId = industries.get(industryKey(field, industry)) ?? null;
    if (field && industry && !industryId)
      fail(
        'Không tìm thấy ngành nghề trong lĩnh vực',
        `${field} / ${industry}`,
      );

    const ward = read('ward');
    const wardName = wards.get(normalizeImportText(ward)) ?? null;
    if (ward && !wardName) fail('Phường không có trong danh mục', ward);

    const builtin = {
      name: read('name'),
      pc07RecordCode: read('pc07RecordCode'),
      commandCenterCode: read('commandCenterCode'),
      streetName: read('streetName'),
      neighborhood: read('neighborhood'),
      ward: wardName ?? ward,
      industryId: industryId ?? (field && industry ? industry : ''),
    };
    for (const builtinField of catalogs.builtinFields) {
      try {
        normalizeBuiltinValues([builtinField], builtin);
      } catch (error) {
        if (!(error instanceof TableColumnError)) throw error;
        fail(
          error.reason === 'required-value'
            ? `Thiếu giá trị cột "${builtinField.label}"`
            : `Cột "${builtinField.label}" vượt quá ${builtinField.maxLength} ký tự`,
        );
      }
    }
    unique(pc07Codes, 'Mã hồ sơ PC07', builtin.pc07RecordCode);
    unique(
      commandCenterCodes,
      'Mã trung tâm chỉ huy',
      builtin.commandCenterCode,
    );

    const customValues: CustomValueChanges = {};
    const unreadable = new Set<string>();
    for (const column of columns) {
      const position = custom.get(column.id);
      const { value, problem, invalid } = readCustomCell(
        column,
        position === undefined ? '' : cells[position],
      );
      if (problem) {
        unreadable.add(column.id);
        fail(`${problem} ở cột "${column.label}"`, invalid);
      } else if (value !== undefined) {
        customValues[column.id] = value;
      }
    }
    const stored = facilityCustomValues(columns, customValues);
    for (const column of columns) {
      if (unreadable.has(column.id)) continue;
      const value = stored[column.id];
      try {
        mergeCustomValues(
          [column],
          null,
          value == null ? {} : { [column.id]: value },
          () => classificationRules.isOptional(columns, column, stored),
        );
      } catch (error) {
        if (!(error instanceof TableColumnError)) throw error;
        if (error.reason === 'required-value')
          fail(`Thiếu giá trị cột "${column.label}"`);
        else
          fail(`Giá trị không hợp lệ ở cột "${column.label}"`, String(value));
      }
      const taken = uniqueValues.get(column.id);
      if (taken && value != null)
        unique(taken, `Giá trị cột "${column.label}"`, String(value));
    }

    if (errors.length > before) return;
    items.push({
      name: builtin.name,
      pc07RecordCode: builtin.pc07RecordCode || null,
      commandCenter: { code: builtin.commandCenterCode || null },
      streetName: builtin.streetName || null,
      neighborhood: builtin.neighborhood || null,
      ward: wardName,
      industryId,
      accountId,
      customValues,
    });
  });
  if (!errors.length && !items.length)
    errors.push({ row: 2, message: 'Tệp không có dòng dữ liệu nào' });
  return { items, errors };
}

export function summarizeImportErrors(
  errors: FacilityImportError[],
  limit = 10,
) {
  const groups = new Map<string, FacilityImportError[]>();
  for (const error of errors) {
    const group = groups.get(error.message);
    if (group) group.push(error);
    else groups.set(error.message, [error]);
  }
  return [...groups]
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([message, group]) => {
      const shown = group
        .slice(0, limit)
        .map(({ row, value }) => (value ? `${row} (${value})` : `${row}`))
        .join(', ');
      const rest = group.length - limit;
      return `- ${message}: ${group.length} lỗi, dòng ${shown}${rest > 0 ? `, ... còn ${rest} dòng` : ''}`;
    });
}
