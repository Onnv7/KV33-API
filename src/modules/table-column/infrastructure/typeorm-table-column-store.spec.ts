import type { DataSource } from 'typeorm';

type Builder = {
  where: (sql: string, parameters: { table: string }) => Builder;
  andWhere: jest.Mock;
  getMany: () => Promise<{ role: string }[]>;
};
import { TypeOrmTableColumnStore } from './typeorm-table-column-store';
import { TableColumnService } from '../application/table-column-service';
import type { TableColumnEntity } from '../../../database/entities/table-column.entity';

function database(roles: string[]) {
  const builders: { andWhere: jest.Mock }[] = [];
  const manager = {
    getRepository: () => ({
      createQueryBuilder: () => {
        let table: string;
        const builder: Builder = {
          where: jest.fn((_sql: string, parameters: { table: string }) => {
            table = parameters.table;
            return builder;
          }),
          andWhere: jest.fn().mockReturnThis(),
          getMany: jest.fn(() =>
            Promise.resolve(
              table === 'facility' ? roles.map((role) => ({ role })) : [],
            ),
          ),
        };
        builders.push(builder);
        return builder;
      },
    }),
    query: jest.fn(),
  };
  const source = {
    manager,
    transaction: (_level: string, run: (value: object) => unknown) =>
      run(manager),
  } as unknown as DataSource;
  return { store: new TypeOrmTableColumnStore(source), builders };
}

it.each([[], ['ownerType'], ['appendix'], ['ownerType', 'appendix']])(
  'only lists linked penalty columns for visible facility roles %j',
  async (...roles: string[]) => {
    const { store, builders } = database(roles);
    const columns = await store.list('penalty');
    expect(
      columns
        .filter(({ linkedRole }) => linkedRole)
        .map(({ linkedRole }) => linkedRole),
    ).toEqual(['ownerType', 'appendix'].filter((role) => roles.includes(role)));
    expect(builders[1].andWhere).toHaveBeenCalledWith('column.hidden = 0');
    expect(builders[1].andWhere).toHaveBeenCalledWith(
      'column.builtinKey IS NULL',
    );
  },
);

it('keeps both linked columns in manage when no source roles exist', async () => {
  const { store } = database([]);
  const columns = await store.manage('penalty');
  expect(
    columns
      .filter(({ linkedRole }) => linkedRole)
      .map(({ id, linkedRole }) => ({ id, linkedRole })),
  ).toEqual([
    { id: 'owner', linkedRole: 'ownerType' },
    { id: 'appendix', linkedRole: 'appendix' },
  ]);
});

it('persists field overrides in rules and restores them after rename, hide and reorder', async () => {
  const rows: TableColumnEntity[] = [];
  const builder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    getMany: jest.fn(() => Promise.resolve(rows)),
  };
  const repository = {
    find: jest.fn().mockResolvedValue([]),
    createQueryBuilder: () => builder,
    findOneOrFail: jest.fn().mockResolvedValue({}),
    save: jest.fn((updates: TableColumnEntity[]) => {
      for (const update of updates) {
        const index = rows.findIndex(
          ({ builtinKey }) => builtinKey === update.builtinKey,
        );
        const row = {
          ...update,
          id: update.id ?? `override-${update.builtinKey}`,
        };
        if (index < 0) rows.push(row);
        else rows[index] = row;
      }
      return Promise.resolve();
    }),
  };
  const manager = {
    getRepository: () => repository,
    query: jest.fn().mockResolvedValue([{ total: 0 }]),
  };
  const source = {
    manager,
    transaction: (_level: string, run: (manager: object) => unknown) =>
      run(manager),
  } as unknown as DataSource;
  const store = new TypeOrmTableColumnStore(source);
  const service = new TableColumnService(store);
  await service.update('facility', 'pc07Code', { color: 'blue' });
  const effective = (await store.list('facility')).find(
    ({ id }) => id === 'pc07Code',
  );
  expect(effective).toMatchObject({ color: 'blue', hidden: false });
  await service.update('facility', 'pc07Code', {
    fields: [{ key: 'pc07RecordCode', required: false, maxLength: 20 }],
  });
  expect(manager.query).toHaveBeenCalledWith(
    expect.stringContaining(
      'f.is_deleted = 0 AND CHAR_LENGTH(TRIM(f.pc07_record_code)) > ?',
    ),
    [20],
  );
  expect(repository.findOneOrFail).toHaveBeenCalledWith(
    expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
  );
  await service.update('facility', 'pc07Code', {
    label: 'Codes',
    hidden: true,
  });
  const order = (await store.list('facility')).map(({ id }) => id).reverse();
  await service.order('facility', order);
  for (const columns of [
    await store.list('facility'),
    await store.manage('facility'),
  ]) {
    expect(columns.map(({ id }) => id)).toEqual(order);
    expect(columns.find(({ id }) => id === 'pc07Code')).toMatchObject({
      hidden: true,
      color: 'blue',
      label: 'Codes',
      rules: { fields: { pc07RecordCode: { required: false, maxLength: 20 } } },
      fields: [
        expect.objectContaining({
          key: 'pc07RecordCode',
          required: false,
          unique: true,
          maxLength: 20,
        }),
      ],
    });
  }
  expect(
    rows.find(({ builtinKey }) => builtinKey === 'pc07Code').rules,
  ).toEqual({ fields: { pc07RecordCode: { required: false, maxLength: 20 } } });
  expect(manager.query).toHaveBeenCalledTimes(1);
});

it.each([
  { role: null, type: 'SELECT', available: false },
  { role: 'facilityStatus', type: 'TEXT', available: false },
  { role: 'facilityStatus', type: 'SELECT', available: true },
])(
  'only exposes the linked report status for a visible SELECT source: %j',
  async ({ role, type, available }) => {
    const { store } = database([]);
    const builders: unknown[] = [];
    const manager = {
      getRepository: () => ({
        createQueryBuilder: () => {
          const builder = {
            where: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            getMany: jest
              .fn()
              .mockResolvedValue(builders.length ? [{ role, type }] : []),
          };
          builders.push(builder);
          return builder;
        },
      }),
    };
    const source = new TypeOrmTableColumnStore({
      manager,
    } as unknown as DataSource);
    expect(
      (await source.list('report')).some(({ id }) => id === 'status'),
    ).toBe(available);
    expect(
      (await store.manage('report')).find(({ id }) => id === 'status')
        .linkedRole,
    ).toBe('facilityStatus');
  },
);

function historyDatabase() {
  const column = {
    id: 'status',
    builtinKey: null,
    label: 'Status',
    type: 'SELECT',
    role: 'facilityStatus',
    required: true,
    hidden: true,
    position: 3,
    options: [
      { id: 'ACTIVE', label: 'Active', hidden: false },
      { id: 'INACTIVE', label: 'Inactive', hidden: false },
    ],
  };
  const builder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([column]),
  };
  const repository = {
    createQueryBuilder: () => builder,
    findOneOrFail: jest.fn().mockResolvedValue({}),
    save: jest.fn(),
    delete: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
  };
  const query = jest.fn((sql: string) =>
    Promise.resolve([
      sql.includes('emptyCount')
        ? { emptyCount: 5 }
        : sql.includes('FROM inspection')
          ? { usageCount: 2, option_0: 2, option_1: 0 }
          : { usageCount: 0, option_0: 0, option_1: 0 },
    ]),
  );
  const manager = { getRepository: () => repository, query };
  const source = {
    manager,
    transaction: (_level: string, run: (manager: object) => unknown) =>
      run(manager),
  } as unknown as DataSource;
  const store = new TypeOrmTableColumnStore(source);
  return { store, query, service: new TableColumnService(store), repository };
}

it('counts inspection history in status usage and used options even with no facility value and a hidden column', async () => {
  const { store, query } = historyDatabase();
  const column = (await store.manage('facility')).find(
    ({ role }) => role === 'facilityStatus',
  );
  expect(column).toMatchObject({
    usageCount: 2,
    emptyCount: 5,
    usedOptionIds: ['ACTIVE'],
  });
  expect(query).toHaveBeenCalledWith(
    expect.stringContaining(
      'FROM inspection WHERE facility_status IS NOT NULL',
    ),
    ['ACTIVE', 'INACTIVE'],
  );
  expect(
    JSON.stringify(
      query.mock.calls.filter(([sql]) => !sql.includes('emptyCount')),
    ),
  ).not.toMatch(/is_deleted|reportedAt/);
});

it.each(['remove', 'retype', 'option'])(
  'blocks %s of a status used only in inspection history',
  async (operation) => {
    const { service, repository } = historyDatabase();
    const result =
      operation === 'remove'
        ? service.remove('facility', 'status')
        : service.update(
            'facility',
            'status',
            operation === 'retype'
              ? { type: 'TEXT' }
              : {
                  options: [
                    { id: 'INACTIVE', label: 'Inactive', hidden: false },
                  ],
                },
          );
    await expect(result).rejects.toMatchObject({ reason: 'in-use' });
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
  },
);

it('hides source columns when the facility source is hidden', async () => {
  const manager = {
    getRepository: () => ({
      createQueryBuilder: () => {
        let table = '';
        const builder: Builder = {
          where: jest.fn((_sql: string, params: { table: string }) => {
            table = params.table;
            return builder;
          }),
          andWhere: jest.fn().mockReturnThis(),
          getMany: jest.fn(() =>
            Promise.resolve(
              table === 'facility'
                ? []
                : [
                    {
                      id: 'derived',
                      role: '',
                      sourceKey: 'hidden-source',
                      builtinKey: null,
                      type: 'TEXT',
                      rules: {},
                      options: [],
                      position: 0,
                    },
                  ],
            ),
          ),
        };
        return builder;
      },
    }),
  };
  const store = new TypeOrmTableColumnStore({
    manager,
  } as unknown as DataSource);
  expect(
    (await store.list('report')).some((column) => column.id === 'derived'),
  ).toBe(false);
});
