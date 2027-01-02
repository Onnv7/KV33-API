import type { TableColumn } from '../../table-column/domain/table-column';
import { reportedFacility } from './facility-report-snapshot';

const row = {
  facilityId: 'f1',
  name: 'Tên mới',
  address: '2 Lê Lợi',
  ward: 'Phường B',
  pc07RecordCode: 'NEW',
  facilityValues: { status: 'INACTIVE' },
};

const same = {
  name: 'Tên mới',
  address: '2 Lê Lợi',
  ward: 'Phường B',
  pc07RecordCode: 'NEW',
  values: {},
};

const status = {
  id: 'status',
  label: 'Trạng thái',
  type: 'SELECT',
  sourceKey: null,
  options: [
    { id: 'ACTIVE', label: 'Đang hoạt động', hidden: false },
    { id: 'INACTIVE', label: 'Ngưng hoạt động', hidden: false },
  ],
} as unknown as TableColumn;

describe('reportedFacility', () => {
  it('uses the live facility when the report has no snapshot', () => {
    const { facility } = reportedFacility(
      { ...row, facilitySnapshot: null },
      [],
    );
    expect(facility).toEqual({
      id: 'f1',
      name: 'Tên mới',
      address: '2 Lê Lợi',
      ward: 'Phường B',
      pc07RecordCode: 'NEW',
    });
  });

  it('keeps the reported facility and lists what changed since', () => {
    const snapshot = {
      name: 'Tên cũ',
      address: '1 Lê Lợi',
      ward: 'Phường A',
      pc07RecordCode: 'OLD',
      values: { ward: 'Phường A' },
    };
    const { facility } = reportedFacility(
      { ...row, facilitySnapshot: JSON.stringify(snapshot) },
      [],
    );
    expect(facility).toEqual({
      id: 'f1',
      name: 'Tên cũ',
      address: '1 Lê Lợi',
      ward: 'Phường A',
      pc07RecordCode: 'OLD',
      changes: [
        { label: 'Tên cơ sở', reported: 'Tên cũ', current: 'Tên mới' },
        { label: 'Địa chỉ', reported: '1 Lê Lợi', current: '2 Lê Lợi' },
        { label: 'Mã hồ sơ PC07', reported: 'OLD', current: 'NEW' },
      ],
    });
  });

  it('omits changes when nothing changed', () => {
    const { facility } = reportedFacility(
      { ...row, facilityValues: {}, facilitySnapshot: same },
      [status],
    );
    expect(facility).not.toHaveProperty('changes');
  });

  it('compares facility columns by their displayed text', () => {
    const { facility } = reportedFacility(
      {
        ...row,
        facilitySnapshot: { ...same, values: { status: 'ACTIVE' } },
      },
      [status],
    );
    expect(facility.changes).toEqual([
      {
        label: 'Trạng thái',
        reported: 'Đang hoạt động',
        current: 'Ngưng hoạt động',
      },
    ]);
  });
});
