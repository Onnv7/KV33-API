import { mergeCustomValues } from '../../table-column/domain/merge-custom-values';
import type { TableColumn } from '../../table-column/domain/table-column';
import { reportCustomChanges } from './report-custom-values';

const insurance: TableColumn = {
  id: 'insurance-id',
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  linkedRole: null,
  role: 'insurance',
  label: 'Đã mua bảo hiểm',
  type: 'BOOLEAN',
  required: false,
  rules: {},
  options: [],
  hidden: false,
  locked: false,
  fields: [],
};

it('clears existing and submitted insurance when insurance is not required', () => {
  const current = { [insurance.id]: true };
  for (const changes of [{}, { [insurance.id]: true }]) {
    expect(
      mergeCustomValues(
        [insurance],
        current,
        reportCustomChanges([insurance], false, changes),
      ),
    ).toBeNull();
  }
  expect(current).toEqual({ [insurance.id]: true });
});

it('keeps insurance when it is required', () => {
  const changes = { [insurance.id]: true };
  expect(reportCustomChanges([insurance], true, changes)).toBe(changes);
});

it.each([
  { columns: [] },
  { columns: [{ ...insurance, hidden: true }] },
  { columns: [{ ...insurance, type: 'TEXT' as const }] },
  { columns: [{ ...insurance, role: null }] },
])('does not apply the insurance rule to other columns: %j', ({ columns }) => {
  const changes = { [insurance.id]: true };
  expect(reportCustomChanges(columns, false, changes)).toBe(changes);
});

it('keeps invalid change sets invalid when insurance is not required', () => {
  const changes = [] as unknown as Record<string, never>;
  expect(() =>
    mergeCustomValues(
      [insurance],
      null,
      reportCustomChanges([insurance], false, changes),
    ),
  ).toThrow();
});
