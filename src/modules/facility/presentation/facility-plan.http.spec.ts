import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import {
  BatchStatus,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { AppError } from '../../../shared/http/response.model';
import {
  FacilityPlanService,
  type FacilityPlanItem,
  type FacilityPlanSession,
} from '../application/facility-plan-service';
import type { Facility } from '../application/facility-port';
import { DiskFacilityPlanStorage } from '../infrastructure/disk-facility-plan-storage';
import { FacilityPlanController } from './facility-plan.controller';

const facilityId = '8b869e3a-ab9f-4a77-9ce1-5a3ed02dadf8';
const path = `/api/facility/${facilityId}/plans`;
const owner = { role: Role.INSPECTION_OFFICER, id: 'owner' };
const viewer = { role: Role.FIREFIGHTING_OFFICER, id: 'viewer' };
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff]);

describe('facility plans HTTP', () => {
  let app: INestApplication<Server>;
  let directory: string;
  let actingUser: typeof owner | undefined;
  const images = new Map<string, FacilityPlanItem>();
  const facility: Facility = {
    id: facilityId,
    name: 'Cơ sở',
    industry: null,
    commandCenter: { code: null },
    updatedAt: new Date(),
    managementHistoryList: [
      {
        account: owner,
        batch: { id: 'batch', status: BatchStatus.OPEN, createdAt: new Date() },
        facilityRecordStatus: FacilityRecordStatus.ACTIVE,
      },
    ],
  };

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'facility-plans-'));
    const session: FacilityPlanSession = {
      get: jest.fn().mockResolvedValue(facility),
      findForUpdate: jest.fn().mockResolvedValue(facility),
      list: () =>
        Promise.resolve(
          [...images.values()].sort((a, b) => a.position - b.position),
        ),
      add: (image) => {
        const { id, caption, position, size } = image;
        const item = {
          id,
          caption,
          position,
          size,
          createdAt: new Date(),
          uploadedByName: 'Người tải lên',
        };
        images.set(id, item);
        return Promise.resolve(item);
      },
      setCaption: (id, caption) => {
        const item = { ...images.get(id), caption };
        images.set(id, item);
        return Promise.resolve(item);
      },
      setOrder: (ids) => {
        ids.forEach((id, position) => {
          images.get(id).position = position;
        });
        return Promise.resolve();
      },
      remove: (id) => {
        images.delete(id);
        return Promise.resolve();
      },
    };
    const plans = new FacilityPlanService(
      {
        withFacility: (_id, _write, run) => run(session),
        usage: () =>
          Promise.resolve({
            count: images.size,
            bytes: images.size * (png.length + jpeg.length),
          }),
      },
      new DiskFacilityPlanStorage(directory),
    );
    const module = await Test.createTestingModule({
      controllers: [FacilityPlanController],
      providers: [RoleGuard, { provide: FacilityPlanService, useValue: plans }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalGuards(
      {
        canActivate(context: ExecutionContext) {
          if (!actingUser) throw new AppError(ErrorResponseData.UNAUTHORIZED);
          context.switchToHttp().getRequest<{ user: typeof owner }>().user =
            actingUser;
          return true;
        },
      },
      app.get(RoleGuard),
    );
    app.useGlobalFilters(new AppExceptionHandlerFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it('uploads, lists, updates, orders, streams, measures and deletes images with role checks', async () => {
    actingUser = owner;
    const api = request(app.getHttpServer());
    const upload = () =>
      api
        .post(path)
        .query({ batchId: 'batch' })
        .attach('image', png, {
          filename: 'plan.jpg',
          contentType: 'image/jpeg',
        })
        .attach('thumb', jpeg, 'thumb.jpg');
    const first = (await upload().field('caption', 'Tầng 1').expect(201))
      .body as { data: FacilityPlanItem };
    const second = (await upload().expect(201)).body as {
      data: FacilityPlanItem;
    };
    const id = first.data.id;
    const imagePath = `${path}/${id}`;
    expect(first.data).toMatchObject({
      caption: 'Tầng 1',
      position: 0,
      size: png.length,
      uploadedByName: 'Người tải lên',
    });

    await api
      .patch(imagePath)
      .query({ batchId: 'batch' })
      .send({ caption: null })
      .expect(200);
    await api
      .put(`${path}/order`)
      .query({ batchId: 'batch' })
      .send({ ids: [second.data.id, id] })
      .expect(200);

    actingUser = viewer;
    await api
      .get(path)
      .query({ batchId: 'batch' })
      .expect(200)
      .expect(({ body }: { body: { data: FacilityPlanItem[] } }) => {
        expect(body.data.map(({ id }) => id)).toEqual([second.data.id, id]);
        expect(body.data[1].caption).toBeNull();
      });
    await api.delete(imagePath).query({ batchId: 'batch' }).expect(403);
    await api.get('/api/facility/plans/usage').expect(403);
    await api
      .get(`${imagePath}/file`)
      .query({ batchId: 'batch' })
      .expect(200)
      .expect('Content-Type', 'image/png')
      .expect('Cache-Control', 'private, max-age=86400')
      .expect(({ body }: { body: Buffer }) => expect(body).toEqual(png));
    await api
      .get(`${imagePath}/thumb`)
      .query({ batchId: 'batch' })
      .expect(200)
      .expect('Content-Type', 'image/jpeg')
      .expect(({ body }: { body: Buffer }) => expect(body).toEqual(jpeg));

    actingUser = undefined;
    await api.get(`${imagePath}/file`).query({ batchId: 'batch' }).expect(401);
    actingUser = { role: Role.ADMIN, id: 'admin' };
    await api
      .get('/api/facility/plans/usage')
      .expect(200)
      .expect(({ body }: { body: { data: unknown } }) =>
        expect(body.data).toEqual({ count: 2, bytes: 22 }),
      );
    await api.delete(imagePath).query({ batchId: 'batch' }).expect(204);
    await api.get(`${imagePath}/file`).query({ batchId: 'batch' }).expect(404);
  });

  it('responds with 400 for an invalid or oversized upload', async () => {
    actingUser = owner;
    const api = request(app.getHttpServer());
    await api
      .post(path)
      .query({ batchId: 'batch' })
      .attach('image', png, 'plan.jpg')
      .expect(400);
    await api
      .post(path)
      .query({ batchId: 'batch' })
      .attach('image', Buffer.alloc(2 * 1024 * 1024 + 1), 'plan.jpg')
      .attach('thumb', jpeg, 'thumb.jpg')
      .expect(400);
  });
});
