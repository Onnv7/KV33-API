import {
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  FacilityStatus,
  InspectionType,
  OwnerType,
  Role,
} from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import {
  ReportError,
  type ReportStore,
  type StoredReport,
  type StoredSchedule,
} from '../application/report-port';
import { ReportService } from '../application/report-service';
import { isValidVisitDay } from '../domain/report-rules';
import type { WindowSettings } from '../domain/report-window';
import { ReportController } from './report.controller';

const path = '/api/report';
const itemPath = `${path}/inspection-1`;
const range = { from: '2026-12-23', to: '2026-12-25' };
const actorId = 'officer-1';
const schedule: StoredSchedule = {
  id: 'inspection-1',
  officerId: actorId,
  officerName: 'Officer One',
  facility: {
    id: 'facility-1',
    name: 'Facility One',
    address: 'Street One',
    ward: 'Ward One',
    pc07RecordCode: null,
    ownerType: OwnerType.ORGANIZATION,
    group: 1,
    inAppendix7: true,
  },
  type: InspectionType.PERIODIC,
  scheduledOn: '2026-12-24',
  postponed: false,
};
const report: StoredReport = {
  ...schedule,
  inspectedOn: null,
  reportedOn: '2026-12-25',
  facilityStatus: null,
  insuranceRequired: null,
  hasInsurance: null,
  coordinatingAgencies: [],
  guidelineCount: null,
  note: null,
  hasPenalty: true,
  lastUpdate: { by: 'Editor', at: '2026-12-24T17:00:00.000Z' },
};
const reportBody = {
  inspectedOn: '2026-12-24',
  facilityStatus: FacilityStatus.ACTIVE,
  insuranceRequired: false,
  hasInsurance: true,
  guidelineCount: 2,
  coordinatingAgencyIds: [],
};

describe('Report HTTP contract', () => {
  let app: INestApplication<import('node:http').Server>;
  let role: Role | undefined;
  let now: Date;
  let windowSettings: WindowSettings | null;
  const store = {
    pending: jest.fn<
      ReturnType<ReportStore['pending']>,
      Parameters<ReportStore['pending']>
    >(),
    list: jest.fn<
      ReturnType<ReportStore['list']>,
      Parameters<ReportStore['list']>
    >(),
    groups: jest.fn<
      ReturnType<ReportStore['groups']>,
      Parameters<ReportStore['groups']>
    >(),
    findAgencies: jest.fn<
      ReturnType<ReportStore['findAgencies']>,
      Parameters<ReportStore['findAgencies']>
    >(),
    addAgency: jest.fn<
      ReturnType<ReportStore['addAgency']>,
      Parameters<ReportStore['addAgency']>
    >(),
    renameAgency: jest.fn<
      ReturnType<ReportStore['renameAgency']>,
      Parameters<ReportStore['renameAgency']>
    >(),
    retireAgency: jest.fn<
      ReturnType<ReportStore['retireAgency']>,
      Parameters<ReportStore['retireAgency']>
    >(),
    findWindow: jest.fn<
      ReturnType<ReportStore['findWindow']>,
      Parameters<ReportStore['findWindow']>
    >(),
    saveWindow: jest.fn<
      ReturnType<ReportStore['saveWindow']>,
      Parameters<ReportStore['saveWindow']>
    >(),
    save: jest.fn<
      ReturnType<ReportStore['save']>,
      Parameters<ReportStore['save']>
    >(),
    remove: jest.fn<
      ReturnType<ReportStore['remove']>,
      Parameters<ReportStore['remove']>
    >(),
    setPostponed: jest.fn<
      ReturnType<ReportStore['setPostponed']>,
      Parameters<ReportStore['setPostponed']>
    >(),
  } satisfies ReportStore;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ReportController],
      providers: [
        JwtGuard,
        RoleGuard,
        {
          provide: ReportService,
          useValue: new ReportService(store, inspectionToday, () => now),
        },
      ],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          if (!role) throw new UnauthorizedException();
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: actorId,
            role,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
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

  beforeEach(() => {
    jest.resetAllMocks();
    role = Role.ADMIN;
    now = new Date('2026-12-25T03:00:00.000Z');
    windowSettings = null;
    store.findWindow.mockImplementation(() => Promise.resolve(windowSettings));
    store.saveWindow.mockImplementation((_id, settings) => {
      windowSettings = settings;
      return Promise.resolve();
    });
    store.pending.mockResolvedValue({ items: [schedule], totalItems: 1 });
    store.list.mockResolvedValue({ items: [report], totalItems: 1 });
    store.groups.mockResolvedValue({
      reports: [],
      schedules: [],
      agencies: [],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  const api = () => request(app.getHttpServer());
  const readers = [
    Role.ADMIN,
    Role.LEADER,
    Role.DEPUTY,
    Role.INSPECTION_OFFICER,
  ];
  const writers = [Role.ADMIN, Role.INSPECTION_OFFICER];
  const routes = [
    { method: 'get', url: path, allowed: readers },
    { method: 'get', url: `${path}/pending`, allowed: readers },
    { method: 'get', url: `${path}/summary`, allowed: readers, query: range },
    { method: 'get', url: `${path}/window`, allowed: readers },
    { method: 'get', url: `${path}/agencies`, allowed: readers },
    {
      method: 'post',
      url: `${path}/agencies`,
      allowed: [Role.ADMIN],
      body: { name: 'Agency' },
    },
    {
      method: 'put',
      url: `${path}/agencies/00000000-0000-4000-8000-000000000001`,
      allowed: [Role.ADMIN],
      body: { name: 'Agency' },
    },
    {
      method: 'delete',
      url: `${path}/agencies/00000000-0000-4000-8000-000000000001`,
      allowed: [Role.ADMIN],
    },
    {
      method: 'put',
      url: `${path}/window`,
      allowed: [Role.ADMIN],
      body: { openTime: '05:00', lockTime: '18:30' },
    },
    {
      method: 'put',
      url: `${path}/window/manual`,
      allowed: [Role.ADMIN],
      body: { isOpen: true },
    },
    { method: 'put', url: itemPath, allowed: writers, body: reportBody },
    { method: 'delete', url: itemPath, allowed: writers },
    { method: 'put', url: `${itemPath}/postponed`, allowed: writers },
    { method: 'delete', url: `${itemPath}/postponed`, allowed: writers },
  ] as const;

  describe.each(routes)('$method $url', (route) => {
    function send() {
      const call = api()[route.method](route.url);
      if ('body' in route) call.send(route.body);
      if ('query' in route) call.query(route.query);
      return call;
    }

    it('returns 401 without authentication', async () => {
      role = undefined;
      await send().expect(401);
    });

    it.each(Object.values(Role))('enforces access for %s', async (userRole) => {
      role = userRole;
      await send().expect(
        route.allowed.some((allowed) => allowed === userRole)
          ? route.method === 'post'
            ? 201
            : 200
          : 403,
      );
    });
  });

  it.each([
    ['forbidden', 730, 403],
    ['locked', 731, 400],
    ['not-due', 732, 400],
    ['has-result', 733, 400],
    ['has-penalty', 734, 400],
  ] as const)(
    'maps %s to report error %i',
    async (reason, subErrorCode, status) => {
      store.save.mockRejectedValueOnce(new ReportError(reason));
      await api()
        .put(itemPath)
        .send(reportBody)
        .expect(status)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            success: false,
            error: { subErrorCode },
          });
        });
    },
  );

  it.each(['2026-12-26', '2026-12-23'])(
    'rejects an out-of-range visit day %s',
    async (inspectedOn) => {
      store.save.mockImplementation((_actor, _id, fields, clock) => {
        if (
          !isValidVisitDay(
            fields.inspectedOn,
            schedule.scheduledOn,
            clock.today,
          )
        ) {
          return Promise.reject(new ReportError('invalid-date'));
        }
        return Promise.resolve();
      });
      await api()
        .put(itemPath)
        .send({ ...reportBody, inspectedOn })
        .expect(400);
      expect(store.save).toHaveBeenCalledTimes(1);
    },
  );

  it('rejects reversed window times in the service', async () => {
    await api()
      .put(`${path}/window`)
      .send({ openTime: '18:30', lockTime: '05:00' })
      .expect(400);
    expect(store.saveWindow).not.toHaveBeenCalled();
  });

  it('opens reporting manually after scheduled hours', async () => {
    now = new Date('2026-12-25T13:00:00.000Z');
    await api()
      .get(`${path}/window`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ data: { isOpen: false, manual: false } });
      });
    await api()
      .put(`${path}/window/manual`)
      .send({ isOpen: true })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ data: { isOpen: true, manual: true } });
      });
    expect(store.saveWindow.mock.calls).toEqual([
      [
        actorId,
        {
          openTime: '05:00',
          lockTime: '18:30',
          manualOpen: true,
          manualAt: now,
        },
      ],
    ]);
  });

  it.each([
    ['true', true],
    ['false', false],
    [undefined, false],
  ] as const)(
    'passes withPenalty=%s as %s',
    async (value: string | undefined, flag: boolean) => {
      const call = api().delete(itemPath);
      if (value !== undefined) call.query({ withPenalty: value });
      await call.expect(200);
      expect(store.remove).toHaveBeenCalledWith(
        { id: actorId, role },
        schedule.id,
        flag,
        { today: '2026-12-25', isOpen: true },
      );
    },
  );

  it('clears hasInsurance when insurance is not required', async () => {
    await api().put(itemPath).send(reportBody).expect(200);
    expect(store.save).toHaveBeenCalledWith(
      { id: actorId, role },
      schedule.id,
      { ...reportBody, hasInsurance: false },
      { today: '2026-12-25', isOpen: true },
    );
  });

  it('trims and collapses agency name spaces before storing', async () => {
    await api()
      .post(`${path}/agencies`)
      .send({ name: '  North   Shore   Agency  ' })
      .expect(201);
    expect(store.addAgency).toHaveBeenCalledWith('North Shore Agency');
  });

  it.each(['   ', 'x'.repeat(151)])(
    'rejects invalid agency name %s',
    async (name) => {
      await api().post(`${path}/agencies`).send({ name }).expect(400);
      expect(store.addAgency).not.toHaveBeenCalled();
    },
  );

  it('rejects a non UUID agencyId without calling the store', async () => {
    await api()
      .put(`${path}/agencies/not-a-uuid`)
      .send({ name: 'Agency' })
      .expect(400);
    await api().delete(`${path}/agencies/not-a-uuid`).expect(400);
    expect(store.renameAgency).not.toHaveBeenCalled();
    expect(store.retireAgency).not.toHaveBeenCalled();
  });

  it('maps duplicate agency errors to sub error 735', async () => {
    store.addAgency.mockRejectedValueOnce(new ReportError('duplicate-agency'));
    await api()
      .post(`${path}/agencies`)
      .send({ name: 'Agency' })
      .expect(400)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          success: false,
          error: { subErrorCode: 735 },
        });
      });
  });

  it.each([
    { coordinatingAgencyIds: undefined },
    { coordinatingAgencyIds: '00000000-0000-4000-8000-000000000001' },
    { coordinatingAgencyIds: ['not-a-uuid'] },
  ])('rejects invalid coordinatingAgencyIds %j', async (extra) => {
    await api()
      .put(itemPath)
      .send({ ...reportBody, ...extra })
      .expect(400);
    expect(store.save).not.toHaveBeenCalled();
  });

  it('passes valid coordinating agency ids to store.save', async () => {
    const coordinatingAgencyIds = ['00000000-0000-4000-8000-000000000001'];
    await api()
      .put(itemPath)
      .send({ ...reportBody, coordinatingAgencyIds })
      .expect(200);
    expect(store.save).toHaveBeenCalledWith(
      { id: actorId, role },
      schedule.id,
      { ...reportBody, coordinatingAgencyIds, hasInsurance: false },
      { today: '2026-12-25', isOpen: true },
    );
  });

  it('scopes all reads to the authenticated inspection officer', async () => {
    role = Role.INSPECTION_OFFICER;
    const officerId = 'officer-2';
    await api()
      .get(`${path}/pending`)
      .query({ officerId, page: 2, pageSize: 3, keyword: 'station' })
      .expect(200);
    await api()
      .get(path)
      .query({ officerId, onlyLate: true, ...range })
      .expect(200);
    await api()
      .get(`${path}/summary`)
      .query({ officerId, ...range })
      .expect(200);
    expect(store.pending).toHaveBeenCalledWith(
      { officerId: actorId, page: 2, pageSize: 3, keyword: 'station' },
      '2026-12-25',
    );
    expect(store.list).toHaveBeenCalledWith({
      officerId: actorId,
      page: 1,
      pageSize: 10,
      onlyLate: true,
      ...range,
    });
    expect(store.groups).toHaveBeenCalledWith(
      { officerId: actorId, ...range },
      '2026-12-25',
    );
  });

  it('keeps a supervisor’s requested officer filter', async () => {
    role = Role.LEADER;
    await api().get(path).query({ officerId: 'officer-2' }).expect(200);
    expect(store.list).toHaveBeenCalledWith({
      officerId: 'officer-2',
      page: 1,
      pageSize: 10,
    });
  });

  it.each([path, `${path}/summary`])(
    'rejects invalid and reversed days on %s',
    async (url) => {
      await api()
        .get(url)
        .query({ from: range.to, to: range.from })
        .expect(400);
      await api()
        .get(url)
        .query({ from: '2026-02-29', to: range.to })
        .expect(400);
      await api()
        .get(url)
        .query({ from: '2026-2-01', to: range.to })
        .expect(400);
      expect(store.list).not.toHaveBeenCalled();
      expect(store.groups).not.toHaveBeenCalled();
    },
  );

  it('requires both summary dates', async () => {
    await api().get(`${path}/summary`).query({ from: range.from }).expect(400);
    expect(store.groups).not.toHaveBeenCalled();
  });

  it('returns the summary for a supplied visit range', async () => {
    const counts = { officerId: actorId, officerName: schedule.officerName };
    store.groups.mockResolvedValue({
      reports: [
        {
          ...counts,
          type: schedule.type,
          group: 1,
          facilityStatus: null,
          visits: 1,
          late: 1,
          guidelines: 0,
          insuranceRequired: 0,
          insuranceBought: 0,
          insuranceMissing: 0,
        },
      ],
      schedules: [{ ...counts, postponed: 1, pending: 1 }],
      agencies: [],
    });
    await api()
      .get(`${path}/summary`)
      .query(range)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          data: {
            visits: 1,
            periodic: 1,
            group1: 1,
            late: 1,
            postponed: 1,
            pending: 1,
            officers: [
              {
                ...counts,
                visits: 1,
                late: 1,
                guidelines: 0,
                postponed: 1,
                pending: 1,
              },
            ],
          },
        });
      });
  });

  it('does not label a postponed report as late', async () => {
    store.list.mockResolvedValue({
      items: [{ ...report, postponed: true }],
      totalItems: 1,
    });
    await api()
      .get(path)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toHaveProperty('data.items.0.late', false);
      });
  });

  it.each([
    { page: 0 },
    { page: '1.5' },
    { pageSize: 0 },
    { pageSize: 101 },
    { keyword: 'x'.repeat(201) },
  ])('rejects invalid pagination or keyword input', async (query) => {
    await api().get(path).query(query).expect(400);
    await api().get(`${path}/pending`).query(query).expect(400);
    expect(store.list).not.toHaveBeenCalled();
    expect(store.pending).not.toHaveBeenCalled();
  });

  it('returns the pending row and derives its permissions from the service clock', async () => {
    role = Role.INSPECTION_OFFICER;
    await api()
      .get(`${path}/pending`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          success: true,
          data: {
            items: [{ ...schedule, canReport: true }],
            totalItems: 1,
            page: 1,
            pageSize: 10,
            totalPages: 1,
          },
        });
      });
    now = new Date('2026-12-25T13:00:00.000Z');
    await api()
      .get(`${path}/pending`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ data: { items: [{ canReport: false }] } });
      });
  });

  it.each(readers)(
    'returns legacy nulls and restricts lastUpdate for %s',
    async (userRole) => {
      role = userRole;
      const { lastUpdate, ...data } = report;
      await api()
        .get(path)
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            data: {
              items: [
                {
                  ...data,
                  late: true,
                  canReport:
                    userRole === Role.ADMIN ||
                    userRole === Role.INSPECTION_OFFICER,
                  canEdit:
                    userRole === Role.ADMIN ||
                    userRole === Role.INSPECTION_OFFICER,
                  canDelete: userRole === Role.ADMIN,
                },
              ],
            },
          });
          if (userRole === Role.ADMIN) {
            expect(body).toHaveProperty('data.items.0.lastUpdate', lastUpdate);
          } else {
            expect(body).not.toHaveProperty('data.items.0.lastUpdate');
          }
        });
    },
  );
});
