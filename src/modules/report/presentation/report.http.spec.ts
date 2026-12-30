import {
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FacilityStatus, Role } from '../../../shared/domain/enums';
import type { Facets } from '../application/facets';
import type { ReportFacetTotals } from '../application/report-port';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { PenaltyError } from '../../penalty/application/penalty-port';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import {
  ReportError,
  type ReportStore,
  type StoredReport,
  type StoredSchedule,
} from '../application/report-port';
import { ReportService } from '../application/report-service';
import {
  defaultWindow,
  type WindowSettings,
} from '../domain/report-window';
import { ReportController } from './report.controller';

const path = '/api/report';
const itemPath = `${path}/inspection-1`;
const range = { from: '2026-12-23', to: '2026-12-25' };
const emptyFacets: Facets<ReportFacetTotals> = {
  field: [],
  industry: [],
  ward: [],
  type: [],
  officer: [],
};
const actorId = 'officer-1';
const schedule: StoredSchedule = {
  id: 'inspection-1',
  officerId: actorId,
  officerName: 'Officer One',
  facilityValues: null,
  facilityStatus: null,
  facility: {
    id: 'facility-1',
    name: 'Facility One',
    address: 'Street One',
    ward: 'Ward One',
    pc07RecordCode: null,
  },
  type: { id: 'PERIODIC', name: 'Periodic' },
  scheduledOn: '2026-12-24',
  postponed: false,
};
const report: StoredReport = {
  ...schedule,
  reportedOn: '2026-12-25',
  facilityStatus: null,
  insuranceRequired: null,
  note: null,
  hasPenalty: true,
  penalty: {
    reportedOn: '2026-12-25',
    customValues: null,
    sourceSnapshot: null,
  },
  customValues: { column: 'saved' },
  sourceSnapshot: null,
  lastUpdate: { by: 'Editor', at: '2026-12-24T17:00:00.000Z' },
};
const reportBody = {
  facilityStatus: FacilityStatus.ACTIVE,
  insuranceRequired: false,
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
    findWindow: jest.fn<
      ReturnType<ReportStore['findWindow']>,
      Parameters<ReportStore['findWindow']>
    >(),
    updateWindow: jest.fn<
      ReturnType<ReportStore['updateWindow']>,
      Parameters<ReportStore['updateWindow']>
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
    windowSettings = { ...defaultWindow, manualOpen: true };
    store.findWindow.mockImplementation(() => Promise.resolve(windowSettings));
    store.updateWindow.mockImplementation((changes) => {
      windowSettings = { ...defaultWindow, ...windowSettings, ...changes };
      return Promise.resolve();
    });
    store.pending.mockResolvedValue({ items: [schedule], totalItems: 1 });
    store.list.mockResolvedValue({ items: [report], totalItems: 1 });
    store.groups.mockResolvedValue({
      reports: [],
      schedules: [],
      types: [],
      sumColumns: [],
      insuranceAvailable: false,
      facilityStatusColumn: null,
      days: [],
      facets: emptyFacets,
      columnFacets: [],
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  const api = () => request(app.getHttpServer());
  it.each([undefined, '550e8400-e29b-41d4-a716-446655440000'])(
    'accepts an optional string status id in the report request: %s',
    async (facilityStatus) => {
      const fields = {
        insuranceRequired: false,
        ...(facilityStatus === undefined ? {} : { facilityStatus }),
      };
      await api().put(itemPath).send(fields).expect(200);
      expect(store.save).toHaveBeenCalledWith(
        expect.anything(),
        'inspection-1',
        { ...fields, customValues: {} },
        expect.anything(),
      );
    },
  );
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
        route.allowed.some((allowed) => allowed === userRole) ? 200 : 403,
      );
    });
  });

  it('passes a nested penalty to the report writer', async () => {
    const penalty = {
      customValues: { first: ['a', 'b'] },
    };
    const customValues = { second: 0, third: null };
    await api()
      .put(itemPath)
      .send({ ...reportBody, penalty, customValues })
      .expect(200);
    expect(store.save).toHaveBeenCalledWith(
      { id: actorId, role },
      'inspection-1',
      {
        ...reportBody,
        note: undefined,
        penalty,
        customValues,
      },
      { today: '2026-12-25', isOpen: true },
    );
  });

  it('maps a nested penalty failure', async () => {
    store.save.mockRejectedValueOnce(new PenaltyError('invalid'));
    await api()
      .put(itemPath)
      .send({ ...reportBody, penalty: {} })
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({ error: { subErrorCode: 739 } }),
      );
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

  it('no longer accepts window times', async () => {
    await api()
      .put(`${path}/window`)
      .send({ openTime: '05:00', lockTime: '18:30' })
      .expect(400);
    expect(store.updateWindow).not.toHaveBeenCalled();
    expect(store.save).not.toHaveBeenCalled();
  });

  it('opens reporting manually after an automation lock', async () => {
    now = new Date('2026-12-25T13:00:00.000Z');
    const service = app.get(ReportService);
    await service.applyAutomation(false, new Date('2026-12-25T11:30:00.000Z'));
    await api()
      .get(`${path}/window`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          data: { isOpen: false, manual: false, nextChangeAt: null },
        });
      });
    await api()
      .put(`${path}/window/manual`)
      .send({ isOpen: true })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ data: { isOpen: true, manual: true } });
      });
    expect(store.updateWindow).toHaveBeenLastCalledWith(
      { manualOpen: true, manualAt: now, source: 'manual' },
      actorId,
    );
  });

  it('closes a manual opening on the next automation lock', async () => {
    const service = app.get(ReportService);
    await api().put(`${path}/window/manual`).send({ isOpen: true }).expect(200);
    const at = new Date('2026-12-25T11:30:00.000Z');
    await service.applyAutomation(false, at);
    await service.setNextChange(new Date('2026-12-25T22:00:00.000Z'));
    await expect(service.window()).resolves.toMatchObject({
      isOpen: false,
      manual: false,
      nextChangeAt: '2026-12-25T22:00:00.000Z',
    });
    expect(windowSettings).toMatchObject({
      manualOpen: false,
      manualAt: at,
      source: 'automation',
    });
    await expect(service.clock()).resolves.toMatchObject({ isOpen: false });
  });

  it('mirrors the card times without checking their order', async () => {
    const service = app.get(ReportService);
    await service.setTimes({ openTime: '19:00', lockTime: '06:00' });
    await expect(service.window()).resolves.toMatchObject({
      openTime: '19:00',
      lockTime: '06:00',
    });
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

  it('processes omitted custom values as an empty change set', async () => {
    await api().put(itemPath).send(reportBody).expect(200);
    expect(store.save).toHaveBeenCalledWith(
      { id: actorId, role },
      schedule.id,
      { ...reportBody, customValues: {} },
      { today: '2026-12-25', isOpen: true },
    );
  });

  it('accepts the converted fields only through customValues', async () => {
    const customValues = {
      insurance: true,
      agency: ['agency-id'],
      guidelines: 2,
    };
    await api()
      .put(itemPath)
      .send({
        ...reportBody,
        customValues,
        hasInsurance: true,
        coordinatingAgencyIds: ['legacy-agency'],
        guidelineCount: 9,
      })
      .expect(200);
    expect(store.save).toHaveBeenCalledWith(
      { id: actorId, role },
      schedule.id,
      { ...reportBody, customValues },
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
      .query({
        officerId,
        officer: officerId,
        industry: 'unknown-id',
        onlyLate: true,
        ...range,
      })
      .expect(200);
    await api()
      .get(`${path}/summary`)
      .query({
        officerId,
        officer: officerId,
        industry: 'unknown-id',
        ...range,
      })
      .expect(200);
    expect(store.pending).toHaveBeenCalledWith(
      { officerId: [actorId], page: 2, pageSize: 3, keyword: 'station' },
      '2026-12-25',
    );
    expect(store.list).toHaveBeenCalledWith({
      officerId: [actorId],
      officer: [officerId],
      industry: ['unknown-id'],
      page: 1,
      pageSize: 10,
      onlyLate: true,
      ...range,
    });
    expect(store.groups).toHaveBeenCalledWith(
      {
        officerId: [actorId],
        officer: [officerId],
        industry: ['unknown-id'],
        ...range,
      },
      '2026-12-25',
    );
  });

  it('keeps a supervisor’s requested officer filter', async () => {
    role = Role.LEADER;
    await api().get(path).query({ officerId: 'officer-2' }).expect(200);
    expect(store.list).toHaveBeenCalledWith({
      officerId: ['officer-2'],
      page: 1,
      pageSize: 10,
    });
  });

  it('passes repeated filters and report column filters to the store', async () => {
    role = Role.LEADER;
    await api()
      .get(
        `${path}?officerId=a&officerId=b&type=none&type=t&penalty=true&postponed=false&facilityStatus=ACTIVE&facilityStatus=none&source=ward:A`,
      )
      .expect(200);
    expect(store.list).toHaveBeenCalledWith({
      officerId: ['a', 'b'],
      type: ['none', 't'],
      penalty: ['true'],
      postponed: ['false'],
      facilityStatus: ['ACTIVE', 'none'],
      source: ['ward:A'],
      page: 1,
      pageSize: 10,
    });
    await api()
      .get(`${path}/pending?pendingStatus=overdue&pendingStatus=today`)
      .expect(200);
    expect(store.pending).toHaveBeenCalledWith(
      { pendingStatus: ['overdue', 'today'], page: 1, pageSize: 10 },
      '2026-12-25',
    );
  });

  it.each(['pending', 'postponed', undefined])(
    'passes the scheduled day range and facets to the pending store (%s)',
    async (state) => {
      role = Role.LEADER;
      const filters = {
        ...range,
        officerId: 'officer-2',
        field: 'field-1',
        industry: 'industry-1',
        ward: 'Ward One',
        type: 'PERIODIC',
        officer: 'officer-2',
        columns: [
          'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa:true',
          'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb:none',
        ],
      };
      await api()
        .get(`${path}/pending`)
        .query({ ...filters, ...(state && { state }), page: 2, pageSize: 3 })
        .expect(200);
      expect(store.pending).toHaveBeenCalledWith(
        {
          ...filters,
          officerId: [filters.officerId],
          field: [filters.field],
          industry: [filters.industry],
          ward: [filters.ward],
          type: [filters.type],
          officer: [filters.officer],
          state,
          page: 2,
          pageSize: 3,
        },
        '2026-12-25',
      );
    },
  );

  it('documents the schedule range, states, and facets for the pending endpoint', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    expect(document.paths[`${path}/pending`].get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'from',
          required: false,
          schema: { type: 'string', format: 'date' },
        }),
        expect.objectContaining({
          name: 'to',
          required: false,
          schema: { type: 'string', format: 'date' },
        }),
        expect.objectContaining({
          name: 'state',
          required: false,
          schema: {
            type: 'string',
            enum: ['pending', 'postponed'],
            default: 'pending',
          },
        }),
        expect.objectContaining({ name: 'columns', required: false }),
      ]),
    );
  });

  it.each([
    { from: range.from },
    { to: range.to },
    { from: range.to, to: range.from },
    { from: '2026-02-29', to: range.to },
    { from: range.from, to: '2026-12-25T00:00:00Z' },
    { from: '', to: '' },
    { state: 'reported' },
  ])('rejects invalid pending range or state (%j)', async (query) => {
    await api().get(`${path}/pending`).query(query).expect(400);
    expect(store.pending).not.toHaveBeenCalled();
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
    const facets = {
      ...emptyFacets,
    };
    store.groups.mockResolvedValue({
      reports: [
        {
          ...counts,

          facilityStatus: null,
          visits: 1,
          late: 1,
          sums: {},
          insurance: null,
        },
      ],
      schedules: [{ ...counts, postponed: 1, pending: 1 }],
      types: [],
      sumColumns: [],
      insuranceAvailable: false,
      facilityStatusColumn: null,
      days: [{ day: '2026-12-25', visits: 1, late: 1, sums: {} }],
      facets,
      columnFacets: [],
    });
    await api()
      .get(`${path}/summary`)
      .query(range)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          data: {
            visits: 1,
            insurance: null,
            sums: {},
            sumColumns: [],
            facets,
            columnFacets: [],
            facilityStatuses: [],

            late: 1,
            byDay: [{ day: '2026-12-25', visits: 1, late: 1 }],
            postponed: 1,
            pending: 1,
            officers: [
              {
                ...counts,
                visits: 1,
                late: 1,
                sums: {},
                postponed: 1,
                pending: 1,
              },
            ],
          },
        });
      });
  });

  it.each(['columns=bad', 'source=name:A', `ward=${'a'.repeat(101)}`])(
    'rejects invalid facet filters on all list and summary endpoints (%s)',
    async (filter) => {
      await api().get(`${path}?${filter}`).expect(400);
      await api().get(`${path}/summary?${filter}`).query(range).expect(400);
      await api().get(`${path}/pending?${filter}`).expect(400);
      expect(store.list).not.toHaveBeenCalled();
      expect(store.groups).not.toHaveBeenCalled();
      expect(store.pending).not.toHaveBeenCalled();
    },
  );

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

  it('preserves the pending response shape for previously reported postponed schedules', async () => {
    role = Role.INSPECTION_OFFICER;
    const row = { ...schedule, postponed: true };
    const stored = { ...row, reportedOn: '2026-12-24' };
    store.pending.mockResolvedValue({ items: [stored], totalItems: 1 });
    await api()
      .get(`${path}/pending`)
      .query({ state: 'postponed' })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toHaveProperty('data.items', [
          { ...row, canReport: false },
        ]);
      });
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
    await app
      .get(ReportService)
      .applyAutomation(false, new Date('2026-12-25T11:30:00.000Z'));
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
                  canPenalize:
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
