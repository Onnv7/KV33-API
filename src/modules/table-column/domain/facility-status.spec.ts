import {
  facilityStatusColumn,
  recordedFacilityStatus,
} from './facility-status';
import type { TableColumn } from './table-column';

const column: TableColumn = {
  id: 'status',
  role: 'facilityStatus',
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  label: 'Status',
  type: 'SELECT',
  required: true,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: [{ id: 'old', label: 'Renamed', hidden: true }],
};

it('resolves recorded values using current labels, including hidden options', () => {
  expect(recordedFacilityStatus([column], 'old')).toEqual({
    id: 'old',
    label: 'Renamed',
  });
  expect(recordedFacilityStatus([column], 'removed')).toBeNull();
  expect(recordedFacilityStatus([column], null)).toBeNull();
  expect(recordedFacilityStatus([column], undefined)).toBeNull();
});

it.each([
  [],
  [{ ...column, hidden: true }],
  [{ ...column, type: 'TEXT' as const }],
  [{ ...column, role: null }],
  [{ ...column, builtin: true }],
])(
  'disables the feature without its visible SELECT role: %j',
  (...columns: TableColumn[]) => {
    expect(facilityStatusColumn(columns)).toBeUndefined();
    expect(recordedFacilityStatus(columns, 'old')).toBeNull();
  },
);
