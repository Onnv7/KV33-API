import type { TableColumn } from '../../table-column/domain/table-column';
import { mergeCustomValues } from '../../table-column/domain/merge-custom-values';
import { FacilityError } from './facility-error';
import {
  classificationRules,
  facilityClassification,
} from './facility-classification';

export function classificationColumns(): TableColumn[] {
  const base: TableColumn = {
    id: 'appendix',
    builtin: false,
    color: null,
    groupId: null,
    role: 'appendix',
    linkedRole: null,
    label: 'Classification',
    type: 'MULTI_DROPLIST',
    required: false,
    hidden: false,
    locked: false,
    fields: [],
    rules: {},
    options: [
      'APPENDIX_2_GROUP_1',
      'APPENDIX_2_GROUP_2',
      'APPENDIX_3',
      'APPENDIX_7',
    ].map((id) => ({ id, label: id, hidden: false })),
  };
  return [
    base,
    {
      ...base,
      id: 'approval',
      role: 'approval',
      type: 'SELECT',
      options: [
        { id: 'APPROVED_AND_ACCEPTED', label: 'Approved', hidden: false },
      ],
    },
  ];
}

it('rejects conflicting groups after merging a partial update', () => {
  const columns = classificationColumns();
  const merged = mergeCustomValues(
    columns,
    { appendix: ['APPENDIX_2_GROUP_1'] },
    { appendix: ['APPENDIX_2_GROUP_1', 'APPENDIX_2_GROUP_2'] },
  );
  expect(() => facilityClassification(columns, merged)).toThrow(
    new FacilityError('invalid-data'),
  );
});

it('drops current approval when the merged appendix changes and keeps unrelated values', () => {
  const columns = classificationColumns();
  const merged = mergeCustomValues(
    columns,
    { appendix: ['APPENDIX_3'], approval: 'APPROVED_AND_ACCEPTED', other: 3 },
    { appendix: ['APPENDIX_7'] },
  );
  expect(facilityClassification(columns, merged)).toEqual({
    appendix: ['APPENDIX_7'],
    other: 3,
  });
  expect(
    facilityClassification(columns, { approval: 'APPROVED_AND_ACCEPTED' }),
  ).toBeNull();
});

it('keeps approval with appendix 3 and does not impose an owner rule', () => {
  const values = {
    appendix: ['APPENDIX_3'],
    approval: 'APPROVED_AND_ACCEPTED',
    owner: 'INDIVIDUAL',
  };
  expect(facilityClassification(classificationColumns(), values)).toEqual(
    values,
  );
});

it.each([
  'missing',
  'hidden',
  'type',
  'role',
  'option-missing',
  'option-hidden',
])('keeps approval when the appendix rule is unavailable: %s', (condition) => {
  let columns = classificationColumns();
  const column = columns[0];
  if (condition === 'missing') columns = columns.slice(1);
  if (condition === 'hidden') column.hidden = true;
  if (condition === 'type') column.type = 'MULTI_SELECT';
  if (condition === 'role') column.role = null;
  if (condition === 'option-missing')
    column.options = column.options.filter(({ id }) => id !== 'APPENDIX_3');
  if (condition === 'option-hidden')
    column.options.find(({ id }) => id === 'APPENDIX_3').hidden = true;
  const values = {
    approval: 'APPROVED_AND_ACCEPTED',
    appendix: ['APPENDIX_7'],
  };
  expect(facilityClassification(columns, values)).toEqual(values);
});

it.each(['hidden', 'type', 'role'])(
  'keeps approval when its own column is unavailable: %s',
  (condition) => {
    const columns = classificationColumns();
    const column = columns[1];
    if (condition === 'hidden') column.hidden = true;
    if (condition === 'type') column.type = 'ENUM';
    if (condition === 'role') column.role = null;
    const values = { approval: 'APPROVED_AND_ACCEPTED' };
    expect(facilityClassification(columns, values)).toEqual(values);
  },
);

it.each([
  'missing',
  'hidden',
  'type',
  'role',
  'option-missing',
  'option-hidden',
])(
  'does not enforce group exclusion when the rule is unavailable: %s',
  (condition) => {
    let columns = classificationColumns();
    const column = columns[0];
    if (condition === 'missing') columns = [];
    if (condition === 'hidden') column.hidden = true;
    if (condition === 'type') column.type = 'MULTI_SELECT';
    if (condition === 'role') column.role = null;
    if (condition === 'option-missing')
      column.options = column.options.filter(
        ({ id }) => id !== 'APPENDIX_2_GROUP_1',
      );
    if (condition === 'option-hidden') column.options[0].hidden = true;
    const values = { appendix: ['APPENDIX_2_GROUP_1', 'APPENDIX_2_GROUP_2'] };
    expect(facilityClassification(columns, values)).toEqual(values);
  },
);

it('drops an approval whose option was hidden once appendix 3 is removed', () => {
  const columns = classificationColumns();
  columns[1].options[0].hidden = true;
  expect(
    facilityClassification(columns, {
      appendix: ['APPENDIX_7'],
      approval: 'APPROVED_AND_ACCEPTED',
    }),
  ).toEqual({ appendix: ['APPENDIX_7'] });
});

it('requires a mandatory approval only for appendix 3', () => {
  const columns = classificationColumns();
  columns[1].required = true;
  const merge = (appendix: string[]) =>
    mergeCustomValues(columns, null, { appendix }, (column, values) =>
      classificationRules.isOptional(columns, column, values),
    );
  expect(merge(['APPENDIX_7'])).toEqual({ appendix: ['APPENDIX_7'] });
  expect(() => merge(['APPENDIX_3'])).toThrow();
});
