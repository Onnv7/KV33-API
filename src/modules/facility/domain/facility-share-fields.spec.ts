import { FacilityRecordStatus } from '../../../shared/domain/enums';
import { defaultColumns } from '../../table-column/domain/builtin-columns';
import type {
  ColumnType,
  CustomValue,
  TableColumn,
} from '../../table-column/domain/table-column';
import {
  facilityShareFields,
  type SharedFacility,
} from './facility-share-fields';

function custom(
  id: string,
  type: ColumnType,
  extra: Partial<TableColumn> = {},
): TableColumn {
  return {
    ...defaultColumns('facility')[0],
    id,
    label: id,
    builtin: false,
    locked: false,
    fields: [],
    type,
    options: [
      { id: 'a', label: 'Một', hidden: false },
      { id: 'b', label: 'Hai', hidden: true },
    ],
    ...extra,
  };
}

const facility: SharedFacility = {
  name: 'Cơ sở A',
  pc07RecordCode: 'PC07-1',
  commandCenter: { code: null },
  streetName: '1 Lê Lợi',
  neighborhood: null,
  ward: 'Bến Nghé',
  industry: { name: 'Chợ', field: { name: 'Thương mại' } },
  managementHistoryList: [
    {
      batch: { id: 'older' },
      account: { profile: { firstName: 'Người', lastName: 'Cũ' } },
      facilityRecordStatus: FacilityRecordStatus.ENDED,
    },
    {
      batch: { id: 'batch' },
      account: { profile: { firstName: 'Lê', lastName: 'An' } },
      facilityRecordStatus: FacilityRecordStatus.ACTIVE,
    },
  ],
};

it('lists built-in columns in layout order and ends with the field', () => {
  expect(
    facilityShareFields(defaultColumns('facility'), facility, 'batch'),
  ).toEqual([
    { label: 'Tên cơ sở', value: 'Cơ sở A' },
    { label: 'Trạng thái hồ sơ', value: 'Đang hiệu lực' },
    { label: 'Mã PC07', value: 'PC07-1' },
    { label: 'Mã Trung tâm chỉ huy', value: '—' },
    { label: 'Số nhà, đường', value: '1 Lê Lợi' },
    { label: 'Khu phố', value: '—' },
    { label: 'Phường', value: 'Bến Nghé' },
    { label: 'Lĩnh vực', value: 'Thương mại' },
    { label: 'Ngành nghề', value: 'Chợ' },
    { label: 'Cán bộ quản lý', value: 'Lê An' },
  ]);
});

it('shows a dash for every empty built-in value', () => {
  const empty: SharedFacility = {
    name: 'B',
    industry: null,
    managementHistoryList: [],
  };
  expect(
    facilityShareFields(defaultColumns('facility'), empty, 'batch').map(
      ({ value }) => value,
    ),
  ).toEqual(['B', 'Không xác định', '—', '—', '—', '—', '—', '—', '—', '—']);
});

it('follows layout order and labels and includes hidden columns', () => {
  const [name, status] = defaultColumns('facility');
  expect(
    facilityShareFields(
      [
        { ...status, hidden: true },
        custom('Ghi chú', 'TEXT', { hidden: true }),
        custom('Số tầng', 'INTEGER'),
        { ...name, label: 'Tên' },
      ],
      { ...facility, customValues: { 'Ghi chú': 'Gần chợ', 'Số tầng': 3 } },
      'batch',
    ),
  ).toEqual([
    { label: 'Trạng thái hồ sơ', value: 'Đang hiệu lực' },
    { label: 'Ghi chú', value: 'Gần chợ' },
    { label: 'Số tầng', value: '3' },
    { label: 'Tên', value: 'Cơ sở A' },
    { label: 'Lĩnh vực', value: 'Thương mại' },
  ]);
});

it.each<[ColumnType, CustomValue | undefined, string]>([
  ['TEXT', 'abc', 'abc'],
  ['TEXT', undefined, '—'],
  ['INTEGER', 1234, '1234'],
  ['INTEGER', 12345, '12.345'],
  ['NUMBER', 1234.5, '1.234,5'],
  ['MONEY', 1500000, '1.500.000 đ'],
  ['PERCENT', 12.5, '12,5%'],
  ['DATE', '2026-12-09', '09/12/2026'],
  ['DATETIME', '2026-12-09T08:30', '09/12/2026 08:30'],
  ['BOOLEAN', true, 'Có'],
  ['BOOLEAN', false, 'Không'],
  ['BOOLEAN', undefined, 'Không'],
  ['SELECT', 'b', 'Hai'],
  ['ENUM', 'missing', '—'],
  ['MULTI_SELECT', ['a', 'missing', 'b'], 'Một, Hai'],
  ['MULTI_DROPLIST', [], '—'],
])('formats %s value %p like the list', (type, value, expected) => {
  const [field] = facilityShareFields(
    [custom('c', type)],
    {
      ...facility,
      customValues: value === undefined ? null : { c: value },
    },
    'batch',
  );
  expect(field).toEqual({ label: 'c', value: expected });
});
