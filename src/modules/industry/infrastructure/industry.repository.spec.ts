import type { DataSource } from 'typeorm';
import type { TableColumn } from '../../table-column/domain/table-column';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import { IndustryRepository } from './industry.repository';

jest.mock('../../table-column/infrastructure/column-filters', () => ({
  visibleColumns: jest.fn(),
}));

const column: TableColumn = {
  id: 'classification',
  label: 'Classification',
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  hidden: false,
  locked: false,
  fields: [],
  role: 'appendix',
  linkedRole: null,
  type: 'MULTI_DROPLIST',
  required: true,
  rules: {},
  options: [
    { id: 'GROUP', label: 'Group', hidden: false },
    { id: 'UNUSED', label: 'Unused', hidden: false },
    { id: 'HIDDEN', label: 'Hidden', hidden: true },
    { id: 'HIDDEN_UNUSED', label: 'Hidden unused', hidden: true },
  ],
};

function repository() {
  const missingQuery = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({ quantity: '0' }),
  };
  const query = {
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([
      {
        fieldId: 'field',
        fieldName: 'Field',
        industryId: 'one',
        industryName: 'One',
        quantity: '3',
        count0: '2',
        count1: '0',
        count2: '1',
        count3: '0',
      },
      {
        fieldId: 'field',
        fieldName: 'Field',
        industryId: 'two',
        industryName: 'Two',
        quantity: '4',
        count0: '1',
        count1: '0',
        count2: '0',
        count3: '0',
      },
    ]),
  };
  const store = new IndustryRepository({
    createEntityManager: () => ({ createQueryBuilder: () => missingQuery }),
  } as unknown as DataSource);
  jest.spyOn(store, 'createQueryBuilder').mockReturnValue(query as never);
  return { store, query, missingQuery };
}

it.each([undefined, 'account'])(
  'counts every appendix option by industry and field with scope %s',
  async (accountId) => {
    jest.mocked(visibleColumns).mockResolvedValue([column]);
    const { store, query } = repository();
    expect(await store.getFieldStatistics('batch', accountId)).toEqual({
      appendixColumn: {
        id: column.id,
        label: column.label,
        options: column.options.slice(0, 3),
      },
      fields: [
        {
          id: 'field',
          name: 'Field',
          quantity: 7,
          counts: { GROUP: 3, UNUSED: 0, HIDDEN: 1 },
          industryList: [
            {
              id: 'one',
              name: 'One',
              quantity: 3,
              counts: { GROUP: 2, UNUSED: 0, HIDDEN: 1 },
            },
            {
              id: 'two',
              name: 'Two',
              quantity: 4,
              counts: { GROUP: 1, UNUSED: 0, HIDDEN: 0 },
            },
          ],
        },
      ],
    });
    const sql = query.addSelect.mock.calls
      .map(([sql]: [string]) => sql)
      .join('\n');
    expect(sql).not.toContain('facilityAppendix');
    expect(sql).toContain(
      'COUNT(DISTINCT CASE WHEN managementHistory.id IS NOT NULL',
    );
    expect(sql).toContain('JSON_QUOTE(:option0)');
    expect(sql).toContain('classification');
    expect(query.leftJoin).toHaveBeenCalledWith(
      'facility.managementHistoryList',
      'managementHistory',
      expect.stringContaining('managementHistory.batch = :batchId'),
      { batchId: 'batch', ...(accountId ? { accountId } : {}) },
    );
    if (accountId)
      expect(JSON.stringify(query.leftJoin.mock.calls)).toContain(
        'managementHistory.account = :accountId',
      );
  },
);

it.each([{ columns: [] }, { columns: [{ ...column, role: null }] }])(
  'returns empty counts without an available appendix role: %j',
  async ({ columns }) => {
    jest.mocked(visibleColumns).mockResolvedValue(columns);
    const { store, query } = repository();
    const result = await store.getFieldStatistics('batch');
    expect(result.appendixColumn).toBeNull();
    expect(result.fields[0].counts).toEqual({});
    expect(
      result.fields[0].industryList.every(
        ({ counts }) => Object.keys(counts).length === 0,
      ),
    ).toBe(true);
    expect(JSON.stringify(query.addSelect.mock.calls)).not.toContain(
      'JSON_CONTAINS',
    );
  },
);

it('keeps zero options on an empty database', async () => {
  jest.mocked(visibleColumns).mockResolvedValue([column]);
  const { store, query } = repository();
  query.getRawMany.mockResolvedValue([]);
  const result = await store.getFieldStatistics('batch');
  expect(result.fields).toEqual([]);
  expect(result.appendixColumn.options.map(({ id }) => id)).toEqual([
    'GROUP',
    'UNUSED',
  ]);
});

it('uses the current options if the appendix role becomes a single choice column', async () => {
  jest
    .mocked(visibleColumns)
    .mockResolvedValue([{ ...column, type: 'SELECT' }]);
  const { store } = repository();
  const result = await store.getFieldStatistics('batch');
  expect(result.appendixColumn.id).toBe(column.id);
  expect(result.fields[0].counts).toEqual({ GROUP: 3, UNUSED: 0, HIDDEN: 1 });
});

it('returns an empty option list if the visible appendix column no longer has choices', async () => {
  jest
    .mocked(visibleColumns)
    .mockResolvedValue([{ ...column, type: 'TEXT', options: [] }]);
  const { store } = repository();
  const result = await store.getFieldStatistics('batch');
  expect(result.appendixColumn).toEqual({
    id: column.id,
    label: column.label,
    options: [],
  });
  expect(result.fields[0].counts).toEqual({});
});

it.each([undefined, 'account'])(
  'includes missing industries in the none bucket with scope %s',
  async (accountId) => {
    jest.mocked(visibleColumns).mockResolvedValue([column]);
    const { store, missingQuery } = repository();
    missingQuery.getRawOne.mockResolvedValue({
      quantity: '2',
      count0: '1',
      count2: '1',
    });
    const result = await store.getFieldStatistics('batch', accountId);
    expect(result.fields).toContainEqual({
      id: 'none',
      name: 'Chưa có',
      quantity: 2,
      counts: { GROUP: 1, UNUSED: 0, HIDDEN: 1 },
      industryList: [
        {
          id: 'none',
          name: 'Chưa có',
          quantity: 2,
          counts: { GROUP: 1, UNUSED: 0, HIDDEN: 1 },
        },
      ],
    });
    expect(missingQuery.innerJoin).toHaveBeenCalledWith(
      'facility.managementHistoryList',
      'managementHistory',
      expect.stringContaining('managementHistory.batch = :batchId'),
      { batchId: 'batch', ...(accountId ? { accountId } : {}) },
    );
    expect(missingQuery.where).toHaveBeenCalledWith(
      'facility.isDeleted = :isDeleted',
      { isDeleted: false },
    );
    expect(missingQuery.andWhere).toHaveBeenCalledWith(
      'facility.industry IS NULL',
    );
  },
);
