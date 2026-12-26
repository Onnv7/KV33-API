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
import { CatalogError, type CatalogStore } from '../application/catalog-port';
import { CatalogService } from '../application/catalog-service';
import { catalogNames } from '../domain/catalog-item';
import { CatalogController } from './catalog.controller';

describe('Catalog HTTP contract', () => {
  let app: INestApplication<Server>;
  let role: Role | undefined;
  const store = {
    findVisible: jest.fn<
      ReturnType<CatalogStore['findVisible']>,
      Parameters<CatalogStore['findVisible']>
    >(),
    findAll: jest.fn<
      ReturnType<CatalogStore['findAll']>,
      Parameters<CatalogStore['findAll']>
    >(),
    add: jest.fn<
      ReturnType<CatalogStore['add']>,
      Parameters<CatalogStore['add']>
    >(),
    update: jest.fn<
      ReturnType<CatalogStore['update']>,
      Parameters<CatalogStore['update']>
    >(),
    remove: jest.fn<
      ReturnType<CatalogStore['remove']>,
      Parameters<CatalogStore['remove']>
    >(),
  } satisfies CatalogStore;
  const path = '/api/catalog/inspection-types';
  const api = () => request(app.getHttpServer());

  it('no longer exposes coordinating agencies as a catalog', async () => {
    role = Role.ADMIN;
    const endpoint = '/api/catalog/coordinating-agencies';
    await api().get(endpoint).expect(400);
    await api().get(`${endpoint}/all`).expect(400);
    await api().post(endpoint).send({ name: 'Agency' }).expect(400);
    await api()
      .put(`${endpoint}/agency-id`)
      .send({ name: 'Agency' })
      .expect(400);
    await api().delete(`${endpoint}/agency-id`).expect(400);
    expect(store.findVisible).not.toHaveBeenCalled();
    expect(store.findAll).not.toHaveBeenCalled();
    expect(store.add).not.toHaveBeenCalled();
    expect(store.update).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
  });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CatalogController],
      providers: [
        JwtGuard,
        RoleGuard,
        { provide: CatalogService, useValue: new CatalogService(store) },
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
    jest.resetAllMocks();
    role = Role.ADMIN;
    store.findVisible.mockResolvedValue([]);
    store.findAll.mockResolvedValue([]);
  });

  afterAll(() => app.close());

  const routes = [
    { method: 'get', url: path, status: 200, everyone: true },
    { method: 'get', url: `${path}/all`, status: 200, everyone: false },
    { method: 'post', url: path, status: 201, everyone: false },
    { method: 'put', url: `${path}/PERIODIC`, status: 200, everyone: false },
    { method: 'delete', url: `${path}/PERIODIC`, status: 200, everyone: false },
  ] as const;

  describe.each(routes)('$method $url', ({ method, url, status, everyone }) => {
    const send = () => {
      const call = api()[method](url);
      return method === 'get' || method === 'delete'
        ? call
        : call.send({ name: 'Theme' });
    };

    it('returns 401 without authentication', async () => {
      role = undefined;
      await send().expect(401);
    });

    it.each(Object.values(Role))('enforces access for %s', async (userRole) => {
      role = userRole;
      await send().expect(everyone || userRole === Role.ADMIN ? status : 403);
    });
  });

  it.each(catalogNames)('reads the %s catalog', async (catalog) => {
    await api().get(`/api/catalog/${catalog}`).expect(200);
    expect(store.findVisible).toHaveBeenCalledWith(catalog);
  });

  it('rejects an unknown catalog', async () => {
    await api().get('/api/catalog/toString').expect(400);
    expect(store.findVisible).not.toHaveBeenCalled();
  });

  it('collapses spaces in a new name', async () => {
    await api().post(path).send({ name: '  Kiểm   tra ' }).expect(201);
    expect(store.add).toHaveBeenCalledWith('inspection-types', 'Kiểm tra');
  });

  it.each([{ name: '  ' }, { name: 'x'.repeat(151) }, { name: 3 }, {}])(
    'rejects the new item %j',
    async (body) => {
      await api().post(path).send(body).expect(400);
      expect(store.add).not.toHaveBeenCalled();
    },
  );

  it('hides an item without touching its name', async () => {
    await api().put(`${path}/PERIODIC`).send({ isActive: false }).expect(200);
    expect(store.update).toHaveBeenCalledWith('inspection-types', 'PERIODIC', {
      isActive: false,
    });
  });

  it.each([{}, { name: ' ' }, { name: null }, { isActive: 'no' }])(
    'rejects the change %j',
    async (body) => {
      await api().put(`${path}/PERIODIC`).send(body).expect(400);
      expect(store.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['duplicate', 735],
    ['in-use', 736],
  ] as const)('maps %s to sub error %i', async (reason, subErrorCode) => {
    store.remove.mockRejectedValueOnce(new CatalogError(reason));
    const response = await api().delete(`${path}/PERIODIC`).expect(400);
    expect(response.body).toMatchObject({
      success: false,
      error: { subErrorCode },
    });
  });
});
