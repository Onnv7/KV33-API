import type { DataSource } from 'typeorm';

type Builder = {
  where: (sql: string, parameters: { table: string }) => Builder;
  andWhere: jest.Mock;
  getMany: () => Promise<{ role: string }[]>;
};
import { TypeOrmTableColumnStore } from './typeorm-table-column-store';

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
