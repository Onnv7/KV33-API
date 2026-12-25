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
  BatchStatus,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';
import { BatchRepository } from '../infrastructure/batch.repository';
import { BatchModule } from '../batch.module';

const batchBody = {
  id: 'batch-1',
  name: 'Batch 1',
  status: 'OPEN',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function batchEntity(status = BatchStatus.OPEN) {
  return Object.assign(new BatchEntity(), {
    ...batchBody,
    status,
    createdAt: new Date(batchBody.createdAt),
    updatedAt: new Date(batchBody.updatedAt),
    managementHistoryList: [],
  });
}

const timestamp: unknown = expect.stringMatching(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
);

function success(message: string, data: object) {
  return { success: true, message, data, timestamp };
}

function errorBody(error: object, devError = {}) {
  return {
    success: false,
    error,
    ...(process.env.NODE_ENV !== 'production' && { devError }),
    timestamp,
  };
}

const batchNotFound = {
  errorCode: 1,
  errorMessage: 'Not found',
  subErrorCode: 103,
  subErrorMessage: 'Batch not found',
};

@Global()
@Module({ providers: [BatchRepository], exports: [BatchRepository] })
class TestRepositoryModule {}

describe('Batch HTTP contract', () => {
  let app: INestApplication<import('node:http').Server>;
  let roles: Role[];
  const repository = {
    find: jest.fn(),
    findAndCount: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    existsBy: jest.fn(),
    countFacilities: jest.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [TestRepositoryModule, BatchModule],
      providers: [JwtGuard, RoleGuard],
    })
      .overrideProvider(BatchRepository)
      .useValue(repository)
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: 'admin',
            roles,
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
    roles = [Role.ADMIN];
  });
  afterAll(async () => {
    await app?.close();
  });

  const batches = () => request(app.getHttpServer());
  const path = '/api/batch';
  const itemPath = `${path}/${batchBody.id}`;
  const update = { name: 'Renamed batch', status: 'CLOSED' };

  it('creates an open batch and returns the persisted fields', async () => {
    repository.find.mockResolvedValue([batchEntity(BatchStatus.CLOSED)]);
    repository.save.mockResolvedValue(batchEntity());

    const response = await batches().post(path).send({ name: 'New batch' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Create successfully', batchBody));
    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(repository.save).toHaveBeenCalledWith({
      name: 'New batch',
      editedBy: { id: 'admin' },
      status: 'OPEN',
      managementHistoryList: [],
    });
  });

  it('carries the previous batch over with its officers, except ended records', async () => {
    const record = (
      id: string,
      facilityRecordStatus: FacilityRecordStatus,
      isDeleted = false,
    ) => ({
      id: `history-${id}`,
      facilityRecordStatus,
      facility: { id: `facility-${id}`, isDeleted },
      account: { id: `officer-${id}` },
      createdAt: new Date(batchBody.createdAt),
      updatedAt: new Date(batchBody.updatedAt),
    });
    repository.find.mockResolvedValue([
      Object.assign(batchEntity(BatchStatus.CLOSED), {
        managementHistoryList: [
          record('active', FacilityRecordStatus.ACTIVE),
          record('new', FacilityRecordStatus.NEW),
          record('ended', FacilityRecordStatus.ENDED),
          record('deleted', FacilityRecordStatus.ACTIVE, true),
        ],
      }),
    ]);
    repository.save.mockResolvedValue(batchEntity());

    const response = await batches().post(path).send({ name: 'New batch' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Create successfully', batchBody));
    expect(repository.find).toHaveBeenLastCalledWith({
      order: { createdAt: 'DESC' },
      take: 1,
      relations: { managementHistoryList: { facility: true, account: true } },
    });
    // One save: the batch and its records are stored together or not at all.
    expect(repository.save.mock.calls).toEqual([
      [
        {
          name: 'New batch',
          editedBy: { id: 'admin' },
          status: 'OPEN',
          managementHistoryList: [
            {
              facility: { id: 'facility-active' },
              account: { id: 'officer-active' },
              facilityRecordStatus: 'ACTIVE',
            },
            {
              facility: { id: 'facility-new' },
              account: { id: 'officer-new' },
              facilityRecordStatus: 'ACTIVE',
            },
          ],
        },
      ],
    ]);
  });

  it('rejects creation when an open batch already exists', async () => {
    repository.find.mockResolvedValue([batchEntity()]);

    const response = await batches().post(path).send({ name: 'New batch' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      errorBody({
        errorCode: 7,
        errorMessage: 'Incorrect flow',
        subErrorCode: 701,
        subErrorMessage: 'An open batch already exists',
      }),
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('rejects an invalid create body through the global validation pipe', async () => {
    const response = await batches().post(path).send({ name: 42 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      errorBody(
        { errorCode: 5, errorMessage: 'Bad Request Exception' },
        {
          message: {
            message: [
              'name must be shorter than or equal to 255 characters',
              'name must be a string',
            ],
            error: 'Bad Request',
            statusCode: 400,
          },
        },
      ),
    );
    expect(repository.find).not.toHaveBeenCalled();
  });

  it('lists a page of batches with the total page count', async () => {
    repository.findAndCount.mockResolvedValue([[batchEntity()], 7]);
    repository.countFacilities.mockResolvedValue(new Map([[batchBody.id, 4]]));

    const response = await batches().get(path).query({ page: 3, pageSize: 3 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      success('Get successfully', {
        batchList: [
          {
            ...batchBody,
            lastUpdate: { by: null, at: batchBody.updatedAt },
            facilityCount: 4,
          },
        ],
        totalPages: 3,
        totalItems: 7,
      }),
    );
    expect(repository.findAndCount).toHaveBeenCalledWith({
      order: { createdAt: 'DESC', id: 'ASC' },
      relations: { editedBy: { profile: true } },
      skip: 6,
      take: 3,
    });
  });

  it('lets other roles list batches but not change them', async () => {
    roles = [Role.INSPECTION_OFFICER];
    repository.findAndCount.mockResolvedValue([[batchEntity()], 1]);
    repository.countFacilities.mockResolvedValue(new Map());

    const list = await batches().get(path).query({ page: 1, pageSize: 10 });
    const changes = [
      await batches().post(path).send({ name: 'New batch' }),
      await batches().put(itemPath).send(update),
      await batches().delete(itemPath),
    ];

    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({
      data: { batchList: [{ id: batchBody.id }] },
    });
    expect(list.body).not.toHaveProperty('data.batchList.0.updatedAt');
    expect(list.body).not.toHaveProperty('data.batchList.0.lastUpdate');
    expect(changes.map(({ status }) => status)).toEqual([403, 403, 403]);
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('rejects a name used by another batch', async () => {
    repository.find.mockResolvedValue([]);
    repository.existsBy.mockResolvedValue(true);

    const responses = [
      await batches().post(path).send({ name: ' Taken ' }),
      await batches().put(itemPath).send(update),
    ];

    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(response.body).toEqual(
        errorBody({
          errorCode: 6,
          errorMessage: 'Data is existed',
          subErrorCode: 603,
          subErrorMessage: 'Batch name already exists',
        }),
      );
    }
    expect(repository.existsBy).toHaveBeenNthCalledWith(1, { name: 'Taken' });
    expect(repository.save).not.toHaveBeenCalled();
  });

  it.each([
    { name: '  ', status: 'OPEN' },
    { name: 'Batch', status: 'PAUSED' },
  ])('rejects the invalid update %j', async (body) => {
    const response = await batches().put(itemPath).send(body);

    expect(response.status).toBe(400);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('updates the loaded entity with save and returns the persisted fields', async () => {
    const existing = batchEntity();
    const updatedAt = '2026-12-02T00:00:00.000Z';
    repository.findOne.mockResolvedValue(existing);
    repository.save.mockResolvedValue({
      ...existing,
      ...update,
      updatedAt: new Date(updatedAt),
    });

    const response = await batches().put(itemPath).send(update);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      success('Update successfully', { ...batchBody, ...update, updatedAt }),
    );
    expect(repository.save).toHaveBeenCalledTimes(1);
    expect((repository.save.mock.calls as unknown[][])[0][0]).toBe(existing);
    expect(existing).toMatchObject({ ...update, editedBy: { id: 'admin' } });
  });

  it('returns the batch-not-found error when updating a missing batch', async () => {
    repository.findOne.mockResolvedValue(null);

    const response = await batches().put(itemPath).send(update);

    expect(response.status).toBe(404);
    expect(response.body).toEqual(errorBody(batchNotFound));
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('rejects updates to a closed batch', async () => {
    repository.findOne.mockResolvedValue(batchEntity(BatchStatus.CLOSED));

    const response = await batches().put(itemPath).send(update);

    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      errorBody({
        errorCode: 7,
        errorMessage: 'Incorrect flow',
        subErrorCode: 704,
        subErrorMessage: 'Closed batch cannot be updated',
      }),
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('deletes a batch without facilities and returns an empty 204 response', async () => {
    repository.findOne.mockResolvedValue(batchEntity(BatchStatus.CLOSED));
    repository.delete.mockResolvedValue({ affected: 1 });

    const response = await batches().delete(itemPath);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: batchBody.id },
      relations: { managementHistoryList: true },
    });
    expect(repository.delete).toHaveBeenCalledWith({ id: batchBody.id });
  });

  it('returns the batch-not-found error when deleting a missing batch', async () => {
    repository.findOne.mockResolvedValue(null);

    const response = await batches().delete(itemPath);

    expect(response.status).toBe(404);
    expect(response.body).toEqual(errorBody(batchNotFound));
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('rejects deletion when a batch has associated facilities', async () => {
    repository.findOne.mockResolvedValue({
      ...batchEntity(),
      managementHistoryList: [new ManagementHistoryEntity()],
    });

    const response = await batches().delete(itemPath);

    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      errorBody({
        errorCode: 7,
        errorMessage: 'Incorrect flow',
        subErrorCode: 702,
        subErrorMessage: 'Batch has associated facilities',
      }),
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
