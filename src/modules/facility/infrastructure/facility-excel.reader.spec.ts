import * as XLSX from 'xlsx';
import { FacilityExcelReader } from './facility-excel.reader';
import { applyBuiltinFields } from './apply-builtin-fields';
import { defaultColumns } from '../../table-column/domain/builtin-columns';

it('ignores removed fields and keeps the remaining legacy Excel column indices', async () => {
  const industry = { id: 'industry-1' };
  const reader = new FacilityExcelReader(
    { findOne: jest.fn().mockResolvedValue(industry) } as never,
    { getAuthContext: () => ({ user: { id: 'officer-1' } }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'officer-1' }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'batch-1' }) } as never,
  );
  const workbook = XLSX.utils.book_new();
  const row = [
    null,
    'Facility',
    'PC07',
    'CC1',
    null,
    null,
    'industry-code',
    null,
    'Street',
    'Quarter',
    'Ward',
    'Tổ chức',
    null,
    'Nhóm I',
    'Không thuộc',
    'Không thuộc',
    'Chưa thẩm duyệt, nghiệm thu',
    null,
    null,
    null,
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([['Header'], row]),
    'Data',
  );
  const buffer = XLSX.write(workbook, {
    type: 'buffer',
    bookType: 'xlsx',
  }) as Buffer;
  const [facility] = await reader.readDataSheet(buffer);
  expect(facility).toMatchObject({
    name: 'Facility',
    pc07RecordCode: 'PC07',
    commandCenter: { code: 'CC1' },
    industry,
    streetName: 'Street',
    neighborhood: 'Quarter',
    ward: 'Ward',
  });
  expect(facility.legacyFacilityAppendixList).toBeUndefined();
  expect(facility.legacyOwnerType).toBeUndefined();
  expect(facility.legacyFireSafetyApprovalStatus).toBeUndefined();
  expect(facility.legacyEstablishedYear).toBeUndefined();
  expect(facility.legacyFacilityScale).toBeUndefined();
});

it('keeps blank optional Excel cells for validation inside the write transaction', async () => {
  const industries = { findOne: jest.fn() };
  const reader = new FacilityExcelReader(
    industries as never,
    { getAuthContext: () => ({ user: { id: 'officer' } }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'officer' }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'batch' }) } as never,
  );
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Header'],
      [null, ' Facility ', null, ' ', null, null, null, null, null, null, null],
    ]),
    'Data',
  );
  const [facility] = await reader.readDataSheet(
    XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
  );
  expect(facility.name).toBe('Facility');
  expect(facility.pc07RecordCode).toBeUndefined();
  expect(facility.commandCenter).toBeUndefined();
  expect(facility.industry).toBeUndefined();
  expect(industries.findOne).not.toHaveBeenCalled();
});

it('reports missing names on populated Excel rows instead of silently ending the import', async () => {
  const reader = new FacilityExcelReader(
    {} as never,
    { getAuthContext: () => ({ user: { id: 'officer' } }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'officer' }) } as never,
    { findOne: jest.fn().mockResolvedValue({ id: 'batch' }) } as never,
  );
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Header'],
      [null, null, 'PC07'],
      [null, 'Second', 'PC08'],
    ]),
    'Data',
  );
  const rows = await reader.readDataSheet(
    XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
  );
  expect(rows).toHaveLength(2);
  const fields = defaultColumns('facility').flatMap(({ fields }) => fields);
  expect(() => applyBuiltinFields(rows[0], fields, 'Dòng 1')).toThrow(
    'required-value',
  );
});
