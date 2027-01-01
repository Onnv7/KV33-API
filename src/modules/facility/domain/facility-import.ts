import type { FacilityChanges } from '../application/facility-port';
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
  currentFacilities?: CurrentFacility[];
};

export type CurrentFacility = {
  id: string;
  name: string;
  pc07RecordCode: string | null;
  commandCenterCode: string | null;
  streetName: string | null;
  neighborhood: string | null;
  ward: string | null;
  industryId: string | null;
  customValues: Record<string, CustomValue> | null;
  histories: {
    batchId: string;
    accountId: string | null;
    username: string | null;
    createdAt: Date;
  }[];
};

export type FacilityImportMatch = {
  row: number;
  username: string;
  current: CurrentFacility;
  item: FacilityImportItem;
  columnIds: string[];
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
): {
  items: FacilityImportItem[];
  matches: FacilityImportMatch[];
  errors: FacilityImportError[];
} {
  const { fixed, custom, errors } = matchHeaders(rows, catalogs.columns);
  if (errors.length) return { items: [], matches: [], errors };
  const currentByCode = new Map(
    (catalogs.currentFacilities ?? []).flatMap((facility) =>
      facility.pc07RecordCode
        ? [[normalizeImportText(facility.pc07RecordCode), facility] as const]
        : [],
    ),
  );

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
  const matches: FacilityImportMatch[] = [];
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
      own?: CustomValue,
    ) => {
      if (!value) return;
      const code = normalizeImportText(value);
      const isOwn = own != null && normalizeImportText(String(own)) === code;
      if (!isOwn && taken.database.has(code))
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
    const current = currentByCode.get(
      normalizeImportText(builtin.pc07RecordCode),
    );
    unique(
      pc07Codes,
      'Mã hồ sơ PC07',
      builtin.pc07RecordCode,
      current?.pc07RecordCode,
    );
    unique(
      commandCenterCodes,
      'Mã trung tâm chỉ huy',
      builtin.commandCenterCode,
      current?.commandCenterCode,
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
        unique(
          taken,
          `Giá trị cột "${column.label}"`,
          String(value),
          current?.customValues?.[column.id],
        );
    }

    if (errors.length > before) return;
    const item: FacilityImportItem = {
      name: builtin.name,
      pc07RecordCode: builtin.pc07RecordCode || null,
      commandCenter: { code: builtin.commandCenterCode || null },
      streetName: builtin.streetName || null,
      neighborhood: builtin.neighborhood || null,
      ward: wardName,
      industryId,
      accountId,
      customValues,
    };
    if (current)
      matches.push({
        row,
        username,
        current,
        item,
        columnIds: [...custom.keys()],
      });
    else items.push(item);
  });
  if (!errors.length && !items.length && !matches.length)
    errors.push({ row: 2, message: 'Tệp không có dòng dữ liệu nào' });
  return { items, matches, errors };
}

const builtinLabels = {
  name: 'Tên cơ sở',
  pc07RecordCode: 'Mã hồ sơ PC07',
  commandCenterCode: 'Mã trung tâm chỉ huy',
  streetName: 'Tên đường',
  neighborhood: 'Khu phố',
  ward: 'Phường',
  industryId: 'Ngành nghề',
};

export type FacilityImportFieldChange = {
  label: string;
  from: CustomValue | null;
  to: CustomValue | null;
};

function comparable(value: CustomValue | null | undefined) {
  if (value == null || value === false) return '';
  if (Array.isArray(value))
    return value.length ? JSON.stringify([...value].sort()) : '';
  return String(value).normalize('NFC').trim();
}

export function planFacilityUpdates(
  matches: FacilityImportMatch[],
  columns: TableColumn[],
  batchId: string,
) {
  const updates: {
    row: number;
    facilityId: string;
    changes: FacilityChanges;
    fields: FacilityImportFieldChange[];
  }[] = [];
  const errors: FacilityImportError[] = [];
  const keptBlanks = new Map<string, number>();
  let unchanged = 0;
  const keep = (label: string) =>
    keptBlanks.set(label, (keptBlanks.get(label) ?? 0) + 1);

  for (const { row, username, current, item, columnIds } of matches) {
    const [history] = current.histories
      .filter((entry) => entry.batchId === batchId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    if (!history) {
      errors.push({
        row,
        message: 'Cơ sở không thuộc đợt đang mở',
        value: item.pc07RecordCode ?? undefined,
      });
      continue;
    }
    if (history.accountId !== item.accountId) {
      errors.push({
        row,
        message:
          'Cán bộ trong tệp khác cán bộ đang quản lý (chưa hỗ trợ đổi cán bộ)',
        value: `${username}, đang quản lý: ${history.username ?? 'chưa có'}`,
      });
      continue;
    }

    const changes: FacilityChanges = {};
    const fields: FacilityImportFieldChange[] = [];
    const parsed = {
      ...item,
      commandCenterCode: item.commandCenter.code,
    };
    for (const [key, label] of Object.entries(builtinLabels) as [
      keyof typeof builtinLabels,
      string,
    ][]) {
      const from = current[key];
      const to = parsed[key];
      if (comparable(from) === comparable(to)) continue;
      if (!comparable(to)) {
        keep(label);
        continue;
      }
      if (key === 'commandCenterCode') changes.commandCenter = { code: to };
      else changes[key] = to;
      fields.push({ label, from, to });
    }

    const incoming = facilityCustomValues(columns, item.customValues);
    const customChanges: CustomValueChanges = {};
    for (const [id, value] of Object.entries(incoming))
      if (comparable(current.customValues?.[id]) !== comparable(value))
        customChanges[id] = value;
    for (const column of columns)
      if (
        columnIds.includes(column.id) &&
        !(column.id in incoming) &&
        comparable(current.customValues?.[column.id])
      )
        keep(column.label);

    if (fields.length || Object.keys(customChanges).length) {
      let next: Record<string, CustomValue> | null;
      try {
        next = classificationRules.finalize(
          columns,
          mergeCustomValues(
            columns,
            current.customValues,
            customChanges,
            (column, values) =>
              classificationRules.isOptional(columns, column, values),
          ),
        );
      } catch (error) {
        if (!(error instanceof TableColumnError)) throw error;
        errors.push({
          row,
          message:
            error.reason === 'required-value'
              ? `Thiếu giá trị cột "${error.label}"`
              : `Giá trị không hợp lệ ở cột "${error.label}"`,
        });
        continue;
      }
      for (const column of columns) {
        const from = current.customValues?.[column.id];
        const to = next?.[column.id];
        if (comparable(from) !== comparable(to))
          fields.push({
            label: column.label,
            from: from ?? null,
            to: to ?? null,
          });
      }
    }

    if (!fields.length) {
      unchanged += 1;
      continue;
    }
    if (Object.keys(customChanges).length) changes.customValues = customChanges;
    updates.push({ row, facilityId: current.id, changes, fields });
  }
  return { updates, unchanged, keptBlanks, errors };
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
