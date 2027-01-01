import type { TableColumn } from '../../table-column/domain/table-column';
import {
  type CurrentFacility,
  type FacilityImportCatalogs,
  type ImportCell,
  parseFacilityImport,
  planFacilityUpdates,
  summarizeImportErrors,
} from './facility-import';

const column = (
  id: string,
  label: string,
  type: TableColumn['type'],
  extra: Partial<TableColumn> = {},
): TableColumn => ({
  id,
  sourceKey: null,
  builtin: false,
  color: null,
  groupId: null,
  role: null,
  linkedRole: null,
  label,
  type,
  required: false,
  rules: {},
  options: [],
  hidden: false,
  locked: false,
  fields: [],
  ...extra,
});

const option = (id: string, label: string) => ({ id, label, hidden: false });

const builtinField = (key: string, label: string, required: boolean) => ({
  key,
  label,
  required,
  maxLength: null,
  unique: false,
  editable: [],
});

const catalogs: FacilityImportCatalogs = {
  officers: [{ id: 'u1', username: 'canbo1' }],
  industries: [{ id: 'i1', name: 'Nhà trọ', field: 'Lưu trú' }],
  wards: ['Dĩ An'],
  builtinFields: [
    builtinField('name', 'Tên cơ sở', true),
    builtinField('streetName', 'Tên đường', false),
    builtinField('industryId', 'Ngành nghề', true),
  ],
  columns: [
    column('owner', 'Tổ chức/Cá nhân', 'SELECT', {
      required: true,
      options: [option('o1', 'Tổ chức')],
    }),
    column('appendix', 'Phụ lục khác', 'MULTI_DROPLIST', {
      options: [option('a1', 'Phụ lục I'), option('a2', 'Phụ lục III')],
    }),
    column('floors', 'Số tầng', 'INTEGER', {
      required: true,
      rules: { min: 0 },
    }),
    column('area', 'Tổng diện tích (m²)', 'NUMBER'),
    column('installed', 'Đã lắp đặt thiết bị truyền tin', 'BOOLEAN'),
    column('location', 'Tọa độ cơ sở', 'LOCATION'),
  ],
  existingPc07Codes: ['OLD-1'],
  existingCommandCenterCodes: ['999'],
  existingCustomValues: [],
};

const header = [
  'Tên cơ sở *',
  'Mã hồ sơ PC07 *',
  'Mã trung tâm chỉ huy (13 số) *',
  'Tên đường *',
  'Khu phố *',
  'Phường *',
  'Lĩnh vực hoạt động *',
  'Ngành nghề hoạt động *',
  'Tổ chức/Cá nhân *',
  'Phụ lục khác',
  'Số tầng *',
  'Tổng diện tích (m²) *',
  'Đã lắp đặt thiết bị truyền tin?',
  'Tọa độ cơ sở',
  'Tên đăng nhập cán bộ *',
];

const row = (changes: Record<number, ImportCell> = {}) =>
  Object.assign(
    [
      ' Cơ sở A ',
      'PC-1',
      '001',
      '',
      'KP 1',
      'dĩ an',
      'Lưu trú',
      'Nhà trọ',
      'tổ chức',
      'Phụ lục I; Phụ lục III',
      3,
      '1.234,5',
      'Không',
      '',
      'CanBo1',
    ] as ImportCell[],
    changes,
  );

describe('parseFacilityImport', () => {
  it('maps a row to a facility with its own officer', () => {
    const result = parseFacilityImport([header, row()], catalogs);

    expect(result.errors).toEqual([]);
    expect(result.items).toEqual([
      {
        name: 'Cơ sở A',
        pc07RecordCode: 'PC-1',
        commandCenter: { code: '001' },
        streetName: null,
        neighborhood: 'KP 1',
        ward: 'Dĩ An',
        industryId: 'i1',
        accountId: 'u1',
        customValues: {
          owner: 'o1',
          appendix: ['a1', 'a2'],
          floors: 3,
          area: 1234.5,
          installed: false,
        },
      },
    ]);
  });

  it('reports every problem of a row with its Excel row number', () => {
    const { items, errors } = parseFacilityImport(
      [
        header,
        row(),
        row({
          0: '',
          5: 'Đâu đó',
          7: 'Khác',
          8: 'Ai',
          10: -1,
          11: 'rộng',
          14: 'ai-do',
        }),
      ],
      catalogs,
    );

    expect(items).toHaveLength(1);
    expect(errors.map((error) => error.row)).toEqual(Array(9).fill(3));
    expect(errors.map((error) => error.message)).toEqual([
      'Tên đăng nhập "ai-do" không phải cán bộ kiểm tra đang hoạt động',
      'Không tìm thấy ngành nghề trong lĩnh vực',
      'Phường không có trong danh mục',
      'Thiếu giá trị cột "Tên cơ sở"',
      'Mã hồ sơ PC07 bị trùng trong tệp',
      'Mã trung tâm chỉ huy bị trùng trong tệp',
      'Lựa chọn không hợp lệ ở cột "Tổ chức/Cá nhân"',
      'Không phải là số ở cột "Tổng diện tích (m²)"',
      'Giá trị không hợp lệ ở cột "Số tầng"',
    ]);
  });

  it('rejects codes already stored and missing required values', () => {
    const { errors } = parseFacilityImport(
      [header, row({ 1: 'old-1', 2: '999', 10: '' })],
      catalogs,
    );

    expect(errors.map((error) => error.message)).toEqual([
      'Mã hồ sơ PC07 đã có trong cơ sở dữ liệu',
      'Mã trung tâm chỉ huy đã có trong cơ sở dữ liệu',
      'Thiếu giá trị cột "Số tầng"',
    ]);
  });

  it('rejects a column with data that matches nothing', () => {
    const { errors } = parseFacilityImport(
      [
        [...header, 'Cột lạ'],
        [...row(), 'x'],
      ],
      catalogs,
    );

    expect(errors).toEqual([
      {
        row: 1,
        message: 'Cột "Cột lạ" có dữ liệu nhưng không khớp cột cơ sở nào',
      },
    ]);
  });

  it('groups errors and limits the listed rows', () => {
    expect(
      summarizeImportErrors(
        [2, 3, 4].map((line) => ({ row: line, message: 'Lỗi' })),
        2,
      ),
    ).toEqual(['- Lỗi: 3 lỗi, dòng 2, 3, ... còn 1 dòng']);
  });
});

describe('facility import updates', () => {
  const stored = (changes: Partial<CurrentFacility> = {}): CurrentFacility => {
    const [item] = parseFacilityImport([header, row()], catalogs).items;
    return {
      id: 'f1',
      name: item.name,
      pc07RecordCode: item.pc07RecordCode,
      commandCenterCode: item.commandCenter.code,
      streetName: item.streetName,
      neighborhood: item.neighborhood,
      ward: item.ward,
      industryId: item.industryId,
      customValues: Object.fromEntries(
        Object.entries(item.customValues).filter(
          ([, value]) => value !== false && value != null,
        ),
      ),
      histories: [
        {
          batchId: 'b1',
          accountId: 'u0',
          username: 'canbo0',
          createdAt: new Date('2026-01-01'),
        },
        {
          batchId: 'b1',
          accountId: 'u1',
          username: 'canbo1',
          createdAt: new Date('2026-02-01'),
        },
      ],
      ...changes,
    };
  };

  const run = (facility: CurrentFacility, cells = row()) => {
    const parsed = parseFacilityImport([header, cells], {
      ...catalogs,
      existingPc07Codes: [facility.pc07RecordCode, 'OLD-1'],
      existingCommandCenterCodes: [facility.commandCenterCode ?? '', '999'],
      currentFacilities: [facility],
    });
    return {
      parsed,
      plan: planFacilityUpdates(parsed.matches, catalogs.columns, 'b1'),
    };
  };

  it('matches a stored code without reporting its own values as taken', () => {
    const { parsed, plan } = run(stored());

    expect(parsed.errors).toEqual([]);
    expect(parsed.items).toEqual([]);
    expect(plan).toMatchObject({ updates: [], unchanged: 1, errors: [] });
  });

  it('ignores spacing, empty forms, list order and numeric text', () => {
    const facility = stored();
    const { plan } = run({
      ...facility,
      name: ` ${facility.name} `,
      customValues: {
        ...facility.customValues,
        floors: String(facility.customValues.floors),
      },
    });

    expect(plan).toMatchObject({ updates: [], unchanged: 1 });
  });

  it('sends only the fields that differ', () => {
    const facility = stored();
    const { plan } = run({
      ...facility,
      industryId: 'i0',
      customValues: { ...facility.customValues, floors: 99 },
    });

    expect(plan.updates).toHaveLength(1);
    expect(plan.updates[0].changes).toEqual({
      industryId: 'i1',
      customValues: { floors: facility.customValues.floors },
    });
    expect(plan.updates[0].fields.map(({ label }) => label)).toEqual([
      'Ngành nghề',
      'Số tầng',
    ]);
  });

  it('keeps the stored value when the cell is blank', () => {
    const { plan } = run(stored(), row({ 9: '' }));

    expect(plan).toMatchObject({ updates: [], unchanged: 1 });
    expect(plan.keptBlanks.get('Phụ lục khác')).toBe(1);
  });

  it('rejects a different officer', () => {
    const facility = stored();
    const { plan } = run({
      ...facility,
      histories: facility.histories.slice(0, 1),
    });

    expect(plan.updates).toEqual([]);
    expect(plan.errors).toMatchObject([{ row: 2 }]);
  });

  it('rejects a facility outside the open batch', () => {
    const { plan } = run(stored({ histories: [] }));

    expect(plan.errors).toMatchObject([
      { message: 'Cơ sở không thuộc đợt đang mở' },
    ]);
  });

  it('still rejects codes of other facilities and repeats in the file', () => {
    const facility = stored();
    const parsed = parseFacilityImport([header, row({ 2: '999' }), row()], {
      ...catalogs,
      existingPc07Codes: [facility.pc07RecordCode],
      existingCommandCenterCodes: [facility.commandCenterCode, '999'],
      currentFacilities: [facility],
    });

    expect(parsed.errors.map(({ message }) => message)).toEqual([
      'Mã trung tâm chỉ huy đã có trong cơ sở dữ liệu',
      'Mã hồ sơ PC07 bị trùng trong tệp',
    ]);
  });
});
