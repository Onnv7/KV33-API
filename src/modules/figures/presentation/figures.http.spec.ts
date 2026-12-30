import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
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
  FiguresDay,
  FiguresStore,
  StoredFigures,
} from '../application/figures-port';
import { FiguresService } from '../application/figures-service';
import { FiguresController } from './figures.controller';
import type {
  FiguresDayResponse,
  FiguresSummaryResponse,
} from './figures.swagger';

const today = '2026-12-28';
const yesterday = '2026-12-27';
const tomorrow = '2026-12-29';
const timestamp = '2026-12-28T08:00:00.000Z';
const integer = 'counts';
const number = 'rate';
const columns: TableColumn[] = [
  {
    id: integer,
    label: 'Số lượt',
    type: 'INTEGER',
    rules: { min: 0 },
    hidden: false,
  },
  { id: number, label: 'Tỷ lệ', type: 'NUMBER', rules: {}, hidden: false },
  { id: 'hidden', label: 'Đã ẩn', type: 'INTEGER', rules: {}, hidden: true },
  { id: 'text', label: 'Ghi chú', type: 'TEXT', rules: {}, hidden: false },
].map((column): TableColumn => ({
  builtin: false,
  sourceKey: null,
  required: false,
  locked: false,
  fields: [],
  options: [],
  color: null,
  groupId: null,
  role: null,
  linkedRole: null,
  ...column,
  type: column.type as TableColumn['type'],
}));
const officers = [
  { id: 'firefighter', name: 'Firefighter' },
  { id: 'officer', name: 'Officer' },
];
const active = { role: Role.INSPECTION_OFFICER, status: AccountStatus.ACTIVE };
const seed: StoredFigures = {
  id: 'entry',
  officerId: 'officer',
  officerName: 'Officer',
  officer: active,
  customValues: { [integer]: 2 },
  generatedKeys: [],
  lastUpdate: { by: 'Officer', at: timestamp },
};

type FiguresHttpBody = {
  data: FiguresDayResponse & FiguresSummaryResponse;
  error: { subErrorCode: number; subErrorMessage: string };
};

describe('figures HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let isOpen: boolean;
  let records: Map<string, StoredFigures[]>;
  const dayResponse = (rows: StoredFigures[]): FiguresDay => ({
    rows,
    officers,
  });
  const store: FiguresStore = {
    day: (day) => Promise.resolve(dayResponse(records.get(day) ?? [])),
    summary: ({ from, to }) =>
      Promise.resolve({
        generatedCells: 0,
        columns: [
          { id: integer, label: 'Số lượt' },
          { id: number, label: 'Tỷ lệ' },
        ],
        rows: [...records].flatMap(([day, rows]) =>
          day < from || day > to ? [] : rows.map((row) => ({ ...row, day })),
        ),
      }),
    async change(day, operation) {
      let rows = [...(records.get(day) ?? [])];
      const result = await operation({
        rows,
        officer: (id) => {
          const roles = {
            officer: active,
            firefighter: { ...active, role: Role.INSPECTION_OFFICER },
            admin: { ...active, role: Role.ADMIN },
            inactive: { ...active, status: AccountStatus.INACTIVE },
            leader: { ...active, role: Role.LEADER },
          };
          const officer = roles[id as keyof typeof roles];
          return Promise.resolve(officer ? { ...officer, id } : null);
        },
        customValues: async (previous, changes) => {
          await Promise.resolve();
          return mergeCustomValues(
            columns,
            previous?.customValues ?? null,
            changes,
          );
        },
        save: (previous, officerId, customValues, actorId, generatedKeys) => {
          const row: StoredFigures = {
            ...seed,
            id: previous?.id ?? `entry-${officerId}`,
            officerId,
            officerName:
              officers.find(({ id }) => id === officerId)?.name ?? 'Admin',
            customValues,
            generatedKeys,
            lastUpdate: { by: actorId ?? '', at: timestamp },
          };
          rows = [...rows.filter(({ id }) => id !== row.id), row];
          return Promise.resolve();
        },
        remove: (id) => {
          rows = rows.filter((row) => row.id !== id);
          return Promise.resolve();
        },
        read: () => Promise.resolve(dayResponse(rows)),
      });
      records.set(day, rows);
      return result;
    },
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FiguresController],
      providers: [
        {
          provide: FiguresService,
          useValue: new FiguresService(store, () =>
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
    records = new Map([[today, [seed]]]);
  });

  afterAll(async () => app.close());

  const http = () => request(app.getHttpServer());
  const item = (officerId: string, value: number | string | null) => ({
    officerId,
    customValues: { [integer]: value },
  });

  it.each([
    [2, { [integer]: 2, [number]: 5 }, [integer, number]],
    [3, { [integer]: 3, [number]: 5 }, [number]],
    [null, { [number]: 5 }, [number]],
  ])(
    'keeps generated marks only on unchanged cells (%p)',
    async (value: number | null, customValues, generatedKeys) => {
      records.set(today, [
        {
          ...seed,
          customValues: { [integer]: 2, [number]: 5 },
          generatedKeys: [integer, number],
        },
      ]);

      const response = await http()
        .put('/figures/' + today)
        .send({ rows: [item('officer', value)], removed: [] })
        .expect(200);

      expect((response.body as FiguresHttpBody).data.rows).toMatchObject([
        { customValues, generatedKeys },
      ]);
    },
  );

  it.each([Role.ADMIN, Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY])(
    'returns every row, officer choices, and role-specific permissions for %s',
    async (reader) => {
      role = reader;
      const admin = reader === Role.ADMIN;
      const writer = admin || reader === Role.INSPECTION_OFFICER;
      records.set(today, [
        {
          ...seed,
          id: 'other-entry',
          officerId: 'firefighter',
          officerName: 'Firefighter',
        },
        seed,
      ]);
      const response = await http()
        .get('/figures')
        .query({ day: today })
        .expect(200);
      const { data } = response.body as FiguresHttpBody;
      expect(data).toMatchObject({ day: today, canWrite: writer, officers });
      expect(data.rows.map(({ officerId }) => officerId)).toEqual([
        'firefighter',
        'officer',
      ]);
      expect(data.rows[0]).toMatchObject({ canEdit: admin, canDelete: admin });
      expect(data.rows[1]).toMatchObject({
        canEdit: writer,
        canDelete: writer,
        customValues: seed.customValues,
      });
      expect(data.rows[1].lastUpdate).toEqual(
        admin ? seed.lastUpdate : undefined,
      );
    },
  );

  it('upserts, keeps zero, and treats normalized empty values as removals', async () => {
    role = Role.ADMIN;
    const saved = await http()
      .put(`/figures/${today}`)
      .send({ rows: [item('officer', 0), item('firefighter', 7)], removed: [] })
      .expect(200);
    expect((saved.body as FiguresHttpBody).data.rows).toMatchObject([
      { id: seed.id, officerId: 'officer', customValues: { [integer]: 0 } },
      { officerId: 'firefighter', customValues: { [integer]: 7 } },
    ]);
    const cleared = await http()
      .put(`/figures/${today}`)
      .send({
        rows: [item('officer', '  '), item('missing', null)],
        removed: ['firefighter', 'absent'],
      })
      .expect(200);
    expect((cleared.body as FiguresHttpBody).data.rows).toEqual([]);
  });

  it('applies write permissions on closed and historical days and against absent rows', async () => {
    const write = { rows: [item('officer', 4)], removed: [] };
    await http()
      .put(`/figures/${yesterday}`)
      .send(write)
      .expect(400)
      .expect(({ body }: { body: FiguresHttpBody }) => {
        expect(body.error.subErrorCode).toBe(755);
      });
    await http()
      .put(`/figures/${today}`)
      .send({ rows: [], removed: ['other'] })
      .expect(403);
    isOpen = false;
    await http().put(`/figures/${today}`).send(write).expect(400);
    await http()
      .get('/figures')
      .query({ day: today })
      .expect(200)
      .expect(({ body }: { body: FiguresHttpBody }) => {
        expect(body.data).toMatchObject({
          canWrite: false,
          rows: [{ canEdit: false, canDelete: false }],
        });
      });
    role = Role.ADMIN;
    await http().put(`/figures/${yesterday}`).send(write).expect(200);
    await http()
      .put(`/figures/${today}`)
      .send({ rows: [item('admin', 4)], removed: [] })
      .expect(200);
    await http().put(`/figures/${tomorrow}`).send(write).expect(400);
  });

  it.each([Role.LEADER, Role.DEPUTY, null])(
    'denies writes to %s',
    async (reader) => {
      role = reader;
      await http()
        .put(`/figures/${today}`)
        .send({ rows: [item('officer', 4)], removed: [] })
        .expect(reader === null ? 401 : 403);
    },
  );

  it('rejects invalid days, duplicate IDs, and ineligible officers', async () => {
    role = Role.ADMIN;
    for (const day of [tomorrow, '2026-02-30', '']) {
      await http().get('/figures').query({ day }).expect(400);
    }
    await http()
      .put(`/figures/${today}`)
      .send({ rows: [item('officer', 4)], removed: ['officer'] })
      .expect(400);
    for (const id of ['inactive', 'missing', 'leader']) {
      await http()
        .put(`/figures/${today}`)
        .send({ rows: [item(id, 4)], removed: [] })
        .expect(400);
    }
  });

  it('reports the failing officer in the shared column error envelope and preserves the batch', async () => {
    role = Role.ADMIN;
    await http()
      .put(`/figures/${today}`)
      .send({
        rows: [item('officer', 7), item('firefighter', -1)],
        removed: [],
      })
      .expect(400)
      .expect(({ body }: { body: FiguresHttpBody }) => {
        expect(body.error.subErrorCode).toBe(745);
        expect(body.error.subErrorMessage).toContain('Số lượt');
        expect(body.error.subErrorMessage).toContain('firefighter');
      });
    expect(records.get(today)).toEqual([seed]);
  });

  it('summarizes numeric columns across officers and days, including deleted officers', async () => {
    role = Role.DEPUTY;
    records.set(today, [
      {
        ...seed,
        customValues: {
          [integer]: 2,
          [number]: 1.5,
          hidden: 99,
          text: 'value',
        },
      },
    ]);
    records.set(yesterday, [
      seed,
      {
        ...seed,
        id: 'deleted',
        officerId: null,
        officerName: null,
        officer: null,
        customValues: { [integer]: 5, [number]: 0.25 },
      },
    ]);
    const response = await http()
      .get('/figures/summary')
      .query({ from: yesterday, to: today })
      .expect(200);
    expect((response.body as FiguresHttpBody).data).toEqual({
      columns: [
        { id: integer, label: 'Số lượt' },
        { id: number, label: 'Tỷ lệ' },
      ],
      generatedCells: 0,
      totals: { [integer]: 9, [number]: 1.75 },
      byOfficer: [
        {
          officerId: 'officer',
          officerName: 'Officer',
          values: { [integer]: 4, [number]: 1.5 },
        },
        {
          officerId: null,
          officerName: 'Không rõ',
          values: { [integer]: 5, [number]: 0.25 },
        },
      ],
      byDay: [
        { day: yesterday, values: { [integer]: 7, [number]: 0.25 } },
        { day: today, values: { [integer]: 2, [number]: 1.5 } },
      ],
    });
    await http()
      .get('/figures/summary')
      .query({ from: today, to: yesterday })
      .expect(400);
    await http().get('/figures/summary').query({ from: today }).expect(400);
    await http()
      .get('/figures/summary')
      .query({ from: today, to: tomorrow })
      .expect(200);
    role = null;
    await http()
      .get('/figures/summary')
      .query({ from: yesterday, to: today })
      .expect(401);
  });
});
