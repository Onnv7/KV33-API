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
  await service.update('facility', 'facilityCodes', {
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
  await service.update('facility', 'facilityCodes', {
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
    expect(columns.find(({ id }) => id === 'facilityCodes')).toMatchObject({
      hidden: true,
      label: 'Codes',
      rules: { fields: { pc07RecordCode: { required: false, maxLength: 20 } } },
      fields: [
        expect.objectContaining({
          key: 'pc07RecordCode',
          required: false,
          unique: true,
          maxLength: 20,
        }),
        expect.objectContaining({
          key: 'commandCenterCode',
          required: true,
          unique: true,
          maxLength: 255,
        }),
      ],
    });
  }
  expect(
    rows.find(({ builtinKey }) => builtinKey === 'facilityCodes').rules,
  ).toEqual({ fields: { pc07RecordCode: { required: false, maxLength: 20 } } });
  expect(manager.query).toHaveBeenCalledTimes(1);
});
