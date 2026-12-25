import type { Server } from 'node:http';
import type { Actor } from './domain/inspection-schedule';
import {
  Global,
  Module,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  AccountStatus,
  Role,
  InspectionType,
} from '../../common/constant/enum.constant';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../common/filter/exception.filter';
import { JwtGuard } from '../../common/guard/jwt.guard';
import { RoleGuard } from '../../common/guard/role.guard';
import { ResponseInterceptor } from '../../common/interceptor/response.interceptor';
import { AccountEntity } from '../../entity/account.entity';
import { BatchEntity } from '../../entity/batch.entity';
import { InspectionEntity } from '../../entity/inspection.entity';
import { InspectionRescheduleEntity } from '../../entity/inspection-reschedule.entity';
import { BatchRepository } from '../../repository/batch.repository';
import { InspectionRepository } from '../../repository/inspection.repository';
import { InspectionModule } from './inspection.module';
import { inspectionToday } from './infrastructure/inspection-clock';

@Global()
@Module({
  providers: [BatchRepository, InspectionRepository],
  exports: [BatchRepository, InspectionRepository],
})
class TestRepositoryModule {}

describe('Inspection HTTP contract', () => {
  let app: INestApplication<Server>;
  let roles: Role[];
  const path = '/api/inspection';
  const item = path + '/i';
  const http = () => request(app.getHttpServer());
  const officer = Role.INSPECTION_OFFICER;
  const yesterday = inspectionToday(new Date(Date.now() - 86400000));
  const entry = { date: yesterday, facilityId: 'f' };
  const body = {
    type: InspectionType.PERIODIC,
    inspectionRegisterList: [entry],
  };
  const builder = {
    innerJoin: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    getExists: jest.fn(),
  };
  const repo = {
    createQueryBuilder: () => builder,
    create: (value: unknown) => value,
    save: jest.fn(),
  };
  const manager = {
    findOne: jest.fn(),
    find: jest.fn(),
    exists: jest.fn(),
    getRepository: () => repo,
    update: jest.fn(),
    delete: jest.fn(),
  };
  const repository = {
    getInspectionScheduleList: jest.fn(),
    getScheduleStatistics: jest.fn(),
    manager: {
      find: manager.find,
      transaction: (work: (m: typeof manager) => Promise<void>) =>
        work(manager),
    },
    findOne: jest.fn(),
  };
  const dates = [
    { id: 'old', date: new Date('2020-01-01T00:00:00') },
    { id: 'latest', date: new Date('2020-01-02T00:00:00') },
  ];
  const row = {
    id: 'i',
    account: { id: 'u' },
    facility: { id: 'f' },
    inspectionRescheduleList: dates,
  };
  let result: typeof row & {
    reportedAt?: Date;
    postponedAt?: Date;
    penalty?: object;
  };
  let owner: string;
  const locks: string[] = [];
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [TestRepositoryModule, InspectionModule],
      providers: [JwtGuard, RoleGuard],
    })
      .overrideProvider(BatchRepository)
      .useValue({})
      .overrideProvider(InspectionRepository)
      .useValue(repository)
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          ctx.switchToHttp().getRequest<{ user: Actor }>().user = {
            id: 'u',
            roles,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    app.setGlobalPrefix('api');
    app.useGlobalGuards(app.get(JwtGuard), app.get(RoleGuard));
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(
      new ExceptionHandlerFilter(),
      new AppExceptionHandlerFilter(),
    );
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    jest.resetAllMocks();
    roles = [officer];
    owner = 'u';
    result = { ...row };
    locks.length = 0;
    repository.findOne.mockResolvedValue(row);
    manager.findOne.mockImplementation(
      (
        entity: unknown,
        options: { where: { id: string }; lock?: { mode: string } },
      ) => {
        if (entity === BatchEntity) return { id: 'batch' };
        if (entity === AccountEntity) {
          if (options.lock?.mode === 'pessimistic_write')
            locks.push(options.where.id);
          return { id: options.where.id, status: AccountStatus.ACTIVE };
        }
        if (entity === InspectionEntity) return result;
      },
    );
    manager.find.mockImplementation(() => [
      {
        id: 'f',
        managementHistoryList: [
          { batch: { id: 'batch' }, account: { id: owner } },
        ],
      },
    ]);
    manager.exists.mockResolvedValue(true);
    builder.where.mockReturnThis();
    builder.andWhere.mockReturnThis();
    builder.innerJoin.mockReturnThis();
    builder.getExists.mockResolvedValue(false);
  });
  const post = (data: object = body) =>
    http()
      .post(path + '/register')
      .send(data);
  const patch = (data: object) => http().patch(item).send(data);
  const remove = () => http().delete(item);
  const error =
    (code: number) =>
    ({ body: response }: request.Response) => {
      expect(response).toMatchObject({ error: { subErrorCode: code } });
    };
  it('registers yesterday', async () => {
    await post().expect(201);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('rejects another manager’s facility', async () => {
    owner = 'v';
    await post().expect(error(722));
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('registers for an officer as admin', async () => {
    roles = [Role.ADMIN];
    await post({ ...body, accountId: 'v' }).expect(201);
    expect(repo.save.mock.calls).toMatchObject([[{ account: { id: 'v' } }]]);
  });
  it('requires an officer for admin', async () => {
    roles = [Role.ADMIN];
    await post().expect(400);
  });
  it('rejects non-officers', async () => {
    roles = [Role.ADMIN];
    manager.exists.mockResolvedValue(false);
    await post({ ...body, accountId: 'v' }).expect(400);
  });
  it('rejects registering for another officer', async () => {
    await post({ ...body, accountId: 'v' }).expect(403);
  });
  it('blocks leader writes', async () => {
    roles = [Role.LEADER];
    await post().expect(403);
    await patch(entry).expect(403);
    await remove().expect(403);
  });
  it('changes only the latest date in place under the account lock', async () => {
    await patch({ date: yesterday }).expect(200);
    expect(locks).toEqual(['u']);
    expect(manager.update).toHaveBeenCalledWith(
      InspectionRescheduleEntity,
      'latest',
      { date: new Date(yesterday + 'T00:00:00') },
    );
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('clears a note without colliding with itself', async () => {
    await patch({ date: '2020-01-02', note: '' }).expect(200);
    expect(manager.update).toHaveBeenCalledWith(InspectionEntity, 'i', {
      registrationNote: '',
    });
  });
  it('rejects another schedule on the requested day', async () => {
    builder.getExists.mockResolvedValue(true);
    await patch({ date: yesterday }).expect(error(602));
  });
  it('locks both owners in order and checks destination duplicates', async () => {
    roles = [Role.ADMIN];
    builder.getExists.mockResolvedValue(true);
    await patch({ accountId: 'a' }).expect(error(602));
    expect(locks).toEqual(['a', 'u']);
    expect(builder.where).toHaveBeenCalledWith(expect.any(String), {
      accountId: 'a',
    });
  });
  it('allows date changes and deletion after handover', async () => {
    owner = 'v';
    await patch({ date: yesterday, facilityId: 'f' }).expect(200);
    await remove().expect(204);
    expect(manager.find).not.toHaveBeenCalled();
    expect(manager.delete.mock.calls).toEqual([
      [InspectionRescheduleEntity, { inspection: { id: 'i' } }],
      [InspectionEntity, 'i'],
    ]);
  });
  it('checks ownership after locking', async () => {
    roles = [officer];
    result = { ...row, account: { id: 'v' } };
    await remove().expect(error(720));
    expect(manager.delete).not.toHaveBeenCalled();
  });
  it('protects results read after locking', async () => {
    result.reportedAt = new Date();
    await patch({ note: 'x' }).expect(error(721));
    roles = [Role.ADMIN];
    await patch({ date: yesterday }).expect(200);
    await remove().expect(error(721));
  });
  it('protects penalties', async () => {
    result.penalty = {};
    await remove().expect(error(721));
  });
  it('allows changes and deletion after postponement', async () => {
    result.postponedAt = new Date();
    await patch({ note: 'x' }).expect(200);
    await remove().expect(204);
  });
  it('rejects empty changes', async () => {
    await patch({}).expect(400);
  });
  it('rejects impossible dates', async () => {
    await patch({ date: '2026-02-30' }).expect(error(501));
    await post({
      ...body,
      inspectionRegisterList: [{ ...entry, date: '2026-02-30' }],
    }).expect(error(501));
  });

  it('lists current dates and action permissions for reported and postponed rows', async () => {
    const reportedAt = new Date('2020-01-02T18:00:00Z');
    repository.getInspectionScheduleList.mockResolvedValue([
      [
        { ...row, reportedAt },
        { ...row, postponedAt: reportedAt },
      ],
      2,
    ]);
    const response = await http()
      .get(path + '/mine')
      .query({ page: 1, pageSize: 10 })
      .expect(200);
    expect(response.body).toMatchObject({
      data: {
        totalItems: 2,
        totalPages: 1,
        facilityList: [
          {
            accountId: 'u',
            inspectionDay: '2020-01-02',
            late: true,
            postponed: false,
            canEdit: false,
            canDelete: false,
          },
          {
            accountId: 'u',
            inspectionDay: '2020-01-02',
            late: false,
            postponed: true,
            canEdit: true,
            canDelete: true,
          },
        ],
      },
    });
  });
  it('allows an admin to transfer from an inactive owner to an active officer', async () => {
    roles = [Role.ADMIN];
    manager.findOne.mockResolvedValueOnce({
      id: 'u',
      status: AccountStatus.INACTIVE,
    });
    await patch({ accountId: 'v' }).expect(200);
    expect(manager.update).toHaveBeenCalledWith(InspectionEntity, 'i', {
      account: { id: 'v' },
    });
    expect(builder.andWhere).toHaveBeenCalledWith('inspection.id <> :exclude', {
      exclude: 'i',
    });
  });
  it('rejects inactive assignees', async () => {
    roles = [Role.ADMIN];
    manager.findOne.mockResolvedValueOnce({
      id: 'v',
      status: AccountStatus.INACTIVE,
    });
    await post({ ...body, accountId: 'v' }).expect(400);
  });
  const range = { from: '2026-12-15', to: '2027-01-14' };
  const statistics = path + '/statistics';
  it('scopes officer statistics to self and counts late and postponed results separately', async () => {
    const account = {
      id: 'u',
      profile: { lastName: 'Test', firstName: 'Officer' },
    };
    const reportedAt = new Date('2026-12-20T18:00:00Z');
    const schedule = {
      account,
      inspectionRescheduleList: [{ date: new Date('2026-12-20T00:00:00') }],
    };
    repository.getScheduleStatistics.mockResolvedValue([
      { ...schedule, reportedAt },
      { ...schedule, postponedAt: reportedAt, reportedAt },
      { ...schedule, postponedAt: reportedAt },
    ]);
    const response = await http()
      .get(statistics)
      .query({ ...range, accountId: 'v' })
      .expect(200);
    expect(repository.getScheduleStatistics).toHaveBeenCalledWith({
      ...range,
      accountId: 'u',
    });
    const counts = {
      registered: 3,
      reported: 2,
      rescheduled: 2,
      overdue: 0,
      late: 1,
    };
    expect(response.body).toMatchObject({
      data: {
        total: counts,
        officers: [{ accountId: 'u', officerName: 'Officer Test', ...counts }],
      },
    });
  });
  it('forbids officer directory for officers', async () => {
    await http()
      .get(path + '/officers')
      .expect(403);
  });
  it.each([Role.ADMIN, Role.LEADER, Role.DEPUTY])(
    'allows directory and officer filters for %s',
    async (role) => {
      roles = [role];
      manager.find.mockResolvedValue([
        { id: 'v', profile: { firstName: 'V', lastName: 'Test' } },
      ]);
      const response = await http()
        .get(path + '/officers')
        .expect(200);
      expect(response.body).toMatchObject({
        data: [{ id: 'v', fullName: 'V Test' }],
      });
      repository.getScheduleStatistics.mockResolvedValue([]);
      await http()
        .get(statistics)
        .query({ ...range, accountId: 'v' })
        .expect(200);
      expect(repository.getScheduleStatistics).toHaveBeenCalledWith({
        ...range,
        accountId: 'v',
      });
    },
  );
  it('rejects reversed ranges', async () => {
    await http()
      .get(statistics)
      .query({ from: range.to, to: range.from })
      .expect(400);
  });
});
