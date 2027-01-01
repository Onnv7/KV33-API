import {
  buildBreakdown,
  choiceOptions,
  statisticsSources,
  summarizeFacilityStatistics,
} from './facility-statistics';
import { FacilityRecordStatus } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';

function column(overrides: Partial<TableColumn>): TableColumn {
  return {
    id: 'column',
    label: 'Choice',
    role: null,
    linkedRole: null,
    builtin: false,
    sourceKey: null,
    color: null,
    groupId: null,
    type: 'SELECT',
    hidden: false,
    locked: false,
    fields: [],
    required: false,
    rules: {},
    options: [],
    ...overrides,
  };
}

it('preserves total counts and passes column breakdowns through', () => {
  const columns = [
    { id: 'column', label: 'Choice', rows: [{ name: 'Chưa nhập', count: 2 }] },
  ];
  expect(
    summarizeFacilityStatistics({
      totalFacilities: { total: '3' },
      facilityStatusCounts: [
        { facilityRecordStatus: FacilityRecordStatus.NEW, count: '3' },
      ],
      columns,
    }),
  ).toEqual({
    totalFacilities: { total: 3, active: 0, new: 3, ended: 0 },
    columns,
  });
});

describe('statisticsSources', () => {
  it('keeps every visible choice column in position order, whatever its role', () => {
    const columns = [
      column({ id: 'name', builtin: true, type: null }),
      column({ id: 'ward', builtin: true, type: null }),
      column({ id: 'select', type: 'SELECT', role: 'approval' }),
      column({ id: 'enum', type: 'ENUM' }),
      column({ id: 'text', type: 'TEXT' }),
      column({ id: 'managementOfficer', builtin: true, type: null }),
      column({ id: 'drop', type: 'MULTI_DROPLIST' }),
      column({ id: 'multi', type: 'MULTI_SELECT', role: 'appendix' }),
      column({ id: 'bool', type: 'BOOLEAN' }),
      column({ id: 'industry', builtin: true, type: null }),
    ];
    expect(
      statisticsSources(columns).map(({ kind, column }) => [kind, column.id]),
    ).toEqual([
      ['ward', 'ward'],
      ['choice', 'select'],
      ['choice', 'enum'],
      ['officer', 'managementOfficer'],
      ['choice', 'drop'],
      ['choice', 'multi'],
      ['choice', 'bool'],
    ]);
  });

  it('splits the appendix column and scopes approval to Phụ lục III', () => {
    const appendix = column({
      id: 'appendix',
      type: 'MULTI_DROPLIST',
      role: 'appendix',
      options: [
        { id: 'APPENDIX_3', label: 'Phụ lục III', hidden: false },
        { id: 'APPENDIX_7', label: 'Phụ lục VII', hidden: false },
      ],
    });
    const approval = column({
      id: 'approval',
      type: 'SELECT',
      role: 'approval',
    });
    expect(
      statisticsSources([appendix, approval]).map(({ kind, column }) => [
        kind,
        column.id,
      ]),
    ).toEqual([
      ['appendix', 'appendix'],
      ['approval', 'approval'],
    ]);
  });

  it('skips hidden columns and columns backed by a facility source key', () => {
    expect(
      statisticsSources([
        column({ id: 'hidden', hidden: true }),
        column({ id: 'ward', builtin: true, type: null, hidden: true }),
        column({ id: 'sourced', sourceKey: 'ward' }),
      ]),
    ).toEqual([]);
  });
});

describe('choiceOptions', () => {
  it('uses Có and Không for boolean columns', () => {
    expect(choiceOptions(column({ type: 'BOOLEAN' }))).toEqual([
      { id: 'true', label: 'Có' },
      { id: 'false', label: 'Không' },
    ]);
  });

  it('uses the column options otherwise', () => {
    const options = [{ id: 'a', label: 'A', hidden: false }];
    expect(choiceOptions(column({ options }))).toBe(options);
  });
});

describe('buildBreakdown', () => {
  const target = { id: 'ward', label: 'Phường' };

  it('lists options in order with counts and appends Chưa nhập', () => {
    expect(
      buildBreakdown(
        target,
        [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
        [
          { id: 'b', count: '2' },
          { id: null, count: 3 },
          { id: '  ', count: '1' },
        ],
      ),
    ).toEqual({
      id: 'ward',
      label: 'Phường',
      rows: [
        { name: 'A', count: 0 },
        { name: 'B', count: 2 },
        { name: 'Chưa nhập', count: 4 },
      ],
    });
  });

  it('omits Chưa nhập when every facility has a value', () => {
    expect(
      buildBreakdown(
        target,
        [{ id: 'a', label: 'A' }],
        [
          { id: 'a', count: 5 },
          { id: null, count: 0 },
        ],
      ).rows,
    ).toEqual([{ name: 'A', count: 5 }]);
  });

  it('shows hidden options only when they have facilities', () => {
    expect(
      buildBreakdown(
        target,
        [
          { id: 'old', label: 'Old', hidden: true },
          { id: 'gone', label: 'Gone', hidden: true },
          { id: 'new', label: 'New' },
        ],
        [{ id: 'old', count: 1 }],
      ).rows,
    ).toEqual([
      { name: 'Old', count: 1 },
      { name: 'New', count: 0 },
    ]);
  });

  it('keeps stored values missing from the list under their own name', () => {
    expect(
      buildBreakdown(
        target,
        [{ id: 'a', label: 'A' }],
        [
          { id: 'Legacy', count: 2 },
          { id: 'Empty', count: 0 },
        ],
      ).rows,
    ).toEqual([
      { name: 'A', count: 0 },
      { name: 'Legacy', count: 2 },
    ]);
  });
});
