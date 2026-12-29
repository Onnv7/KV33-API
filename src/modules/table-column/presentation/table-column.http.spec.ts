import type { Server } from 'node:http';
import {
  type ExecutionContext,
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import type {
  PositionedColumn,
  TableColumnStore,
} from '../application/table-column-port';
import { TableColumnService } from '../application/table-column-service';
import { defaultColumns } from '../domain/builtin-columns';
import type {
  ColumnConflicts,
  ColumnUsage,
  TableColumn,
} from '../domain/table-column';
import { TableColumnController } from './table-column.controller';

describe('Table column HTTP contract', () => {
  let app: INestApplication<Server>;
  let role: Role | undefined;
  let columns: PositionedColumn[];
  let groups: { id: string; name: string; position: number }[] = [];
  const usage = new Map<string, ColumnUsage>();
  let conflicts: ColumnConflicts;
  const path = '/api/table-column/facility';
  const api = () => request(app.getHttpServer());
  const custom = () => columns.find((column) => !column.builtin);
  const input = {
    label: 'Ghi chú',
    type: 'TEXT',
    required: false,
    options: [],
  };
  const sorted = () => [...columns].sort((a, b) => a.position - b.position);
  const publicColumns = () =>
    sorted().map((column) => {
      const result: TableColumn & { position?: number } = { ...column };
      delete result.position;
      return result;
    });
  const usageFor = (id: string) =>
    usage.get(id) ?? { usageCount: 0, emptyCount: 0, usedOptionIds: [] };
  const store: TableColumnStore = {
    groups: () => Promise.resolve(groups),
    list: () => Promise.resolve(publicColumns()),
    manage: () =>
      Promise.resolve(
        publicColumns().map((column) => ({
          ...column,
          ...usageFor(column.id),
        })),
      ),
    change: (_, operation) =>
      operation({
        columns: sorted(),
        groups,
        saveGroups: (updates) => {
          groups = [
            ...groups.filter(
              (item) => !updates.some((update) => update.id === item.id),
            ),
            ...updates,
          ].sort((a, b) => a.position - b.position);
          return Promise.resolve();
        },
        removeGroup: (id) => {
          groups = groups.filter((group) => group.id !== id);
          columns = columns.map((column) =>
            column.groupId === id ? { ...column, groupId: null } : column,
          );
          return Promise.resolve();
        },
        usage: ({ id, options }) => {
          const { usageCount, emptyCount, usedOptionIds } = usageFor(id);
          return Promise.resolve({
            usageCount,
            emptyCount,
            usedOptionIds: usedOptionIds.filter((optionId) =>
              options.some((option) => option.id === optionId),
            ),
          });
        },
        conflicts: () => Promise.resolve(conflicts),
        save: (updates) => {
          columns = [
            ...columns.filter(
              ({ id }) => !updates.some((column) => column.id === id),
            ),
            ...updates,
          ];
          return Promise.resolve();
        },
        remove: (id) => {
          columns = columns.filter((column) => column.id !== id);
          return Promise.resolve();
        },
      }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TableColumnController],
      providers: [
        JwtGuard,
        RoleGuard,
        {
          provide: TableColumnService,
          useValue: new TableColumnService(store),
        },
      ],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          if (!role) throw new UnauthorizedException();
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: 'actor',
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
    groups = [];
    role = Role.ADMIN;
    usage.clear();
    conflicts = { duplicates: [], outOfRange: 0 };
    columns = defaultColumns('facility').map((column, position) => ({
      ...column,
      position,
    }));
  });

  afterAll(() => app.close());

  it('manages groups, swaps only selected positions and preserves membership on update', async () => {
    await api().post(`${path}/groups`).send({ name: '  Quy mô  ' }).expect(201);
    await api().post(`${path}/groups`).send({ name: 'Khác' }).expect(201);
    const [first, second] = groups;
    await api().post(`${path}/groups`).send({ name: 'QUY MÔ' }).expect(400);
    await api()
      .post(path)
      .send({ ...input, label: 'A', groupId: first.id })
      .expect(201);
    await api()
      .post(path)
      .send({ ...input, label: 'B' })
      .expect(201);
    await api()
      .post(path)
      .send({ ...input, label: 'C' })
      .expect(201);
    const [a, b, c] = sorted().filter((column) => !column.builtin);
    await api().put(`${path}/${a.id}`).send({ label: 'A mới' }).expect(200);
    expect(columns.find((column) => column.id === a.id).groupId).toBe(first.id);
    await api()
      .put(`${path}/groups/layout`)
      .send({
        groups: [
          { id: second.id, columnIds: [c.id, a.id] },
          { id: first.id, columnIds: [] },
        ],
      })
      .expect(200);
    expect(
      sorted()
        .filter((column) => !column.builtin)
        .map(({ id, groupId }) => ({ id, groupId })),
    ).toEqual([
      { id: c.id, groupId: second.id },
      { id: b.id, groupId: null },
      { id: a.id, groupId: second.id },
    ]);
    await api()
      .put(`${path}/groups/layout`)
      .send({
        groups: [
          { id: first.id, columnIds: ['name'] },
          { id: second.id, columnIds: [] },
        ],
      })
      .expect(200);
    expect(columns.find((column) => column.id === 'name').groupId).toBe(
      first.id,
    );
    await api().delete(`${path}/groups/${second.id}`).expect(200);
    expect(columns.find((column) => column.id === a.id).groupId).toBeNull();
    expect(columns.find((column) => column.id === c.id).groupId).toBeNull();
    const response = await api().get(`${path}/groups`).expect(200);
    expect(response.body as unknown).toMatchObject({
      data: [{ id: first.id, name: first.name }],
    });
  });

  it('allows group reads to signed-in roles and restricts writes', async () => {
    role = Role.INSPECTION_OFFICER;
    await api().get(`${path}/groups`).expect(200);
    await api().post(`${path}/groups`).send({ name: 'A' }).expect(403);
    await api().put(`${path}/groups/layout`).send({ groups: [] }).expect(403);
    await api().put(`${path}/groups/id`).send({ name: 'A' }).expect(403);
    await api().delete(`${path}/groups/id`).expect(403);
  });

  it('updates linked built-in columns without changing their properties', async () => {
    columns = defaultColumns('penalty').map((column, position) => ({
      ...column,
      position,
    }));
    const original = { ...columns.find(({ id }) => id === 'owner') };
    await api().put(`${path}/owner`).send({ color: 'teal' }).expect(200);
    expect(columns.find(({ id }) => id === 'owner')).toEqual({
      ...original,
      color: 'teal',
    });
  });

  it('sets and clears colors across columns and preserves them through other changes', async () => {
    expect(publicColumns().every(({ color }) => color === null)).toBe(true);
    await api()
      .post(path)
      .send({ ...input, color: 'red' })
      .expect(201);
    const id = custom().id;
    await api().put(`${path}/name`).send({ color: 'violet' }).expect(200);
    await api().put(`${path}/name`).send({ label: 'Tên mới' }).expect(200);
    await api().put(`${path}/${id}`).send({ hidden: true }).expect(200);
    await api().post(`${path}/groups`).send({ name: 'Nhóm' }).expect(201);
    await api()
      .put(`${path}/groups/layout`)
      .send({ groups: [{ id: groups[0].id, columnIds: [id] }] })
      .expect(200);
    await api()
      .put(`${path}/order`)
      .send({
        ids: publicColumns()
          .map(({ id: columnId }) => columnId)
          .reverse(),
      })
      .expect(200);
    expect(columns.find((column) => column.id === 'name').color).toBe('violet');
    expect(custom().color).toBe('red');
    for (const suffix of ['', '/manage']) {
      const response = await api()
        .get(path + suffix)
        .expect(200);
      expect((response.body as { data: TableColumn[] }).data).toEqual(
        expect.arrayContaining([expect.objectContaining({ id, color: 'red' })]),
      );
    }
    await api().put(`${path}/colors`).send({ color: 'auto' }).expect(200);
    expect(columns.every(({ color }) => color === 'auto')).toBe(true);
    await api().put(`${path}/colors`).send({ color: null }).expect(200);
    expect(columns.every(({ color }) => color === null)).toBe(true);
    for (const body of [{}, { color: 'red' }, { color: 1 }]) {
      const response = await api().put(`${path}/colors`).send(body).expect(400);
      expect(response.body).toMatchObject({ error: { subErrorCode: 741 } });
    }
    for (const method of ['post', 'put'] as const) {
      const response =
        method === 'post'
          ? await api()
              .post(path)
              .send({ ...input, color: 'unknown' })
              .expect(400)
          : await api()
              .put(`${path}/${id}`)
              .send({ color: 'unknown' })
              .expect(400);
      expect(response.body).toMatchObject({ error: { subErrorCode: 741 } });
    }
    role = Role.INSPECTION_OFFICER;
    await api().put(`${path}/colors`).send({ color: 'auto' }).expect(403);
  });

  it('returns all columns including hidden ones to signed-in users', async () => {
    columns[1].hidden = true;
    role = Role.INSPECTION_OFFICER;
    const response = await api().get(path).expect(200);
    expect(response.body).toMatchObject({
      success: true,
      data: publicColumns(),
    });
    role = undefined;
    await api().get(path).expect(401);
  });

  it('returns the insurance role and keeps it through rename, hide and reorder', async () => {
    await api()
      .post(path)
      .send({ ...input, type: 'BOOLEAN', role: 'insurance' })
      .expect(201);
    expect(custom().role).toBeNull();
    const id = custom().id;
    custom().role = 'insurance';
    await api()
      .put(`${path}/${id}`)
      .send({ label: 'Bảo hiểm', role: null })
      .expect(200);
    await api().put(`${path}/${id}`).send({ hidden: true }).expect(200);
    await api()
      .put(`${path}/order`)
      .send({
        ids: sorted()
          .reverse()
          .map((column) => column.id),
      })
      .expect(200);
    const response = await api().get(path).expect(200);
    const body = response.body as { data: TableColumn[] };
    expect(body.data).toContainEqual(
      expect.objectContaining({
        id,
        label: 'Bảo hiểm',
        role: 'insurance',
        hidden: true,
      }),
    );
    await api().put(`${path}/${id}`).send({ hidden: false }).expect(200);
    expect(custom().role).toBe('insurance');
  });

  it.each([
    { role: 'ownerType' as const, code: 'ORGANIZATION', type: 'SELECT' },
    { role: 'appendix' as const, code: 'APPENDIX_3', type: 'MULTI_DROPLIST' },
    {
      role: 'approval' as const,
      code: 'APPROVED_AND_ACCEPTED',
      type: 'SELECT',
    },
  ])(
    'keeps stable option codes and the $role role while an admin edits the column',
    async ({ role: columnRole, code, type }) => {
      await api()
        .post(path)
        .send({ ...input, type, options: [{ label: 'Choice', hidden: false }] })
        .expect(201);
      const column = custom();
      column.role = columnRole;
      column.options[0].id = code;
      await api()
        .put(`${path}/${column.id}`)
        .send({
          label: 'Renamed',
          role: null,
          options: [{ id: code, label: 'Renamed choice', hidden: false }],
        })
        .expect(200);
      expect(custom()).toMatchObject({
        role: columnRole,
        linkedRole: null,
        label: 'Renamed',
        options: [{ id: code, label: 'Renamed choice', hidden: false }],
      });
      await api()
        .put(`${path}/${column.id}`)
        .send({
          options: [{ id: 'UNKNOWN_CODE', label: 'Unknown', hidden: false }],
        })
        .expect(400);
    },
  );

  it.each([
    ['get', '/manage'],
    ['post', ''],
    ['put', '/order'],
    ['put', '/name'],
    ['delete', '/name'],
  ] as const)('requires admin for %s %s', async (method, suffix) => {
    role = Role.INSPECTION_OFFICER;
    await api()
      [method](path + suffix)
      .expect(403);
    role = undefined;
    await api()
      [method](path + suffix)
      .expect(401);
  });

  it('validates the table, type, null fields, and normalized labels', async () => {
    await api().get('/api/table-column/unknown').expect(400);
    await api()
      .post(path)
      .send({ ...input, type: 'OTHER' })
      .expect(400);
    await api()
      .post(path)
      .send({ ...input, label: ' '.repeat(101) })
      .expect(400);
    await api()
      .post(path)
      .send({ ...input, label: 'a'.repeat(101) })
      .expect(400);
    await api().put(`${path}/name`).send({ label: null }).expect(400);
    const duplicate = await api()
      .post(path)
      .send({ ...input, label: '  TÊN  CƠ SỞ  ' })
      .expect(400);
    expect(duplicate.body).toMatchObject({ error: { subErrorCode: 742 } });
    await api()
      .post(path)
      .send({ ...input, label: '  Ghi   chú  ' })
      .expect(201);
    expect(custom()?.label).toBe('Ghi chú');
  });

  it('lets admins rename the locked built-in and rejects hiding, changing type, and deleting it', async () => {
    const key = `${path}/name`;
    await api().put(key).send({ label: 'Cơ sở PCCC' }).expect(200);
    expect(columns.find(({ id }) => id === 'name')?.label).toBe('Cơ sở PCCC');
    const error = await api().put(key).send({ hidden: true }).expect(400);
    expect(error.body).toMatchObject({ error: { subErrorCode: 744 } });
    await api().put(key).send({ type: 'TEXT' }).expect(400);
    await api().delete(key).expect(400);
  });

  it('stores only rules that suit the column type', async () => {
    const rejected = [
      { type: 'DATE', rules: { unique: true } },
      { type: 'TEXT', rules: { min: 1 } },
      { type: 'INTEGER', rules: { min: 5, max: 1 } },
      { type: 'INTEGER', rules: { min: null } },
      { type: 'TEXT', rules: { maxLength: 256 } },
      { type: 'TEXT', rules: null },
    ];
    for (const change of rejected) {
      await api()
        .post(path)
        .send({ ...input, ...change })
        .expect(400);
    }
    await api()
      .post(path)
      .send({ ...input, type: 'TEXT', rules: { unique: true, maxLength: 20 } })
      .expect(201);
    expect(custom().rules).toEqual({ unique: true, maxLength: 20 });
    const endpoint = `${path}/${custom().id}`;
    await api().put(endpoint).send({ label: 'Tên khác' }).expect(200);
    expect(custom().rules).toEqual({ unique: true, maxLength: 20 });
    await api().put(endpoint).send({ type: 'DATE' }).expect(200);
    expect(custom().rules).toEqual({});
    await api().put(`${path}/name`).send({ rules: {} }).expect(400);
  });

  it('rejects rules that existing rows break, also when unhiding', async () => {
    await api()
      .post(path)
      .send({ ...input, type: 'INTEGER' })
      .expect(201);
    const endpoint = `${path}/${custom().id}`;
    conflicts = { duplicates: ['7'], outOfRange: 0 };
    const duplicated = await api()
      .put(endpoint)
      .send({ rules: { unique: true } })
      .expect(400);
    expect(duplicated.body).toMatchObject({ error: { subErrorCode: 748 } });
    expect(custom().rules).toEqual({});
    conflicts = { duplicates: [], outOfRange: 2 };
    const outside = await api()
      .put(endpoint)
      .send({ rules: { max: 3 } })
      .expect(400);
    expect(outside.body).toMatchObject({ error: { subErrorCode: 749 } });
    await api().put(endpoint).send({ hidden: true }).expect(200);
    await api().put(endpoint).send({ hidden: false }).expect(400);
    conflicts = { duplicates: [], outOfRange: 0 };
    await api().put(endpoint).send({ hidden: false }).expect(200);
  });

  it('requires visible distinct options and generates option IDs', async () => {
    const select = { ...input, type: 'SELECT' };
    const option = { label: 'Lựa chọn', hidden: false };
    await api().post(path).send(select).expect(400);
    await api()
      .post(path)
      .send({ ...select, options: [{ ...option, hidden: true }] })
      .expect(400);
    await api()
      .post(path)
      .send({ ...select, options: [option, { ...option, label: 'lựa chọn' }] })
      .expect(400);
    await api()
      .post(path)
      .send({ ...select, options: [option] })
      .expect(201);
    expect(custom()?.options[0]).toMatchObject(option);
    expect(custom()?.options[0].id).toMatch(/^[\da-f-]{36}$/);
    await api()
      .put(`${path}/${custom().id}`)
      .send({
        options: [{ ...option, id: '123e4567-e89b-42d3-a456-426614174000' }],
      })
      .expect(400);
  });

  it('reports usage, rejects removing a used option or column, and permits hiding a used option', async () => {
    await api()
      .post(path)
      .send({
        ...input,
        type: 'SELECT',
        options: [
          { label: 'Một', hidden: false },
          { label: 'Hai', hidden: false },
        ],
      })
      .expect(201);
    const {
      id,
      options: [used, unused],
    } = custom();
    usage.set(id, {
      usageCount: 1,
      emptyCount: 0,
      usedOptionIds: [used.id],
    });
    const manage = await api().get(`${path}/manage`).expect(200);
    expect(manage.body).toMatchObject({
      data: publicColumns().map((column) => ({
        ...column,
        ...(column.id === id
          ? { usageCount: 1, usedOptionIds: [used.id] }
          : { usageCount: 0, usedOptionIds: [] }),
      })),
    });
    const endpoint = `${path}/${id}`;
    const removeOption = await api()
      .put(endpoint)
      .send({ options: [unused] })
      .expect(400);
    const changeType = await api()
      .put(endpoint)
      .send({ type: 'NUMBER' })
      .expect(400);
    const removeColumn = await api().delete(endpoint).expect(400);
    for (const response of [removeOption, changeType, removeColumn]) {
      expect(response.body).toMatchObject({ error: { subErrorCode: 743 } });
    }
    await api()
      .put(endpoint)
      .send({ options: [{ ...used, hidden: true }, unused] })
      .expect(200);
    usage.clear();
    await api().delete(endpoint).expect(200);
  });

  it('routes order before the ID route and requires each current ID exactly once', async () => {
    await api().post(path).send(input).expect(201);
    const ids = publicColumns().map(({ id }) => id);
    expect(ids.at(-1)).toBe(custom().id);
    const order = `${path}/order`;
    await api()
      .put(order)
      .send({ ids: ids.slice(1) })
      .expect(400);
    await api()
      .put(order)
      .send({ ids: [...ids.slice(1), ids[1]] })
      .expect(400);
    await api()
      .put(order)
      .send({ ids: [...ids.slice(1), 'unknown'] })
      .expect(400);
    const reversed = publicColumns().reverse();
    await api()
      .put(order)
      .send({ ids: reversed.map(({ id }) => id) })
      .expect(200);
    const response = await api().get(path).expect(200);
    expect(response.body).toMatchObject({ data: reversed });
  });
  it('updates built-in constraints and keeps them through rename, hide and reorder', async () => {
    const endpoint = `${path}/pc07Code`;
    await api()
      .put(endpoint)
      .send({
        fields: [{ key: 'pc07RecordCode', required: false, maxLength: 20 }],
      })
      .expect(200);
    await api()
      .put(endpoint)
      .send({ label: 'Codes', hidden: true })
      .expect(200);
    await api()
      .put(`${path}/order`)
      .send({
        ids: sorted()
          .reverse()
          .map(({ id }) => id),
      })
      .expect(200);
    for (const suffix of ['', '/manage']) {
      const response = await api()
        .get(path + suffix)
        .expect(200);
      expect((response.body as { data: TableColumn[] }).data).toContainEqual(
        expect.objectContaining({
          id: 'pc07Code',
          hidden: true,
          label: 'Codes',
          rules: {
            fields: { pc07RecordCode: { required: false, maxLength: 20 } },
          },
          fields: expect.arrayContaining([
            expect.objectContaining({
              key: 'pc07RecordCode',
              required: false,
              unique: true,
              maxLength: 20,
              editable: ['required', 'maxLength'],
            }),
          ]) as unknown,
        }),
      );
    }
  });

  it.each([
    { fields: null },
    { fields: {} },
    { fields: [{ key: 'unknown', required: false }] },
    { fields: [{ key: 'pc07RecordCode', unique: true }] },
    { fields: [{ key: 'pc07RecordCode', required: null }] },
    { fields: [{ key: 'pc07RecordCode', maxLength: 256 }] },
  ])('returns the existing invalid error for field input %j', async (body) => {
    const response = await api().put(`${path}/pc07Code`).send(body).expect(400);
    expect(response.body).toMatchObject({ error: { subErrorCode: 741 } });
  });

  it('rejects unsupported fields and allows required changes without rejecting existing empty rows', async () => {
    await api()
      .put(`${path}/name`)
      .send({ fields: [{ key: 'name', required: false }] })
      .expect(400);
    await api()
      .put(`${path}/facilityRecordStatus`)
      .send({ fields: [] })
      .expect(400);
    await api().post(path).send(input).expect(201);
    await api().put(`${path}/${custom().id}`).send({ fields: [] }).expect(400);
    usage.set('ward', { usageCount: 1, emptyCount: 4, usedOptionIds: [] });
    const response = await api()
      .put(`${path}/ward`)
      .send({ fields: [{ key: 'ward', required: true }] })
      .expect(200);
    expect(response.body).toMatchObject({ message: 'Đã cập nhật cột.' });
  });

  it('checks lowered built-in length limits even while hidden and names the field', async () => {
    await api()
      .put(`${path}/commandCenterCode`)
      .send({ hidden: true })
      .expect(200);
    conflicts = { duplicates: [], outOfRange: 2 };
    const response = await api()
      .put(`${path}/commandCenterCode`)
      .send({ fields: [{ key: 'commandCenterCode', maxLength: 10 }] })
      .expect(400);
    expect(response.body).toMatchObject({
      error: {
        subErrorCode: 749,
        errorMessage: expect.stringContaining(
          'Mã trung tâm chỉ huy',
        ) as unknown,
      },
    });
    expect(columns.find(({ id }) => id === 'commandCenterCode').rules).toEqual(
      {},
    );
  });
});
