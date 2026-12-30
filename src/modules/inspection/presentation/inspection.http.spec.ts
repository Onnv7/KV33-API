import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { importBodyParser } from './import-body-parser';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import type { Server } from 'node:http';
import type { Actor } from '../domain/inspection-schedule';
import {
  Global,
  Module,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { AccountEntity } from '../../../database/entities/account.entity';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { InspectionRepository } from '../infrastructure/inspection.repository';
import { InspectionModule } from '../inspection.module';
import { inspectionToday } from '../infrastructure/inspection-clock';

@Global()
@Module({
  providers: [BatchRepository, InspectionRepository],
  exports: [BatchRepository, InspectionRepository],
})
class TestRepositoryModule {}

describe('Inspection HTTP contract', () => {
  let app: INestApplication<Server>;
  let currentRole: Role;
  const path = '/api/inspection';
  const item = path + '/i';
  const http = () => request(app.getHttpServer());
  const officer = Role.INSPECTION_OFFICER;
  const yesterday = inspectionToday(new Date(Date.now() - 86400000));
  const entry = { date: yesterday, facilityId: 'f' };
  const body = {
    typeId: 'PERIODIC',
    inspectionRegisterList: [entry],
  };
  const builder = {
    innerJoin: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    select: jest.fn(),
    addSelect: jest.fn(),
    getRawMany: jest.fn(),
    getExists: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    getMany: jest.fn(),
    setLock: jest.fn(),
  };
  const repo = {
    createQueryBuilder: () => builder,
    create: (value: unknown) => value,
    save: jest.fn(),
    findOneOrFail: jest.fn(),
  };
  const manager = {
    findOne: jest.fn(),
    find: jest.fn(),
    existsBy: jest.fn(),
    findBy: jest.fn(),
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
      getRepository: () => repo,
      transaction: (
        first: string | ((m: typeof manager) => unknown),
        work?: (m: typeof manager) => unknown,
      ) => (typeof first === 'string' ? work : first)(manager),
    },
    findOne: jest.fn(),
  };
  const dates = [
    { id: 'old', date: new Date('2020-01-01T00:00:00') },
    { id: 'latest', date: new Date('2020-01-02T00:00:00') },
  ];
  const row = {
    type: { id: 'PERIODIC', name: 'Periodic' },
    id: 'i',
    account: { id: 'u' },
    facility: { id: 'f' },
    updatedAt: new Date('2026-12-01T00:00:00Z'),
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
            role: currentRole,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    app.setGlobalPrefix('api');
    app.use(path + '/import', importBodyParser);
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
    currentRole = officer;
    owner = 'u';
    result = { ...row };
    locks.length = 0;
    repository.findOne.mockResolvedValue(row);
    manager.findBy.mockResolvedValue([
      { id: 'PERIODIC' },
      { id: 'UNSCHEDULED' },
    ]);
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
        if (entity === FacilityEntity)
          return { id: 'f', facilityStatus: 'ACTIVE' };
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
    builder.select.mockReturnThis();
    builder.addSelect.mockReturnThis();
    builder.getRawMany.mockResolvedValue([]);
    builder.where.mockReturnThis();
    builder.andWhere.mockReturnThis();
    builder.innerJoin.mockReturnThis();
    builder.getExists.mockResolvedValue(false);
    builder.orderBy.mockReturnThis();
    builder.addOrderBy.mockReturnThis();
    builder.getMany.mockResolvedValue([]);
    builder.setLock.mockReturnThis();
  });
  const post = (data: object = body) =>
    http()
      .post(path + '/register')
      .send(data);
  const patch = (data: object) => http().patch(item).send(data);
  const remove = () => http().delete(item);
  const invalid = ({ body: response }: request.Response) => {
    expect(response).toMatchObject({
      error: { errorCode: ErrorResponseData.DATA_SEND_INVALID.errorCode },
    });
  };
  const error =
    (code: number) =>
    ({ body: response }: request.Response) => {
      expect(response).toMatchObject({ error: { subErrorCode: code } });
    };

  it.each([Role.ADMIN, Role.LEADER, officer])(
    'lists results and gates editor for %s',
    async (role) => {
      currentRole = role;
      const report = {
        inspectedOn: yesterday,
        facilityStatus: 'ACTIVE',
        note: 'Report',
      };
      repository.getInspectionScheduleList.mockResolvedValue([
        [
          {
            ...row,
            ...report,
            facility: { id: 'f', pc07RecordCode: 'PC07' },
            reportedAt: new Date(),
            editedBy: { profile: { firstName: 'An', lastName: 'Test' } },
          },
          row,
        ],
        2,
      ]);
      const response = await http()
        .get(role === officer ? path + '/mine' : path)
        .query({ page: 1, pageSize: 10 })
        .expect(200);
      expect(response.body).toMatchObject({
        data: {
          facilityList: [
            {
              facility: { pc07RecordCode: 'PC07' },
              result: { ...report, facilityStatus: null },
            },
            { result: null },
          ],
        },
      });
      if (role === Role.ADMIN) {
        expect(response.body).toMatchObject({
          data: {
            facilityList: [
              {
                lastUpdate: { by: 'An Test', at: row.updatedAt.toISOString() },
              },
              { lastUpdate: { by: null, at: row.updatedAt.toISOString() } },
            ],
          },
        });
      } else
        for (const index of [0, 1])
          expect(response.body).not.toHaveProperty(
            'data.facilityList.' + index + '.lastUpdate',
          );
    },
  );

  it('rejects registering or switching to a hidden type', async () => {
    manager.findBy.mockResolvedValue([]);
    const registration = await http()
      .post(path + '/register')
      .send(body)
      .expect(400);
    const change = await http()
      .patch(item)
      .send({ typeId: 'HIDDEN' })
      .expect(400);
    for (const response of [registration, change])
      expect(response.body).toMatchObject({ error: { subErrorCode: 737 } });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('returns visible custom facility values on inspection schedule rows', async () => {
    builder.getMany.mockResolvedValue([
      {
        id: 'text',
        label: 'Visible text',
        type: 'TEXT',
        required: false,
        hidden: false,
      },
    ]);
    repository.getInspectionScheduleList.mockResolvedValue([
      [
        {
          ...row,
          facility: {
            ...row.facility,
            customValues: { text: 'Value', hidden: 'Hidden value' },
          },
        },
      ],
      1,
    ]);
    const response = await http()
      .get(path + '/mine')
      .query({ page: 1, pageSize: 10 })
      .expect(200);
    expect(response.body).toHaveProperty('data.facilityList.0.facilityValues', {
      text: 'Value',
    });
    expect(builder.andWhere).toHaveBeenCalledWith('column.hidden = 0');
  });

  describe('schedule import', () => {
    const input = { ...entry, typeId: body.typeId, note: ' Notes ' };
    const send = (entries: object[], dryRun = false) =>
      http()
        .post(path + '/import')
        .send({ dryRun, entries });
    function setup(owners: Record<string, string | null> = { f: 'u' }) {
      manager.find
        .mockResolvedValueOnce(
          Object.entries(owners).map(([id, user]) => ({
            id,
            managementHistoryList: [
              { batch: { id: 'batch' }, account: user ? { id: user } : null },
            ],
          })),
        )
        .mockResolvedValueOnce(
          ['u', 'b', 'inactive', 'other'].map((id) => ({
            id,
            status:
              id === 'inactive' ? AccountStatus.INACTIVE : AccountStatus.ACTIVE,
          })),
        )
        .mockResolvedValueOnce([{ id: 'u' }, { id: 'b' }]);
    }
    it('accepts 500 full-length Vietnamese notes', async () => {
      const entries = Array.from({ length: 500 }, (_, index) => ({
        ...input,
        facilityId: String(index).padStart(36, '0'),
        note: '\u1ec7'.repeat(1000),
      }));
      setup(Object.fromEntries(entries.map((e) => [e.facilityId, 'u'])));
      const res = await send(entries, true).expect(200);
      expect(res.body).toMatchObject({ data: { created: 0, errors: [] } });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('uses the registration error when the batch is closed', async () => {
      manager.findOne.mockResolvedValueOnce(null);
      await send([input]).expect(
        error(ErrorResponseData.INSPECTION_BATCH_CLOSED.subErrorCode),
      );
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('previews without saving', async () => {
      setup();
      const res = await send([input], true).expect(200);
      expect(res.body).toMatchObject({ data: { created: 0, errors: [] } });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it.each([Role.ADMIN, officer])(
      'creates as %s with explicit editor',
      async (role) => {
        currentRole = role;
        const user = role === Role.ADMIN ? 'b' : 'u';
        setup({ f: user });
        const res = await send([input]).expect(200);
        expect(res.body).toMatchObject({ data: { created: 1, errors: [] } });
        expect(manager.find).toHaveBeenCalledWith(
          AccountEntity,
          expect.objectContaining({
            lock: { mode: 'pessimistic_write' },
            order: { id: 'ASC' },
          }),
        );
        expect(manager.find.mock.invocationCallOrder[1]).toBeLessThan(
          builder.getRawMany.mock.invocationCallOrder[0],
        );
        expect(repo.save).toHaveBeenCalledWith([
          {
            account: { id: user },
            editedBy: { id: 'u' },
            facility: { id: 'f' },
            registrationNote: 'Notes',
            type: { id: input.typeId },
            inspectionRescheduleList: [
              { date: new Date(input.date + 'T00:00:00') },
            ],
            scheduleValues: null,
          },
        ]);
      },
    );
    it('lets an admin assign another officer than the manager', async () => {
      currentRole = Role.ADMIN;
      setup({ f: 'u' });
      await send([{ ...input, accountId: 'b' }]).expect(200);
      expect(repo.save).toHaveBeenCalledWith([
        expect.objectContaining({ account: { id: 'b' } }),
      ]);
    });
    it('keeps an officer from registering for somebody else', async () => {
      setup({ f: 'u' });
      const res = await send([{ ...input, accountId: 'b' }]).expect(200);
      expect(res.body).toMatchObject({
        data: { created: 0, errors: [{ index: 0, reason: 'unmanaged' }] },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('reports the column of an invalid custom value', async () => {
      setup();
      builder.getMany.mockResolvedValue([
        {
          id: 'count',
          tableName: 'schedule',
          label: 'Số người',
          type: 'INTEGER',
          required: true,
          hidden: false,
        },
      ]);
      const res = await send([input]).expect(200);
      expect(res.body).toMatchObject({
        data: {
          created: 0,
          errors: [{ index: 0, reason: 'invalid-values', column: 'Số người' }],
        },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('rejects a hidden or missing type', async () => {
      setup();
      manager.findBy.mockResolvedValue([]);
      const { body: response } = (await send([input]).expect(200)) as {
        body: unknown;
      };
      expect(response).toMatchObject({
        data: {
          created: 0,
          errors: [{ index: 0, reason: 'type-unavailable' }],
        },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('rejects all rows if any are invalid, unmanaged, missing or repeated', async () => {
      setup({ f: 'u', g: 'b' });
      const res = await send([
        input,
        { ...input, typeId: 'UNSCHEDULED' },
        { ...input, date: '2026-02-31' },
        { ...input, facilityId: 'g' },
        { ...input, facilityId: 'gone' },
      ]).expect(200);
      expect(res.body).toMatchObject({
        data: {
          created: 0,
          errors: [
            { index: 1, reason: 'duplicate' },
            { index: 2, reason: 'invalid-date' },
            { index: 3, reason: 'unmanaged' },
            { index: 4, reason: 'facility-unavailable' },
          ],
        },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('rejects an officer importing facilities managed by someone else', async () => {
      setup({ f: 'b' });
      const res = await send([input]).expect(200);
      expect(res.body).toMatchObject({
        data: { created: 0, errors: [{ index: 0, reason: 'unmanaged' }] },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('imports for the managing officer when the actor is admin', async () => {
      currentRole = Role.ADMIN;
      setup({ f: 'b' });
      const res = await send([input]).expect(200);
      expect(res.body).toMatchObject({ data: { created: 1, errors: [] } });
      expect(repo.save.mock.calls).toMatchObject([
        [[{ account: { id: 'b' }, facility: { id: 'f' } }]],
      ]);
    });
    it('reports unavailable managers and existing schedules for admins', async () => {
      currentRole = Role.ADMIN;
      setup({ f: 'b', g: null, h: 'inactive', j: 'other' });
      builder.getRawMany.mockResolvedValue([
        { accountId: 'b', facilityId: 'f', day: input.date },
      ]);
      const res = await send(
        ['f', 'g', 'h', 'j'].map((facilityId) => ({ ...input, facilityId })),
      ).expect(200);
      expect(res.body).toMatchObject({
        data: {
          created: 0,
          errors: [
            { index: 0, reason: 'duplicate' },
            ...[1, 2, 3].map((index) => ({
              index,
              reason: 'officer-unavailable',
            })),
          ],
        },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });
    it('rejects malformed bodies before reading facilities', async () => {
      for (const entries of [
        [],
        [{ ...input, date: 'bad' }],
        [{ ...input, note: 'x'.repeat(1001) }],
        Array.from({ length: 501 }, () => input),
      ])
        await send(entries).expect(400);
      expect(manager.find).not.toHaveBeenCalled();
    });
    it('forbids leaders', async () => {
      currentRole = Role.LEADER;
      await send([input]).expect(403);
    });
  });
  it('registers yesterday', async () => {
    await post().expect(201);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('forbids an officer registering a facility they do not manage', async () => {
    owner = 'v';
    await post()
      .expect(403)
      .expect(error(ErrorResponseData.INSPECTION_FORBIDDEN.subErrorCode));
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('forbids an officer when any facility in the request is unmanaged', async () => {
    manager.find.mockResolvedValue([
      {
        id: 'f',
        managementHistoryList: [
          { batch: { id: 'batch' }, account: { id: 'u' } },
        ],
      },
      {
        id: 'g',
        managementHistoryList: [
          { batch: { id: 'batch' }, account: { id: 'v' } },
        ],
      },
    ]);
    await post({
      ...body,
      inspectionRegisterList: [entry, { ...entry, facilityId: 'g' }],
    }).expect(403);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('registers for an officer as admin', async () => {
    currentRole = Role.ADMIN;
    await post({ ...body, accountId: 'v' }).expect(201);
    expect(repo.save.mock.calls).toMatchObject([
      [{ account: { id: 'v' }, editedBy: { id: 'u' } }],
    ]);
  });
  it('lets admin register any facility of the batch for any officer', async () => {
    currentRole = Role.ADMIN;
    owner = 'x';
    await post({ ...body, accountId: 'v' }).expect(201);
    expect(repo.save.mock.calls).toMatchObject([
      [{ account: { id: 'v' }, facility: { id: 'f' } }],
    ]);
  });
  it('rejects an unknown account for admin as invalid', async () => {
    currentRole = Role.ADMIN;
    manager.findOne.mockImplementation((entity: unknown) =>
      entity === BatchEntity ? { id: 'batch' } : null,
    );
    await post({ ...body, accountId: 'missing' })
      .expect(400)
      .expect(invalid);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('requires an officer for admin', async () => {
    currentRole = Role.ADMIN;
    await post().expect(400);
  });
  it('rejects non-officers', async () => {
    currentRole = Role.ADMIN;
    manager.exists.mockResolvedValue(false);
    await post({ ...body, accountId: 'v' })
      .expect(400)
      .expect(invalid);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('rejects registering for another officer', async () => {
    await post({ ...body, accountId: 'v' }).expect(403);
  });
  it('blocks leader writes', async () => {
    currentRole = Role.LEADER;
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
    expect(manager.update).toHaveBeenCalledWith(InspectionEntity, 'i', {
      editedBy: { id: 'u' },
      updatedAt: expect.any(Date) as unknown,
    });
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('clears a note without colliding with itself', async () => {
    await patch({ date: '2020-01-02', note: '' }).expect(200);
    expect(manager.update).toHaveBeenCalledWith(InspectionEntity, 'i', {
      editedBy: { id: 'u' },
      updatedAt: expect.any(Date) as unknown,
      registrationNote: '',
    });
  });
  it('rejects another schedule on the requested day', async () => {
    builder.getExists.mockResolvedValue(true);
    await patch({ date: yesterday }).expect(error(602));
  });
  it('locks both owners in order and checks destination duplicates', async () => {
    currentRole = Role.ADMIN;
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
    currentRole = officer;
    result = { ...row, account: { id: 'v' } };
    await remove().expect(error(720));
    expect(manager.delete).not.toHaveBeenCalled();
  });
  it('protects results read after locking', async () => {
    result.reportedAt = new Date();
    await patch({ note: 'x' }).expect(error(721));
    currentRole = Role.ADMIN;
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
    currentRole = Role.ADMIN;
    manager.findOne.mockResolvedValueOnce({
      id: 'u',
      status: AccountStatus.INACTIVE,
    });
    await patch({ accountId: 'v' }).expect(200);
    expect(manager.update).toHaveBeenCalledWith(InspectionEntity, 'i', {
      editedBy: { id: 'u' },
      updatedAt: expect.any(Date) as unknown,
      account: { id: 'v' },
    });
    expect(builder.andWhere).toHaveBeenCalledWith('inspection.id <> :exclude', {
      exclude: 'i',
    });
  });
  it('rejects inactive assignees', async () => {
    currentRole = Role.ADMIN;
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
      currentRole = role;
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
