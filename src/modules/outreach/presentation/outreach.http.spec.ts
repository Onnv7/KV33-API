import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request, { type Response } from 'supertest';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { mergeCustomValues } from '../../table-column/domain/merge-custom-values';
import type { TableColumn } from '../../table-column/domain/table-column';
import type {
  OutreachStore,
  OutreachTransaction,
  StoredOutreach,
} from '../application/outreach-port';
import { OutreachService } from '../application/outreach-service';
import { OutreachController } from './outreach.controller';
import type {
  OutreachPageResponse,
  OutreachResponse,
} from './outreach.swagger';

type OutreachHttpBody = {
  data: OutreachResponse & OutreachPageResponse;
  error: { errorMessage: string; subErrorCode: number };
};

const today = '2026-12-27';
const yesterday = '2026-12-26';
const timestamp = '2026-12-27T08:00:00.000Z';
const sessionsId = '11223344-1234-1234-1234-123456789012';
const formsId = '22334455-1234-1234-1234-123456789012';
const directId = '33445566-1234-1234-1234-123456789012';
const filter = `${formsId}:${directId}`;
const totals = { rows: 1, facilities: 1, sums: { [sessionsId]: 2 } };
const summary = {
  totals,
  byOfficer: [{ officerId: 'officer', officerName: 'Officer', ...totals }],
  byWard: [{ ward: 'Ward 1', ...totals }],
  byDay: [{ day: today, ...totals }],
  sumColumns: [{ id: sessionsId, label: 'Số buổi', type: 'INTEGER' as const }],
  columnFacets: [],
};
const values = { [sessionsId]: 2, [formsId]: [directId] };
const body = {
  day: today,
  organisationName: 'Acme',
  ward: 'Ward 1',
  customValues: values,
};
const seed: StoredOutreach = {
  id: 'entry',
  day: today,
  officerId: 'officer',
  officerName: 'Officer',
  facilityId: null,
  facilityValues: null,
  organisationName: 'Acme',
  ward: 'Ward 1',
  customValues: values,
  createdAt: new Date(timestamp),
  updatedAt: new Date(timestamp),
  lastUpdate: { by: 'Officer', at: timestamp },
};
const customColumns = [
  {
    id: sessionsId,
    type: 'INTEGER',
    label: 'Số buổi',
    required: true,
    rules: { min: 0, max: 1_000_000 },
    options: [],
  },
  {
    id: formsId,
    type: 'MULTI_SELECT',
    label: 'Hình thức',
    required: false,
    rules: {},
    options: [{ id: directId, label: 'Trực tiếp', hidden: false }],
  },
] satisfies Partial<TableColumn>[];
const columns: TableColumn[] = customColumns.map((column) => ({
  builtin: false,
  sourceKey: null,
  hidden: false,
  locked: false,
  fields: [],
  color: null,
  groupId: null,
  role: null,
  linkedRole: null,
  ...column,
}));

describe('outreach HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role;
  let isOpen: boolean;
  let rows: StoredOutreach[];
  const transaction: OutreachTransaction = {
    find: (id) => Promise.resolve(rows.find((row) => row.id === id) ?? null),
    officer: (id) => {
      if (id === 'officer')
        return Promise.resolve({
          role: Role.INSPECTION_OFFICER,
          status: AccountStatus.ACTIVE,
        });
      if (id === 'leader')
        return Promise.resolve({
          role: Role.LEADER,
          status: AccountStatus.ACTIVE,
        });
      if (id === 'inactive')
        return Promise.resolve({
          role: Role.INSPECTION_OFFICER,
          status: AccountStatus.INACTIVE,
        });
      return Promise.resolve(null);
    },
    facilityName: (id) =>
      Promise.resolve(id === 'facility' ? 'Linked facility' : null),
    organisationRules: () =>
      Promise.resolve({
        fields: { organisationName: { maxLength: 10 } },
      }),
    save: (previous, fields, actorId, changes) => {
      const id = previous?.id;
      const row: StoredOutreach = {
        ...seed,
        ...fields,
        id: id ?? 'new',
        customValues: mergeCustomValues(
          columns,
          previous?.customValues ?? null,
          changes ?? {},
        ),
        lastUpdate: { by: actorId, at: timestamp },
      };
      rows = [...rows.filter((entry) => entry.id !== id), row];
      return Promise.resolve(row);
    },
    remove: (id) => {
      rows = rows.filter((row) => row.id !== id);
      return Promise.resolve();
    },
  };
  const list = jest.fn<
    ReturnType<OutreachStore['list']>,
    Parameters<OutreachStore['list']>
  >(() => Promise.resolve({ items: rows, totalItems: rows.length }));
  const summarize = jest.fn<
    ReturnType<OutreachStore['summary']>,
    Parameters<OutreachStore['summary']>
  >(() => Promise.resolve(summary));
  const store: OutreachStore = {
    list,
    summary: summarize,
    officers: jest.fn(() =>
      Promise.resolve([
        { id: 'firefighter', fullName: 'Firefighter Officer' },
        { id: 'inspector', fullName: 'Inspection Officer' },
      ]),
    ),
    change: (work) => work(transaction),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OutreachController],
      providers: [
        {
          provide: OutreachService,
          useValue: new OutreachService(store, () =>
            Promise.resolve({ today, isOpen }),
          ),
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              context.switchToHttp().getRequest<{ user?: unknown }>().user = {
                id: role === Role.ADMIN ? 'admin' : 'officer',
                role,
              };
              return true;
            },
          },
        },
        { provide: APP_GUARD, useClass: RoleGuard },
      ],
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(
      new ExceptionHandlerFilter(),
      new AppExceptionHandlerFilter(),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  beforeEach(() => {
    role = Role.INSPECTION_OFFICER;
    isOpen = true;
    rows = [seed];
    jest.clearAllMocks();
  });

  afterAll(async () => app.close());

  it.each([Role.ADMIN, Role.LEADER, Role.DEPUTY])(
    'lists outreach officers for %s',
    async (reader) => {
      role = reader;
      await request(app.getHttpServer())
        .get('/outreach/officers')
        .expect(200)
        .expect(({ body }: Response) => {
          expect((body as OutreachHttpBody).data).toEqual([
            { id: 'firefighter', fullName: 'Firefighter Officer' },
            { id: 'inspector', fullName: 'Inspection Officer' },
          ]);
        });
    },
  );

  it.each([Role.INSPECTION_OFFICER])(
    'rejects outreach officer list for %s',
    async (reader) => {
      role = reader;
      await request(app.getHttpServer()).get('/outreach/officers').expect(403);
    },
  );

  it.each(Object.values(Role))(
    'lists and summarizes with report scope for %s',
    async (reader) => {
      role = reader;
      const officerId =
        reader === Role.INSPECTION_OFFICER ? 'officer' : 'other';
      const writable = reader !== Role.LEADER && reader !== Role.DEPUTY;
      const query = {
        from: today,
        to: today,
        officerId: 'other',
        ward: 'Ward 1',
        columns: filter,
      };
      await request(app.getHttpServer())
        .get('/outreach')
        .query({ ...query, search: 'Acme', page: 2, pageSize: 5 })
        .expect(200)
        .expect(({ body }: Response) => {
          expect(body).toMatchObject({
            success: true,
            data: {
              items: [
                {
                  id: 'entry',
                  canEdit: writable,
                  canDelete: writable,
                  createdAt: timestamp,
                  updatedAt: timestamp,
                },
              ],
              totalItems: 1,
              page: 2,
              pageSize: 5,
              totalPages: 1,
            },
          });
          const row = (body as OutreachHttpBody).data.items[0];
          if (reader === Role.ADMIN)
            expect(row.lastUpdate).toEqual(seed.lastUpdate);
          else expect(row).not.toHaveProperty('lastUpdate');
        });
      expect(list).toHaveBeenCalledWith({
        ...query,
        officerId: [officerId],
        ward: [query.ward],
        columns: [filter],
        search: 'Acme',
        page: 2,
        pageSize: 5,
      });
      await request(app.getHttpServer())
        .get('/outreach/summary')
        .query(query)
        .expect(200)
        .expect(({ body }: Response) =>
          expect((body as OutreachHttpBody).data).toEqual(summary),
        );
      expect(summarize).toHaveBeenCalledWith({
        ...query,
        officerId: [officerId],
        ward: [query.ward],
        columns: [filter],
      });
    },
  );

  it('rejects a role outside the outreach readers and writers', async () => {
    role = 'UNKNOWN_ROLE' as Role;
    await request(app.getHttpServer())
      .get('/outreach')
      .expect(403)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).error.errorMessage).toBe(
          'Bạn không có quyền với dòng tuyên truyền này.',
        );
      });
    await request(app.getHttpServer()).post('/outreach').send(body).expect(403);
  });

  it.each([Role.LEADER, Role.DEPUTY])(
    'rejects every mutation for %s',
    async (reader) => {
      role = reader;
      const http = request(app.getHttpServer());
      await http.post('/outreach').send(body).expect(403);
      await http.put('/outreach/entry').send(body).expect(403);
      await http.delete('/outreach/entry').expect(403);
    },
  );

  it.each([Role.INSPECTION_OFFICER])(
    'creates, updates and deletes own rows for %s',
    async (writer) => {
      role = writer;
      const http = request(app.getHttpServer());
      await http
        .post('/outreach')
        .send(body)
        .expect(201)
        .expect(({ body }: Response) => {
          expect((body as OutreachHttpBody).data).toMatchObject({
            id: 'new',
            officerId: 'officer',
            organisationName: 'Acme',
            canEdit: true,
            canDelete: true,
          });
          expect((body as OutreachHttpBody).data).not.toHaveProperty(
            'lastUpdate',
          );
        });
      await http
        .put('/outreach/entry')
        .send({
          day: today,
          organisationName: '  New Name  ',
          ward: '  ',
          customValues: { [sessionsId]: 0 },
        })
        .expect(200)
        .expect(({ body }: Response) => {
          expect((body as OutreachHttpBody).data).toMatchObject({
            id: 'entry',
            organisationName: 'New Name',
            ward: null,
            customValues: { ...values, [sessionsId]: 0 },
          });
        });
      await http
        .delete('/outreach/entry')
        .expect(200)
        .expect(({ body }: Response) => {
          expect(body).toMatchObject({
            success: true,
            message: 'Delete successfully',
          });
          expect(body).not.toHaveProperty('data');
        });
      await http
        .delete('/outreach/entry')
        .expect(404)
        .expect(({ body }: Response) => {
          expect((body as OutreachHttpBody).error.errorMessage).toBe(
            'Không tìm thấy dòng tuyên truyền.',
          );
        });
    },
  );

  it('enforces ownership, officer assignment, and the report window', async () => {
    const http = request(app.getHttpServer());
    await http
      .post('/outreach')
      .send({ ...body, officerId: 'other' })
      .expect(403);
    await http
      .put('/outreach/entry')
      .send({ ...body, day: yesterday })
      .expect(400);
    rows = [{ ...seed, officerId: 'other' }];
    await http.put('/outreach/entry').send(body).expect(403);
    await http.delete('/outreach/entry').expect(403);
    rows = [seed];
    isOpen = false;
    await http
      .post('/outreach')
      .send(body)
      .expect(400)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).error.errorMessage).toBe(
          'Đã hết giờ nhập hoặc dòng không thuộc ngày hôm nay.',
        );
      });
    await http.put('/outreach/entry').send(body).expect(400);
    await http.delete('/outreach/entry').expect(400);
    await http
      .get('/outreach')
      .expect(200)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).data.items[0]).toMatchObject({
          canEdit: false,
          canDelete: false,
        });
      });
  });

  it('lets admin write for an active writer on a past day and uses the selected facility name', async () => {
    role = Role.ADMIN;
    isOpen = false;
    const http = request(app.getHttpServer());
    await http
      .post('/outreach')
      .send({
        ...body,
        day: yesterday,
        officerId: 'officer',
        facilityId: 'facility',
        organisationName: 'Ignored client organisation name',
      })
      .expect(201)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).data).toMatchObject({
          day: yesterday,
          officerId: 'officer',
          facilityId: 'facility',
          organisationName: 'Linked facility',
          lastUpdate: { by: 'admin', at: timestamp },
        });
      });
    await http
      .put('/outreach/new')
      .send({
        ...body,
        day: yesterday,
        organisationName: '  Free text ',
        facilityId: null,
        ward: '  Ward 2  ',
      })
      .expect(200)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).data).toMatchObject({
          officerId: 'officer',
          facilityId: null,
          organisationName: 'Free text',
          ward: 'Ward 2',
        });
      });
    await http.delete('/outreach/new').expect(200);
  });

  it.each([
    { day: '2026-12-28' },
    { day: '2026-11-31' },
    { officerId: 'missing' },
    { officerId: 'inactive' },
    { officerId: 'leader' },
    { facilityId: 'missing' },
    { organisationName: '   ' },
    { organisationName: 'Too long for the configured name' },
    { ward: 'x'.repeat(101) },
  ])('rejects invalid outreach input %j', async (changes) => {
    role = Role.ADMIN;
    await request(app.getHttpServer())
      .post('/outreach')
      .send({ ...body, officerId: 'officer', ...changes })
      .expect(400)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).error.errorMessage).toBe(
          'Dữ liệu tuyên truyền không hợp lệ.',
        );
      });
  });

  it.each([
    [undefined, 746],
    [{}, 746],
    [{ [sessionsId]: -1 }, 745],
    [{ [sessionsId]: 1_000_001 }, 745],
    [{ [sessionsId]: 2, [formsId]: ['unknown'] }, 745],
  ])(
    'validates required values, numeric limits and option IDs (%j)',
    async (customValues, subErrorCode) => {
      await request(app.getHttpServer())
        .post('/outreach')
        .send({ ...body, customValues })
        .expect(400)
        .expect(({ body }: Response) => {
          expect((body as OutreachHttpBody).error.subErrorCode).toBe(
            subErrorCode,
          );
        });
    },
  );

  it('validates dates, paging and custom filter syntax', async () => {
    const http = request(app.getHttpServer());
    await http
      .get('/outreach')
      .query({ from: today, to: yesterday })
      .expect(400);
    await http.get('/outreach').query({ pageSize: 101 }).expect(400);
    await http
      .get('/outreach')
      .query({ columns: 'bad-filter' })
      .expect(400)
      .expect(({ body }: Response) => {
        expect((body as OutreachHttpBody).error.errorMessage).toBe(
          'Dữ liệu tuyên truyền không hợp lệ.',
        );
      });
    await http.get('/outreach/summary').query({ from: today }).expect(400);
    await http
      .get('/outreach/summary')
      .query({ from: '2026-12-32', to: today })
      .expect(400);
    expect(list).not.toHaveBeenCalled();
    expect(summarize).not.toHaveBeenCalled();
  });
});
