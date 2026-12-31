import {
  fieldKeys,
  InspectionDocsError,
  maxInspections,
  maxRows,
  maxValueLength,
  templateKinds,
  type FacilityRow,
  type FieldValues,
  type GenerateCommand,
  type TemplateKind,
} from '../domain/inspection-docs';

const rowKeys: (keyof FacilityRow)[] = ['name', 'address', 'time', 'note'];
const maxIdLength = 64;

function invalid(message: string): never {
  throw new InspectionDocsError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, label: string) {
  if (typeof value !== 'string' || value.length > maxValueLength)
    invalid(`${label} phải là chuỗi tối đa ${maxValueLength} ký tự.`);
  return value;
}

function fieldValues(value: unknown): FieldValues {
  if (!isRecord(value)) invalid('Thông tin văn bản không hợp lệ.');
  const unknown = Object.keys(value).find(
    (key) => !(fieldKeys as readonly string[]).includes(key),
  );
  if (unknown) invalid(`Trường “${unknown}” không được hỗ trợ.`);
  return Object.fromEntries(
    fieldKeys.map((key) => [key, text(value[key] ?? '', `Trường “${key}”`)]),
  ) as FieldValues;
}

export function officerId(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.length > maxIdLength)
    invalid('Cán bộ không hợp lệ.');
  return value;
}

function inspectionIds(value: unknown) {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > maxInspections ||
    value.some(
      (id) => typeof id !== 'string' || !id.trim() || id.length > maxIdLength,
    )
  )
    invalid(`Vui lòng chọn từ 1 đến ${maxInspections} lịch kiểm tra.`);
  return value as string[];
}

function facilityRows(value: unknown): FacilityRow[] {
  if (!Array.isArray(value) || value.length > maxRows)
    invalid(`Danh sách cơ sở tối đa ${maxRows} dòng.`);
  return value.map((row, index) => {
    if (!isRecord(row)) invalid(`Dòng ${index + 1} không hợp lệ.`);
    return Object.fromEntries(
      rowKeys.map((key) => [key, text(row[key] ?? '', `Dòng ${index + 1}`)]),
    ) as FacilityRow;
  });
}

export function generateCommand(body: unknown): GenerateCommand {
  if (!isRecord(body))
    invalid('Thông tin hồ sơ đăng ký kiểm tra không hợp lệ.');
  return {
    officerId: officerId(body.officerId),
    inspectionIds: inspectionIds(body.inspectionIds),
    values: fieldValues(body.values),
    rows: facilityRows(body.rows),
    red: body.red === true,
  };
}

export function templateKind(value: string): TemplateKind {
  if (!(templateKinds as readonly string[]).includes(value))
    invalid('Loại mẫu văn bản không hợp lệ.');
  return value as TemplateKind;
}
