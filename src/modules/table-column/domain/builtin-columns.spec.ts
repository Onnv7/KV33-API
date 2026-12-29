import {
  builtinFields,
  defaultColumns,
  normalizeBuiltinValues,
  updateBuiltinFields,
} from './builtin-columns';

it('describes only the editable facility fields with their existing defaults', () => {
  const fields = defaultColumns('facility').flatMap((column) => column.fields);
  expect(fields.map(({ key }) => key)).toEqual([
    'name',
    'pc07RecordCode',
    'commandCenterCode',
    'streetName',
    'neighborhood',
    'ward',
    'industryId',
  ]);
  expect(fields.every(({ required }) => required)).toBe(true);
  expect(fields.filter(({ unique }) => unique).map(({ key }) => key)).toEqual([
    'pc07RecordCode',
    'commandCenterCode',
  ]);
  expect(fields[0]).toMatchObject({
    label: 'Tên cơ sở',
    editable: ['maxLength'],
    maxLength: 255,
  });
  expect(
    fields
      .slice(-2)
      .map(({ maxLength, editable }) => ({ maxLength, editable })),
  ).toEqual([
    { maxLength: null, editable: ['required'] },
    { maxLength: null, editable: ['required'] },
  ]);
  for (const table of ['report', 'penalty'] as const) {
    expect(
      defaultColumns(table).every(({ fields }) => fields.length === 0),
    ).toBe(true);
  }
});

it.each([
  null,
  {},
  [null],
  [{ key: 'unknown', required: false }],
  [{ key: 'pc07RecordCode', unique: false }],
  [{ key: 'pc07RecordCode', required: null }],
  [{ key: 'pc07RecordCode', required: 1 }],
  [{ key: 'pc07RecordCode', maxLength: '10' }],
  [{ key: 'pc07RecordCode', maxLength: 0 }],
  [{ key: 'pc07RecordCode', maxLength: 256 }],
  [{ key: 'pc07RecordCode', maxLength: 1.5 }],
  [{ key: 'pc07RecordCode' }, { key: 'pc07RecordCode' }],
])('rejects invalid field changes %j', (input) => {
  expect(() =>
    updateBuiltinFields('facility', 'pc07Code', {}, input as never),
  ).toThrow('invalid');
});

it('rejects fixed required and unsupported constraints', () => {
  expect(() =>
    updateBuiltinFields('facility', 'name', {}, [
      { key: 'name', required: true },
    ]),
  ).toThrow('invalid');
  expect(() =>
    updateBuiltinFields('facility', 'ward', {}, [
      { key: 'ward', maxLength: 10 },
    ]),
  ).toThrow('invalid');
  expect(() => updateBuiltinFields('report', 'facility', {}, [])).toThrow(
    'invalid',
  );
});

it('merges patches and resets a length limit to its default with null', () => {
  const rules = updateBuiltinFields('facility', 'pc07Code', {}, [
    { key: 'pc07RecordCode', required: false, maxLength: 10 },
  ]);
  const updated = updateBuiltinFields('facility', 'pc07Code', rules, [
    { key: 'pc07RecordCode', maxLength: null },
  ]);
  expect(updated).toEqual({
    fields: {
      pc07RecordCode: { required: false },
    },
  });
  expect(builtinFields('facility', 'pc07Code', updated)[0]).toMatchObject({
    required: false,
    unique: true,
    maxLength: 255,
  });
});

it('trims values, treats whitespace as missing and measures Unicode characters', () => {
  const fields = builtinFields('facility', 'name', {
    fields: { name: { maxLength: 1 } },
  });
  expect(normalizeBuiltinValues(fields, { name: ' 😀 ' })).toEqual({
    name: '😀',
  });
  expect(() => normalizeBuiltinValues(fields, { name: 'ab' })).toThrow(
    'invalid-value',
  );
  expect(() => normalizeBuiltinValues(fields, { name: '  ' })).toThrow(
    'required-value',
  );
  expect(() => normalizeBuiltinValues(fields, { name: 12 })).toThrow(
    'invalid-value',
  );
});

it('lists facility built-ins in the intended order', () => {
  expect(defaultColumns('facility').map(({ id }) => id)).toEqual([
    'name',
    'facilityRecordStatus',
    'pc07Code',
    'commandCenterCode',
    'streetName',
    'neighborhood',
    'ward',
    'field',
    'industry',
    'managementOfficer',
  ]);
});
