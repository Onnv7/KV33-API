import { DataSource, getMetadataArgsStorage } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import type { TableColumn } from '../../table-column/domain/table-column';
import {
  countAppendixColumn,
  countApprovalColumn,
  countChoiceColumn,
  countOfficerColumn,
  countWardColumn,
} from './facility-statistics-queries';

class FacilityDataSource extends DataSource {
  loadMetadata() {
    return this.buildMetadatas();
  }
}

const column: TableColumn = {
  id: '553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9',
  label: 'Choice',
  role: null,
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  type: 'MULTI_SELECT',
  hidden: false,
  locked: false,
  fields: [],
  required: false,
  rules: {},
  options: [
    { id: 'a', label: 'A', hidden: false },
    { id: 'b', label: 'B', hidden: true },
  ],
};

async function setup(results: unknown[][]) {
  const dataSource = new FacilityDataSource({
    type: 'mysql',
    database: 'facilities',
    entities: getMetadataArgsStorage().tables.map(({ target }) => target),
  });
  await dataSource.loadMetadata();
  const runner = dataSource.createQueryRunner();
  const pending = [...results];
  const query = jest
    .spyOn(runner, 'query')
    .mockImplementation(
      (_sql: string, _parameters?: unknown[], structured?: boolean) => {
        const records = pending.shift() ?? [];
        return Promise.resolve(
          structured ? { records, raw: records } : records,
        ) as never;
      },
    );
  jest.spyOn(dataSource, 'createQueryRunner').mockReturnValue(runner);
  const baseQuery = () =>
    dataSource
      .getRepository(FacilityEntity)
      .createQueryBuilder('facility')
      .innerJoin('facility.managementHistoryList', 'history')
      .innerJoin('history.batch', 'batch')
      .where('facility.isDeleted = :isDeleted', { isDeleted: false })
      .andWhere('batch.id = :batchId', { batchId: 'batch' })
      .innerJoin('history.account', 'account')
      .andWhere('account.id = :accountId', { accountId: 'account' });
  const sql = () =>
    query.mock.calls.map(([text, parameters]) => ({ text, parameters }));
  return { dataSource, baseQuery, sql };
}

it('counts each option and empty values of a choice column in scope', async () => {
  const { baseQuery, sql } = await setup([
    [{ choice0: '2', choice1: '0', emptyCount: '1' }],
  ]);
  const result = await countChoiceColumn(baseQuery(), column);
  expect(result).toEqual({
    id: column.id,
    label: 'Choice',
    rows: [
      { name: 'A', count: 2 },
      { name: 'Chưa nhập', count: 1 },
    ],
  });
  const [{ text, parameters }] = sql();
  expect(text).toContain(
    'COUNT(DISTINCT CASE WHEN JSON_CONTAINS(JSON_EXTRACT(`facility`.`custom_values`, \'$."553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9"\'), JSON_QUOTE(?)) = 1 THEN `facility`.`id` END) AS `choice0`',
  );
  expect(text).toContain('`batch`.`id` = ?');
  expect(text).toContain('`account`.`id` = ?');
  expect(parameters).toEqual(['a', 'b', false, 'batch', 'account']);
});

it('counts boolean columns as Có when true and Không otherwise', async () => {
  const { baseQuery, sql } = await setup([
    [{ yesCount: '3', totalCount: '4' }],
  ]);
  const result = await countChoiceColumn(baseQuery(), {
    ...column,
    type: 'BOOLEAN',
    options: [],
  });
  expect(result.rows).toEqual([
    { name: 'Có', count: 3 },
    { name: 'Không', count: 1 },
  ]);
  const [{ text }] = sql();
  expect(text).toContain("CAST('true' AS JSON)");
  expect(text).not.toContain("CAST('false' AS JSON)");
});

const appendix: TableColumn = {
  ...column,
  id: 'appendix',
  role: 'appendix',
  type: 'MULTI_DROPLIST',
  options: [
    { id: 'APPENDIX_3', label: 'Phụ lục III', hidden: false },
    { id: 'APPENDIX_7', label: 'Phụ lục VII', hidden: false },
    { id: 'OLD', label: 'Cũ', hidden: true },
  ],
};

it('counts each appendix as in or out of scope over all facilities', async () => {
  const { baseQuery } = await setup([
    [{ totalCount: '10', appendix0: '4', appendix1: '9', appendix2: '0' }],
  ]);
  const result = await countAppendixColumn(baseQuery(), appendix);
  expect(result).toEqual([
    {
      id: 'appendix:APPENDIX_3',
      label: 'Phụ lục III (thuộc diện thẩm duyệt, nghiệm thu)',
      rows: [
        { name: 'Thuộc diện', count: 4 },
        { name: 'Không thuộc diện', count: 6 },
      ],
    },
    {
      id: 'appendix:APPENDIX_7',
      label: 'Phụ lục VII (thuộc diện bảo hiểm cháy, nổ bắt buộc)',
      rows: [
        { name: 'Thuộc diện', count: 9 },
        { name: 'Không thuộc diện', count: 1 },
      ],
    },
  ]);
});

it('counts empty approval outside Phụ lục III as not in scope', async () => {
  const { baseQuery, sql } = await setup([
    [{ emptyCount: '2', outsideCount: '7', choice0: '1', choice1: '0' }],
  ]);
  const result = await countApprovalColumn(
    baseQuery(),
    { ...column, role: 'approval', type: 'SELECT' },
    appendix,
  );
  expect(result.rows).toEqual([
    { name: 'A', count: 1 },
    { name: 'Chưa nhập', count: 2 },
    { name: 'Không thuộc diện thẩm duyệt, nghiệm thu', count: 7 },
  ]);
  expect(sql()[0].parameters).toContain('APPENDIX_3');
});

it('groups wards by trimmed name and keeps hidden wards with facilities', async () => {
  const { dataSource, baseQuery, sql } = await setup([
    [
      {
        WardEntity_id: '1',
        WardEntity_name: 'Phường 1',
        WardEntity_is_active: 1,
      },
      {
        WardEntity_id: '2',
        WardEntity_name: 'Phường 2',
        WardEntity_is_active: 0,
      },
      {
        WardEntity_id: '3',
        WardEntity_name: 'Phường 3',
        WardEntity_is_active: 0,
      },
    ],
    [
      { wardName: 'Phường 2', count: '4' },
      { wardName: null, count: '1' },
    ],
  ]);
  const result = await countWardColumn(dataSource.manager, baseQuery(), {
    ...column,
    id: 'ward',
    label: 'Phường',
  });
  expect(result.rows).toEqual([
    { name: 'Phường 1', count: 0 },
    { name: 'Phường 2', count: 4 },
    { name: 'Chưa nhập', count: 1 },
  ]);
  const grouped = sql().find(({ text }) => text.includes('GROUP BY'));
  expect(grouped?.text).toContain(
    "GROUP BY NULLIF(TRIM(`facility`.`ward`), '')",
  );
});

it('groups management officers of the batch history by account', async () => {
  const { baseQuery, sql } = await setup([
    [
      { officerId: 'u2', officerName: 'Bình', count: '2' },
      { officerId: 'u1', officerName: 'An', count: '1' },
      { officerId: null, officerName: null, count: '3' },
    ],
  ]);
  const result = await countOfficerColumn(baseQuery(), {
    ...column,
    id: 'managementOfficer',
    label: 'Cán bộ quản lý',
  });
  expect(result.rows).toEqual([
    { name: 'An', count: 1 },
    { name: 'Bình', count: 2 },
    { name: 'Chưa nhập', count: 3 },
  ]);
  const [{ text }] = sql();
  expect(text).toContain('GROUP BY `officer`.`id`');
  expect(text).toContain('`account`.`id` = ?');
});
