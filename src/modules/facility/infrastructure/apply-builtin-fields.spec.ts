import type { Facility, NewFacility } from '../application/facility-port';
import { FacilityService } from '../application/facility-service';
import type { ColumnRules } from '../../table-column/domain/table-column';
import { TypeOrmFacilityStore } from './typeorm-facility-store';

function setup(rules: Record<string, ColumnRules> = {}) {
  const lock = jest.fn().mockResolvedValue({});
  const builder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn<unknown, [string]>().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };
  builder.getMany.mockImplementation(() =>
    Promise.resolve(
      builder.andWhere.mock.calls.at(-1)?.[0] ===
        'column.builtinKey IS NOT NULL'
        ? Object.entries(rules).map(([builtinKey, rules]) => ({
            builtinKey,
            rules,
            hidden: true,
          }))
        : [],
    ),
  );
  const manager = {
    getRepository: () => ({
      findOneOrFail: lock,
      createQueryBuilder: () => builder,
    }),
    findOneOrFail: jest.fn().mockResolvedValue({ customValues: null }),
    save: jest.fn((_entity: unknown, value: unknown) => Promise.resolve(value)),
    query: jest.fn(),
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
  const facility = (changes: Partial<NewFacility> = {}): NewFacility =>
    ({
      name: 'Facility',
      pc07RecordCode: ' PC07 ',
      commandCenter: { id: 'center', code: ' CC ' },
      streetName: ' Street ',
      neighborhood: ' Quarter ',
      ward: ' Ward ',
      industry: { id: 'industry', name: 'Industry' },
      managementHistoryList: [],
      ...changes,
    }) as NewFacility;
  const write = (operation: string, data: NewFacility) =>
    operation === 'single'
      ? store.saveCreated(data)
      : operation === 'list'
        ? store.saveList([data])
        : store.save({ ...data, id: 'facility' } as Facility);
  return { store, manager, transaction, lock, facility, write };
}

it.each(['single', 'list', 'update'])(
  'enforces built-in defaults and trims text on %s under one column lock',
  async (operation) => {
    const { manager, transaction, lock, facility, write } = setup();
    await write(operation, facility());
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(lock).toHaveBeenCalledTimes(1);
    expect(manager.query).not.toHaveBeenCalled();
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        pc07RecordCode: 'PC07',
        commandCenter: { id: 'center', code: 'CC' },
        streetName: 'Street',
        neighborhood: 'Quarter',
        ward: 'Ward',
      }),
    );
  },
);

it.each(['single', 'list', 'update'])(
  'names a missing built-in field on %s',
  async (operation) => {
    const { manager, facility, write } = setup();
    await expect(
      write(operation, facility({ streetName: ' ' })),
    ).rejects.toMatchObject({ reason: 'required-value', label: 'Tên đường' });
    expect(manager.save).not.toHaveBeenCalled();
  },
);

it.each(['single', 'list', 'update'])(
  'enforces hidden column limits on %s',
  async (operation) => {
    const { facility, write, manager } = setup({
      facilityCodes: { fields: { commandCenterCode: { maxLength: 1 } } },
    });
    await expect(write(operation, facility())).rejects.toMatchObject({
      reason: 'invalid-value',
      label: 'Mã trung tâm chỉ huy',
      detail: expect.stringContaining('1 ký tự') as unknown,
    });
    expect(manager.save).not.toHaveBeenCalled();
  },
);

it.each(['single', 'list', 'update'])(
  'saves empty optional values as null on %s',
  async (operation) => {
    const { facility, write, manager } = setup({
      facilityCodes: {
        fields: {
          pc07RecordCode: { required: false },
          commandCenterCode: { required: false },
        },
      },
      address: {
        fields: {
          streetName: { required: false },
          neighborhood: { required: false },
          ward: { required: false },
        },
      },
      industry: { fields: { industryId: { required: false } } },
    });
    await write(
      operation,
      facility({
        pc07RecordCode: ' ',
        commandCenter: { id: 'center', code: '' },
        streetName: '',
        neighborhood: undefined,
        ward: null,
        industry: null,
      }),
    );
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        pc07RecordCode: null,
        commandCenter: { id: 'center', code: null },
        streetName: null,
        neighborhood: null,
        ward: null,
        industry: null,
      }),
    );
  },
);

it('identifies the missing field and facility in a submitted list', async () => {
  const { facility, store, lock } = setup();
  await expect(
    store.saveList([facility(), facility({ name: 'Second', industry: null })]),
  ).rejects.toMatchObject({
    reason: 'required-value',
    label: 'Ngành nghề',
    detail: expect.stringContaining('Dòng 2: Second') as unknown,
  });
  expect(lock).toHaveBeenCalledTimes(1);
});

it('keeps database duplicate-key failures unchanged, including within a list', async () => {
  const { facility, store, manager } = setup();
  const error = Object.assign(new Error('Duplicate entry'), {
    code: 'ER_DUP_ENTRY',
  });
  manager.save.mockResolvedValueOnce({}).mockRejectedValueOnce(error);
  await expect(store.saveList([facility(), facility()])).rejects.toBe(error);
  expect(manager.query).not.toHaveBeenCalled();
});

it('enforces current constraints in the Excel import write transaction', async () => {
  const { facility, store, manager } = setup({
    name: { fields: { name: { maxLength: 2 } } },
  });
  store.readExcel = jest.fn().mockResolvedValue([facility()]);
  await expect(
    new FacilityService(store).createFacilityListExcel(Buffer.alloc(0)),
  ).rejects.toMatchObject({
    reason: 'invalid-value',
    label: 'Tên cơ sở',
  });
  expect(manager.save).not.toHaveBeenCalled();
});
