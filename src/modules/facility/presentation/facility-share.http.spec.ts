import {
  type ExecutionContext,
  type INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import { Readable } from 'node:stream';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { redactSensitiveUrl } from '../../../shared/http/sensitive-route';
import { FacilityShareService } from '../application/facility-share-service';
import { FacilityPlanError } from '../domain/facility-plan';
import { FacilityShareError } from '../domain/facility-share';
import { FacilityShareController } from './facility-share.controller';
import { FacilitySharePublicController } from './facility-share-public.controller';

const facilityId = '8b869e3a-ab9f-4a77-9ce1-5a3ed02dadf8';
const linkId = '1b869e3a-ab9f-4a77-9ce1-5a3ed02dadf8';
const imageId = '2b869e3a-ab9f-4a77-9ce1-5a3ed02dadf8';
const user = { id: 'viewer', role: Role.FIREFIGHTING_OFFICER };
const token = 'a'.repeat(43);
const publicPath = `/api/public/facility-share/${token}`;

const shares = {
  create: jest.fn(),
  list: jest.fn(),
  revoke: jest.fn(),
  view: jest.fn(),
  open: jest.fn(),
};

describe('facility share HTTP', () => {
  let app: INestApplication<Server>;
  let signedIn = true;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FacilityShareController, FacilitySharePublicController],
      providers: [{ provide: FacilityShareService, useValue: shares }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    const jwt = new JwtGuard(app.get(Reflector));
    const parent = Object.getPrototypeOf(JwtGuard.prototype) as {
      canActivate: (context: ExecutionContext) => boolean;
    };
    jest.spyOn(parent, 'canActivate').mockImplementation((context) => {
      if (!signedIn) throw new UnauthorizedException();
      context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
      return true;
    });
    app.useGlobalGuards(jwt, new RoleGuard(app.get(Reflector)));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AppExceptionHandlerFilter());
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    signedIn = true;
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  it('creates, lists and revokes links', async () => {
    shares.create.mockResolvedValue({ id: linkId });
    shares.list.mockResolvedValue([]);
    const created = await api()
      .post(`/api/facility/${facilityId}/shares?batchId=batch`)
      .set('Authorization', 'Bearer test')
      .send({ durationMinutes: null });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ data: { id: linkId } });
    expect(shares.create).toHaveBeenCalledWith(user, facilityId, 'batch', null);
    const listed = await api()
      .get(`/api/facility/${facilityId}/shares?batchId=batch`)
      .set('Authorization', 'Bearer test');
    expect(listed.status).toBe(200);
    expect(shares.list).toHaveBeenCalledWith(facilityId, 'batch');
    const removed = await api()
      .delete(`/api/facility/shares/${linkId}`)
      .set('Authorization', 'Bearer test');
    expect(removed.status).toBe(204);
    expect(shares.revoke).toHaveBeenCalledWith(user, linkId);
  });

  it.each([
    `/api/facility/${facilityId}/shares`,
    '/api/facility/wrong/shares?batchId=batch',
  ])('rejects the request %s', async (path) => {
    const response = await api().get(path).set('Authorization', 'Bearer test');
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      error: { subErrorCode: 790 },
    });
    expect(shares.list).not.toHaveBeenCalled();
  });

  it('requires signing in to manage links', async () => {
    const response = await api().get(
      `/api/facility/${facilityId}/shares?batchId=batch`,
    );
    expect(response.status).toBe(401);
    expect(shares.list).not.toHaveBeenCalled();
  });

  it('serves the shared facility without signing in', async () => {
    signedIn = false;
    shares.view.mockResolvedValue({ plans: [] });
    const response = await api()
      .get(publicPath)
      .set('Authorization', 'Bearer rejected');
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-robots-tag']).toBe('noindex');
    expect(response.body).toMatchObject({ data: { plans: [] } });
    expect(shares.view).toHaveBeenCalledWith(token);
  });

  it.each([
    ['not-found', 404, ErrorResponseData.FACILITY_SHARE_NOT_FOUND],
    ['expired', 410, ErrorResponseData.FACILITY_SHARE_EXPIRED],
  ] as const)('reports a %s link', async (reason, status, data) => {
    signedIn = false;
    shares.view.mockRejectedValue(new FacilityShareError(reason));
    const response = await api().get(publicPath);
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ error: data });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-robots-tag']).toBe('noindex');
  });

  it.each([
    ['file', 'image'],
    ['thumb', 'thumb'],
  ])('streams the plan %s without signing in', async (route, kind) => {
    signedIn = false;
    shares.open.mockResolvedValue({
      stream: Readable.from(Buffer.from('jpg')),
      mime: 'image/jpeg',
      size: 3,
    });
    const response = await api().get(`${publicPath}/plans/${imageId}/${route}`);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-robots-tag']).toBe('noindex');
    expect(shares.open).toHaveBeenCalledWith(token, imageId, kind);
  });

  it('hides images of other facilities', async () => {
    shares.open.mockRejectedValue(
      new FacilityPlanError('not-found', 'Không tìm thấy ảnh sơ đồ mặt bằng.'),
    );
    const response = await api().get(`${publicPath}/plans/${imageId}/file`);
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      error: ErrorResponseData.FACILITY_PLAN_NOT_FOUND,
    });
  });

  it('keeps tokens out of request logs', () => {
    expect(redactSensitiveUrl(publicPath)).toBe(
      '/api/public/facility-share/[ẩn]',
    );
    expect(redactSensitiveUrl(`${publicPath}/plans/${imageId}/thumb`)).toBe(
      `/api/public/facility-share/[ẩn]/plans/${imageId}/thumb`,
    );
    expect(redactSensitiveUrl('/api/notify/files/secret')).toBe(
      '/api/notify/files/[ẩn]',
    );
  });
});
