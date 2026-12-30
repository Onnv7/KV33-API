import {
  type ColumnField,
  type ColumnRules,
  type ColumnTable,
  type FieldInput,
  type FieldRules,
  type TableColumn,
  TableColumnError,
} from './table-column';

function field(
  key: string,
  label: string,
  maxLength: number | null = 255,
  unique = false,
  fixedRequired = false,
): ColumnField {
  return {
    key,
    label,
    required: true,
    unique,
    maxLength,
    editable: [
      ...(!fixedRequired ? ['required' as const] : []),
      ...(maxLength !== null ? ['maxLength' as const] : []),
    ],
  };
}

function builtin(
  key: string,
  label: string,
  locked = false,
  fields: ColumnField[] = [],
) {
  return { key, label, locked, fields };
}

export const builtinColumns = {
  facility: [
    builtin('name', 'Tên cơ sở', true, [
      field('name', 'Tên cơ sở', 255, false, true),
    ]),
    builtin('facilityRecordStatus', 'Trạng thái hồ sơ'),
    builtin('pc07Code', 'Mã PC07', false, [
      field('pc07RecordCode', 'Mã hồ sơ PC07', 255, true),
    ]),
    builtin('commandCenterCode', 'Mã Trung tâm chỉ huy', false, [
      field('commandCenterCode', 'Mã trung tâm chỉ huy', 255, true),
    ]),
    builtin('streetName', 'Số nhà, đường', false, [
      field('streetName', 'Tên đường'),
    ]),
    builtin('neighborhood', 'Khu phố', false, [
      field('neighborhood', 'Khu phố'),
    ]),
    builtin('ward', 'Phường', false, [field('ward', 'Phường', null)]),
    builtin('field', 'Lĩnh vực'),
    builtin('industry', 'Ngành nghề', false, [
      field('industryId', 'Ngành nghề', null),
    ]),
    builtin('managementOfficer', 'Cán bộ quản lý'),
  ],
  report: [
    builtin('facility', 'Cơ sở', true),
    builtin('officer', 'Cán bộ'),
    builtin('type', 'Loại kiểm tra'),
    builtin('report-dates', 'Ngày đăng ký / báo cáo'),
    builtin('penalty', 'Xử phạt'),
    builtin('postponed', 'Dời lịch'),
    builtin('status', 'Trạng thái cơ sở'),
  ],
  penalty: [
    builtin('facility', 'Cơ sở', true),
    builtin('owner', 'Tổ chức/Cá nhân'),
    builtin('appendix', 'Phụ lục'),
    builtin('officer', 'Cán bộ'),
    builtin('date', 'Ngày báo cáo'),
    builtin('updated', 'Cập nhật cuối'),
  ],
  outreach: [
    builtin('officer', 'Cán bộ thực hiện'),
    builtin('organisation', 'Tên cơ sở / đơn vị', true, [
      field('organisationName', 'Tên cơ sở / đơn vị', 255, false, true),
    ]),
    builtin('ward', 'Phường'),
    builtin('date', 'Ngày'),
    builtin('updated', 'Cập nhật cuối'),
  ],
  figures: [builtin('officer', 'Cán bộ', true)],
  schedule: [
    builtin('inspectionDate', 'Ngày kiểm tra'),
    builtin('facilityName', 'Tên cơ sở', true),
    builtin('pc07Code', 'Mã PC07'),
    builtin('streetName', 'Số nhà/đường'),
    builtin('neighborhood', 'Khu phố'),
    builtin('ward', 'Phường'),
    builtin('officer', 'Cán bộ kiểm tra'),
    builtin('inspectionType', 'Loại kiểm tra'),
    builtin('status', 'Trạng thái'),
    builtin('note', 'Ghi chú'),
  ],
} satisfies Record<ColumnTable, ReturnType<typeof builtin>[]>;

export function defaultColumns(table: ColumnTable): TableColumn[] {
  return builtinColumns[table].map(({ key, label, locked, fields }) => ({
    id: key,
    builtin: true,
    sourceKey: null,
    color: null,
    groupId: null,
    role: null,
    linkedRole:
      table === 'penalty'
        ? key === 'owner'
          ? 'ownerType'
          : key === 'appendix'
            ? 'appendix'
            : null
        : table === 'report' && key === 'status'
          ? 'facilityStatus'
          : null,
    label,
    type: null,
    required: false,
    rules: {},
    options: [],
    hidden: table === 'penalty' && key === 'appendix',
    locked,
    fields: fields.map((entry) => ({
      ...entry,
      editable: [...entry.editable],
    })),
  }));
}

export function builtinFields(
  table: ColumnTable,
  id: string,
  rules: ColumnRules = {},
): ColumnField[] {
  const definition = builtinColumns[table].find(({ key }) => key === id);
  return (definition?.fields ?? []).map((entry) => ({
    ...entry,
    required: entry.editable.includes('required')
      ? (rules.fields?.[entry.key]?.required ?? entry.required)
      : entry.required,
    maxLength: entry.editable.includes('maxLength')
      ? (rules.fields?.[entry.key]?.maxLength ?? entry.maxLength)
      : entry.maxLength,
    editable: [...entry.editable],
  }));
}

export function updateBuiltinFields(
  table: ColumnTable,
  id: string,
  current: ColumnRules,
  inputs: FieldInput[],
): ColumnRules {
  if (!Array.isArray(inputs)) throw new TableColumnError('invalid');
  const definitions = builtinFields(table, id);
  if (!definitions.length) throw new TableColumnError('invalid');
  const fields = { ...current.fields };
  const seen = new Set<string>();
  for (const input of inputs) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new TableColumnError('invalid');
    }
    const definition = definitions.find(({ key }) => key === input.key);
    if (!definition || seen.has(input.key))
      throw new TableColumnError('invalid');
    seen.add(input.key);
    const overrides: FieldRules = { ...fields[input.key] };
    for (const [constraint, value] of Object.entries(input)) {
      if (constraint === 'key') continue;
      if (
        constraint === 'required' &&
        definition.editable.includes('required')
      ) {
        if (typeof value !== 'boolean') throw new TableColumnError('invalid');
        overrides.required = value;
      } else if (
        constraint === 'maxLength' &&
        definition.editable.includes('maxLength')
      ) {
        if (value === null) {
          delete overrides.maxLength;
        } else {
          if (
            !Number.isInteger(value) ||
            Number(value) < 1 ||
            Number(value) > 255
          ) {
            throw new TableColumnError('invalid');
          }
          overrides.maxLength = Number(value);
        }
      } else {
        throw new TableColumnError('invalid');
      }
    }
    if (Object.keys(overrides).length) fields[input.key] = overrides;
    else delete fields[input.key];
  }
  return Object.keys(fields).length ? { fields } : {};
}

export function normalizeBuiltinValues(
  fields: ColumnField[],
  values: Record<string, unknown>,
  context?: string,
): Record<string, string | null> {
  const normalized: Record<string, string | null> = {};
  for (const field of fields) {
    const value = values[field.key];
    if (value != null && typeof value !== 'string') {
      throw new TableColumnError('invalid-value', field.label);
    }
    const text = typeof value === 'string' ? value.trim() : '';
    const suffix = context ? ` (${context})` : '';
    if (!text && field.required) {
      throw new TableColumnError(
        'required-value',
        field.label,
        [],
        `Vui lòng nhập giá trị cho cột “${field.label}”${suffix}.`,
      );
    }
    if (field.maxLength !== null && Array.from(text).length > field.maxLength) {
      throw new TableColumnError(
        'invalid-value',
        field.label,
        [],
        `Cột “${field.label}” chỉ được có tối đa ${field.maxLength} ký tự${suffix}.`,
      );
    }
    normalized[field.key] = text || null;
  }
  return normalized;
}
