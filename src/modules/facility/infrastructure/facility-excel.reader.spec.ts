import * as XLSX from 'xlsx';
import { FacilityExcelReader } from './facility-excel.reader';
import { OwnerType } from '../../../shared/domain/enums';

it('ignores removed fields and keeps the remaining legacy Excel column indices', async () => {
  const industry = { id: 'industry-1' };
  const appendix = { id: 'appendix-1' };
  const reader = new FacilityExcelReader(
    { findOne: jest.fn().mockResolvedValue(industry) } as never,
    { findOne: jest.fn().mockResolvedValue(appendix) } as never,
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
    ownerType: OwnerType.ORGANIZATION,
    facilityAppendixList: [appendix],
  });
  expect(facility.facilityAppendixList).toHaveLength(1);
  expect(facility.legacyEstablishedYear).toBeUndefined();
  expect(facility.legacyFacilityScale).toBeUndefined();
});
