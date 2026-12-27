jest.mock('./apply-builtin-fields', () => ({
  facilityFields: jest.fn(),
  applyBuiltinFields: jest.fn(),
}));
import type { Facility, NewFacility } from '../application/facility-port';
import { TypeOrmFacilityStore } from './typeorm-facility-store';
import type { CustomValues } from '../../table-column/domain/table-column';

function setup(current: CustomValues | null = null) {
  const rows = [
    {
      id: 'year',
      label: 'Năm thành lập',
      type: 'INTEGER',
      required: true,
      rules: null,
      options: null,
      hidden: false,
    },
    {
      id: 'declared',
      label: 'Đã khai báo CSDL trung tâm chỉ huy?',
      type: 'BOOLEAN',
      required: false,
      rules: null,
      options: null,
      hidden: false,
    },
  ];
  const builder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
  };
  const manager = {
    getRepository: () => ({
      findOneOrFail: jest.fn().mockResolvedValue({}),
      createQueryBuilder: () => builder,
    }),
    findOneOrFail: jest.fn().mockResolvedValue({ customValues: current }),
    save: jest.fn((_entity: unknown, value: unknown) => Promise.resolve(value)),
  };
  const transaction = jest.fn((run: (manager: object) => unknown) =>
    run(manager),
  );
  const store = new TypeOrmFacilityStore(
    { manager: { transaction } } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { store, manager, transaction, rows };
}

it.each(['single', 'list', 'update'])(
  'checks required columns when customValues is missing on %s',
  async (operation) => {
    const { store, manager, transaction } = setup();
    const facility = { id: 'facility-1' } as Facility;
    const save =
      operation === 'single'
        ? store.saveCreated({} as NewFacility)
        : operation === 'list'
          ? store.saveList([{} as NewFacility])
          : store.save(facility);
    await expect(save).rejects.toMatchObject({
      reason: 'required-value',
      label: 'Năm thành lập',
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(manager.save).not.toHaveBeenCalled();
  },
);

it('keeps existing required values when update customValues is omitted', async () => {
  const { store, manager } = setup({ year: 2020 });
  await store.save({ id: 'facility-1' } as Facility);
  expect(manager.save).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ customValues: { year: 2020 } }),
  );
});

it('stores numbers and only true booleans on create', async () => {
  const { store, manager } = setup();
  await store.saveCreated({} as NewFacility, { year: 2020, declared: false });
  await store.saveCreated({} as NewFacility, { year: 2021, declared: true });
  expect(manager.save.mock.calls.map(([, value]) => value)).toEqual([
    { customValues: { year: 2020 } },
    { customValues: { year: 2021, declared: true } },
  ]);
});

it('applies values to every list item in one transaction', async () => {
  const { store, manager, transaction } = setup();
  await store.saveList(
    [{} as NewFacility, {} as NewFacility],
    [{ year: 2020 }, { year: 2021 }],
  );
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(manager.save.mock.calls.map(([, value]) => value)).toEqual([
    { customValues: { year: 2020 } },
    { customValues: { year: 2021 } },
  ]);
});

it('clears a stored boolean when false is submitted', async () => {
  const { store, manager } = setup({ year: 2020, declared: true });
  await store.save({ id: 'facility-1' } as Facility, { declared: false });
  expect(manager.save).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ customValues: { year: 2020 } }),
  );
});

function withClassification(current: CustomValues | null = null) {
  const result = setup(current);
  result.rows.push(
    {
      id: 'appendix',
      label: 'Classification',
      type: 'MULTI_DROPLIST',
      required: true,
      rules: null,
      hidden: false,
      options: ['APPENDIX_2_GROUP_1', 'APPENDIX_2_GROUP_2', 'APPENDIX_3'].map(
        (id) => ({ id, label: id, hidden: false }),
      ),
      role: 'appendix',
    } as never,
    {
      id: 'approval',
      label: 'Approval',
      type: 'SELECT',
      required: false,
      rules: null,
      hidden: false,
      options: [
        { id: 'APPROVED_AND_ACCEPTED', label: 'Approved', hidden: false },
      ],
      role: 'approval',
    } as never,
  );
  return result;
}

it.each(['single', 'list', 'update'])(
  'enforces classification after merging for %s',
  async (operation) => {
    const { store, manager } = withClassification({
      year: 2020,
      appendix: ['APPENDIX_3'],
      approval: 'APPROVED_AND_ACCEPTED',
    });
    const values = {
      year: 2021,
      appendix: ['APPENDIX_2_GROUP_1'],
      approval: 'APPROVED_AND_ACCEPTED',
    };
    if (operation === 'single')
      await store.saveCreated({} as NewFacility, values);
    if (operation === 'list')
      await store.saveList([{} as NewFacility], [values]);
    if (operation === 'update')
      await store.save({ id: 'facility' } as Facility, {
        appendix: ['APPENDIX_2_GROUP_1'],
      });
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        customValues: {
          year: operation === 'update' ? 2020 : 2021,
          appendix: ['APPENDIX_2_GROUP_1'],
        },
      }),
    );
  },
);

it.each(['single', 'list', 'update'])(
  'rejects conflicting groups in %s before saving',
  async (operation) => {
    const { store, manager } = withClassification({ year: 2020 });
    const values = {
      year: 2021,
      appendix: ['APPENDIX_2_GROUP_1', 'APPENDIX_2_GROUP_2'],
    };
    const attempt =
      operation === 'single'
        ? store.saveCreated({} as NewFacility, values)
        : operation === 'list'
          ? store.saveList([{} as NewFacility], [values])
          : store.save({ id: 'facility' } as Facility, values);
    await expect(attempt).rejects.toMatchObject({ reason: 'invalid-data' });
    expect(manager.save).not.toHaveBeenCalled();
  },
);
