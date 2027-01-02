import { reportAppendix2 } from './facility-status';
import type { TableColumn } from './table-column';

const column = {
  id: 'group',
  role: 'appendix2',
  type: 'SELECT',
  options: [
    { id: 'G1', label: 'Nhóm 1', hidden: false },
    { id: 'G2', label: 'Nhóm 2', hidden: false },
  ],
} as unknown as TableColumn;

it('keeps the recorded group, else takes the facility value', () => {
  expect(reportAppendix2(column, undefined, 'G1', 'G2')).toBe('G1');
  expect(reportAppendix2(column, undefined, null, 'G2')).toBe('G2');
  expect(reportAppendix2(column, undefined, null, 'OLD')).toBeNull();
});

it('accepts a chosen option or clearing, and rejects unknown ids', () => {
  expect(reportAppendix2(column, 'G2', 'G1', 'G1')).toBe('G2');
  expect(reportAppendix2(column, null, 'G1', 'G1')).toBeNull();
  expect(reportAppendix2(column, 'X', null, 'G1')).toBeUndefined();
  expect(reportAppendix2(undefined, 'G2', 'G1', 'G1')).toBe('G1');
});
