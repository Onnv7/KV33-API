import {
  DataSource,
  getMetadataArgsStorage,
  SelectQueryBuilder,
  type ObjectLiteral,
} from 'typeorm';
import { TypeOrmOverviewStore } from './typeorm-overview-store';

class OverviewTestDataSource extends DataSource {
  async prepare() {
    await this.buildMetadatas();
  }
}

describe('Overview read queries', () => {
  let source: OverviewTestDataSource;
  let store: TypeOrmOverviewStore;
  let queries: { sql: string; parameters: unknown[] }[];
  const scope = {
    accountId: 'officer-one',
    today: '2027-01-01',
    from: '2026-12-03',
    to: '2027-01-08',
  };

  beforeAll(async () => {
    source = new OverviewTestDataSource({
      type: 'mysql',
      database: 'overview_test',
      entities: getMetadataArgsStorage()
        .tables.map((table) => table.target)
        .filter((target) => typeof target === 'function'),
    });
    await source.prepare();
    store = new TypeOrmOverviewStore(source);
  });

  beforeEach(() => {
    queries = [];
    jest
      .spyOn(SelectQueryBuilder.prototype, 'getRawMany')
      .mockImplementation(function (this: SelectQueryBuilder<ObjectLiteral>) {
        const [sql, parameters] = this.getQueryAndParameters();
        queries.push({ sql, parameters });
        return Promise.resolve([]);
      });
    jest.spyOn(SelectQueryBuilder.prototype, 'getMany').mockResolvedValue([]);
  });

  afterEach(() => jest.restoreAllMocks());

  it('scopes every officer read using bound account parameters', async () => {
    await store.officers(scope.accountId);
    await store.managed('open-batch', scope.accountId);
    await store.schedules(scope);
    await store.reportedDays(scope);
    await store.figuresAccounts(scope.today, scope.accountId);
    await store.outreach(scope);
    await store.penaltyDays(scope);
    await store.inspectedDays(scope);
    expect(queries).toHaveLength(8);
    for (const query of queries) {
      expect(query.parameters).toContain(scope.accountId);
      expect(query.sql).not.toContain(scope.accountId);
      expect(query.sql).not.toContain(':accountId');
    }
    expect(queries[0].parameters).toEqual([
      'ACTIVE',
      'INSPECTION_OFFICER_ROLE',
      scope.accountId,
    ]);
    expect(queries[1].parameters).toEqual(['open-batch', scope.accountId]);
    expect(queries[1].sql).toContain(
      'GROUP BY `history`.`account_id`, `history`.`facility_record_status`',
    );
    expect(queries[1].sql).toContain('`history`.`batch_id` = ?');
  });

  it('keeps all older unreported schedules and scopes both sides of the report OR', async () => {
    await store.schedules(scope);
    const query = queries[0];
    expect(query.sql).toContain(
      'SELECT MAX(d.date) FROM inspection_reschedule d WHERE d.inspection_id = `inspection`.`id`',
    );
    expect(query.sql).toContain(
      'WHERE ((`inspection`.`reportedAt` IS NULL AND DATE(`schedule`.`date`) <= ?) OR',
    );
    expect(query.sql).toContain('= ?) AND `account`.`id` = ?');
    expect(query.sql).toContain('CONVERT_TZ');
    expect(query.parameters).toContain(scope.to);
    expect(query.parameters).toContain(scope.today);
    expect(query.parameters).not.toContain(scope.from);
  });

  it('bounds reports by today and activity counts by the current month', async () => {
    await store.reportedDays(scope);
    await store.outreach(scope);
    await store.penaltyDays({ ...scope, to: scope.today });
    expect(queries[0].parameters).toContain(scope.from);
    for (const query of queries) {
      expect(query.parameters).toContain(scope.today);
      expect(query.parameters).not.toContain(scope.to);
    }
    expect(queries[0].sql).toContain('DATE_FORMAT');
    expect(queries[1].parameters).not.toContain(scope.from);
    expect(queries[2].parameters).toContain(scope.from);
    expect(queries[2].sql).toContain(
      '`penalty`.`id` = `inspection`.`penalty_id`',
    );
  });
});
