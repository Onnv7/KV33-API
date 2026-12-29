jest.mock('../infrastructure/apply-builtin-fields', () => ({
  facilityFields: jest.fn(),
  applyBuiltinFields: jest.fn(),
}));
jest.mock('../../table-column/infrastructure/apply-custom-values', () => ({
  applyCustomValues: (
    _manager: unknown,
    _table: unknown,
    _row: unknown,
    current: unknown,
    changes: Record<string, unknown>,
  ) => Promise.resolve(Object.keys(changes).length ? changes : current),
}));
jest.mock('../../table-column/infrastructure/table-column-lock', () => ({
  lockTableColumns: jest.fn(),
}));

import {
  Global,
  Module,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { EntityNotFoundError, In } from 'typeorm';
import {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  Role,
} from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { AppError } from '../../../shared/http/response.model';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { FacilityExcelReader } from '../infrastructure/facility-excel.reader';
import { FacilityAppendixRepository } from '../infrastructure/facility-appendix.repository';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { FacilityRepository } from '../infrastructure/facility.repository';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { ManagementHistoryRepository } from '../infrastructure/management-history.repository';
import { FacilityModule } from '../facility.module';
import { FacilityPlanImageEntity } from '../../../database/entities/facility-plan-image.entity';
import { DiskFacilityPlanStorage } from '../infrastructure/disk-facility-plan-storage';

const path = '/api/facility';
const itemPath = `${path}/facility-1`;
const accountPath = `${path}/account/account-1`;
const importPath = `${path}/import-from-previous-batch`;
const query = { page: 2, pageSize: 2, batchId: 'batch-1', key: 'test' };
const commandCenter = {
  code: 'CC1',
};
const industry = {
  id: 'industry-1',
  name: 'Industry',
  field: { id: 'field-1', name: 'Field' },
};
const appendix = { name: FacilityAppendix.APPENDIX_3 };
const account = {
  id: 'account-1',
  profile: { firstName: 'Test', lastName: 'Officer' },
};
const batch = { id: 'batch-1', status: BatchStatus.OPEN };
const facilityBody = {
  name: 'Test facility',
  facilityRecordStatus: FacilityRecordStatus.NEW,

  pc07RecordCode: 'PC07',
  commandCenter,
  streetName: 'Main Street',
  neighborhood: 'Quarter',
  ward: 'Ward',

  industryId: industry.id,
};
const created = {
  customValues: null,
  id: 'facility-1',
  name: 'Test facility',

  pc07RecordCode: 'PC07',
  commandCenter,
  streetName: 'Main Street',
  neighborhood: 'Quarter',
  ward: 'Ward',

  industry: { id: 'industry-1', name: 'Industry' },
  field: { id: 'field-1', name: 'Field' },
};
const detail = {
  ...created,
  facilityRecordStatus: 'NEW',

  managementOfficer: 'Test Officer',
  managementOfficerId: account.id,
  canDelete: true,
  customValues: null,
};

function facilityEntity() {
  return {
    ...created,
    industry,

    managementHistoryList: [
      { batch, account, facilityRecordStatus: FacilityRecordStatus.NEW },
    ],
    editedBy: account,
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    inspectionList: [],
  };
}

const timestamp: unknown = expect.stringMatching(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
);

function success(message: string, data?: object) {
  return { success: true, message, ...(data && { data }), timestamp };
}

function failure(error: object, devError = {}) {
  return {
    success: false,
    error,
    ...(process.env.NODE_ENV !== 'production' && { devError }),
    timestamp,
  };
}

const notFound = (subErrorCode: number, subErrorMessage: string) => ({
  errorCode: 1,
  errorMessage: 'Not found',
  subErrorCode,
  subErrorMessage,
});
const incorrectFlow = (subErrorCode: number, subErrorMessage: string) => ({
  errorCode: 7,
  errorMessage: 'Incorrect flow',
  subErrorCode,
  subErrorMessage,
});
const batchNotFound = notFound(103, 'Batch not found');
const facilityNotFound = notFound(104, 'Facility not found');
const industryNotFound = notFound(102, 'Industry not found');
const invalidData = { errorCode: 5, errorMessage: 'Data sent invalid' };
const forbidden = { errorCode: 8, errorMessage: 'Forbidden' };
const removeFacilityPlans = jest.fn<Promise<void>, [string]>();

const facilities = {
  create: jest.fn(),
  save: jest.fn(),
  deletePlans: jest.fn(),
  manager: {
    transaction: (run: (manager: object) => unknown) =>
      run({
        findOneOrFail: () => Promise.resolve({ customValues: null }),
        save: (_entity: unknown, value: unknown): unknown =>
          facilities.save(value),
        delete: (entity: unknown, where: unknown): unknown =>
          facilities.deletePlans(entity, where),
      }),
  },
  findOne: jest.fn(),
  findOneOrFailByIdWithOpenedBatch: jest.fn(),
  findAllWithFilters: jest.fn(),
  findAllByAccount: jest.fn(),
  findUsage: jest.fn(),
  getStatisticsRaw: jest.fn(),
};
const batches = { findOne: jest.fn(), find: jest.fn() };
const accounts = { findOneBy: jest.fn() };
const industries = { findOne: jest.fn() };
const appendices = { findByNames: jest.fn(), find: jest.fn() };
const histories = { save: jest.fn() };
const excel = { readDataSheet: jest.fn() };
const fakeProviders = [
  { provide: FacilityRepository, useValue: facilities },
  { provide: BatchRepository, useValue: batches },
  { provide: AccountRepository, useValue: accounts },
  { provide: IndustryRepository, useValue: industries },
  { provide: FacilityAppendixRepository, useValue: appendices },
  { provide: ManagementHistoryRepository, useValue: histories },
  { provide: FacilityExcelReader, useValue: excel },
];

@Global()
@Module({
  providers: [...fakeProviders, AuthContextProvider],
  exports: [
    ...fakeProviders.map(({ provide }) => provide),
    AuthContextProvider,
  ],
})
class TestFacilityDependencies {}

@Module({
  imports: [TestFacilityDependencies, FacilityModule],
  providers: [RoleGuard],
})
class TestFacilityApp {}

describe('Facility HTTP contract', () => {
  let app: INestApplication<import('node:http').Server>;
  let actingUser: { id: string; role: Role } | undefined;

  beforeAll(async () => {
    app = await NestFactory.create(TestFacilityApp, { logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalGuards(
      {
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: unknown }>().user =
            actingUser;
          app.get(AuthContextProvider).setAuthContext({
            user: actingUser && { ...actingUser, username: actingUser.id },
          });
          return true;
        },
      },
      app.get(RoleGuard),
    );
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
    removeFacilityPlans.mockResolvedValue(undefined);
    jest
      .spyOn(app.get(DiskFacilityPlanStorage), 'removeFacility')
      .mockImplementation(removeFacilityPlans);
    actingUser = { id: account.id, role: Role.INSPECTION_OFFICER };
    facilities.create.mockImplementation((fields: object) => ({
      id: 'facility-1',
      ...fields,
    }));
    facilities.save.mockImplementation((value: unknown) =>
      Promise.resolve(value),
    );
    facilities.findOne.mockResolvedValue(facilityEntity());
    facilities.findUsage.mockImplementation((ids: string[]) =>
      Promise.resolve(ids.map((id) => ({ id, histories: 1, inspections: 0 }))),
    );
    facilities.findOneOrFailByIdWithOpenedBatch.mockResolvedValue(
      facilityEntity(),
    );
    batches.findOne.mockResolvedValue(batch);
    accounts.findOneBy.mockResolvedValue(account);
    industries.findOne.mockResolvedValue(industry);
    appendices.findByNames.mockResolvedValue([appendix]);
    appendices.find.mockResolvedValue([appendix]);
  });

  afterAll(async () => {
    await app?.close();
  });

  const api = () => request(app.getHttpServer());

  it('accepts 5000 batch-update items over the default request size limit', async () => {
    facilities.findOne
      .mockResolvedValue(null)
      .mockResolvedValueOnce(facilityEntity());
    const missingId = '6af76fee-3e95-47b4-984f-b1839ee4209c';
    const items = [
      { facilityId: created.id, changes: { name: 'Updated' } },
      ...Array.from({ length: 4999 }, () => ({
        facilityId: missingId,
        changes: {},
      })),
    ];
    const response = await api()
      .patch(`${path}/batch-update`)
      .query({ batchId: batch.id })
      .send({ items });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      success('Update successfully', {
        saved: [created.id],
        failed: Array.from({ length: 4999 }, () => ({
          facilityId: missingId,
          message: ErrorResponseData.FACILITY_NOT_FOUND.subErrorMessage,
        })),
      }),
    );
    expect(facilities.save).toHaveBeenCalledTimes(1);
  });

  describe.each([
    {
      route: path,
      payload: (body: typeof facilityBody) => ({ ...body, batchId: batch.id }),
      data: created,
    },
    {
      route: `${path}/list`,
      payload: (body: typeof facilityBody) => ({
        facilityList: [body],
        batchId: batch.id,
      }),
      data: undefined,
    },
  ])('POST $route', ({ route, payload, data }) => {
    it('creates facilities', async () => {
      const response = await api().post(route).send(payload(facilityBody));
      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        success('Create successfully', data as object | undefined),
      );
      expect(facilities.save).toHaveBeenCalledTimes(1);
    });

    it('ignores the former operating status field', async () => {
      await api()
        .post(route)
        .send(
          payload({
            ...facilityBody,
            facilityStatus: 'ACTIVE',
          } as typeof facilityBody),
        );
      expect(facilities.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          facilityStatus: expect.anything() as unknown,
        }),
      );
    });

    it.each([
      {
        reason: 'industry',
        repository: industries.findOne,
        status: 404,
        error: industryNotFound,
        value: null,
      },
      {
        reason: 'open batch',
        repository: batches.findOne,
        status: 404,
        error: batchNotFound,
        value: null,
      },
    ])(
      'rejects a missing $reason',
      async ({ repository, status, error, value }) => {
        repository.mockResolvedValue(value);
        const response = await api().post(route).send(payload(facilityBody));
        expect(response.status).toBe(status);
        expect(response.body).toEqual(failure(error));
        expect(facilities.save).not.toHaveBeenCalled();
      },
    );
  });

  it('keeps the timestamp for admins when the editor profile is missing', async () => {
    actingUser = { id: 'admin', role: Role.ADMIN };
    facilities.findOne.mockResolvedValue({
      ...facilityEntity(),
      editedBy: { id: 'old' },
    });
    const response = await api()
      .get(itemPath)
      .query({ batchId: batch.id })
      .expect(200);
    expect(response.body).toEqual(
      success('Get successfully', {
        ...detail,
        lastUpdate: { by: null, at: '2026-12-01T00:00:00.000Z' },
      }),
    );
  });
  it('gets facility details for the requested batch', async () => {
    const response = await api().get(itemPath).query({ batchId: batch.id });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Get successfully', detail));
  });

  it('returns an internal error when there is no facility for the requested batch', async () => {
    facilities.findOne.mockResolvedValue(null);
    const message =
      "Cannot read properties of null (reading 'managementHistoryList')";
    const response = await api().get(itemPath).query({ batchId: batch.id });
    expect(response.status).toBe(500);
    expect(response.body).toEqual(
      failure({ errorCode: 2, errorMessage: message }, { message }),
    );
  });

  it('updates a facility and returns the message without data', async () => {
    const response = await api()
      .put(itemPath)
      .query({ batchId: batch.id })
      .send(facilityBody);
    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Update successfully'));
    expect(facilities.save).toHaveBeenCalledTimes(1);
  });

  const storedWithRecordStatus = (status: FacilityRecordStatus) => {
    const stored = facilityEntity();
    stored.managementHistoryList[0].facilityRecordStatus = status;
    return stored;
  };

  it('rejects ending a new record', async () => {
    const response = await api()
      .put(itemPath)
      .query({ batchId: batch.id })
      .send({
        ...facilityBody,
        facilityRecordStatus: FacilityRecordStatus.ENDED,
      });
    expect(response.status).toBe(400);
    expect(response.body).toEqual(
      failure(
        incorrectFlow(707, 'Only an active facility record can be ended'),
      ),
    );
    expect(facilities.save).not.toHaveBeenCalled();
  });

  it('ends an active record', async () => {
    facilities.findOne.mockResolvedValue(
      storedWithRecordStatus(FacilityRecordStatus.ACTIVE),
    );
    const facilityRecordStatus = FacilityRecordStatus.ENDED;
    await api()
      .put(itemPath)
      .query({ batchId: batch.id })
      .send({ ...facilityBody, facilityRecordStatus });
    expect(facilities.save).toHaveBeenCalledWith(
      expect.objectContaining({
        managementHistoryList: [
          expect.objectContaining({ facilityRecordStatus }),
        ],
      }),
    );
  });

  it.each([
    {
      reason: 'facility in the open batch',
      repository: facilities.findOne,
      error: facilityNotFound,
      value: null,
    },
    {
      reason: 'industry',
      repository: industries.findOne,
      error: industryNotFound,
      value: null,
    },
  ])(
    'rejects an update with a missing $reason',
    async ({ repository, error, value }) => {
      repository.mockResolvedValue(value);
      const response = await api()
        .put(itemPath)
        .query({ batchId: batch.id })
        .send(facilityBody);
      expect(response.status).toBe(404);
      expect(response.body).toEqual(failure(error));
      expect(facilities.save).not.toHaveBeenCalled();
    },
  );

  describe.each([
    {
      action: 'update',
      send: () =>
        api().put(itemPath).query({ batchId: batch.id }).send(facilityBody),
    },
    { action: 'delete', send: () => api().delete(itemPath) },
    {
      action: 'delete a list',
      send: () =>
        api()
          .delete(`${path}/delete-facility-list`)
          .send({ facilityIdList: ['facility-1'] }),
    },
  ])('permission to $action', ({ send }) => {
    it('forbids an officer who does not manage the facility', async () => {
      actingUser = { id: 'other', role: Role.INSPECTION_OFFICER };
      const response = await send();
      expect(response.status).toBe(403);
      expect(response.body).toEqual(failure(forbidden));
      expect(facilities.save).not.toHaveBeenCalled();
    });

    it('allows an admin who does not manage the facility', async () => {
      actingUser = { id: 'other', role: Role.ADMIN };
      expect((await send()).status).toBe(200);
      expect(facilities.save).toHaveBeenCalledTimes(1);
    });
  });

  it('marks a listed facility with related records as not deletable', async () => {
    facilities.findAllWithFilters.mockResolvedValue([[facilityEntity()], 1]);
    facilities.findUsage.mockResolvedValue([
      { id: 'facility-1', histories: 1, inspections: 1 },
    ]);
    const response = await api().get(path).query(query);
    expect(response.body).toHaveProperty(
      'data.facilityList.0.canDelete',
      false,
    );
  });

  const page = { facilityList: [detail], totalItems: 5, totalPages: 3 };

  it('lists all facilities with pagination and forwards filters', async () => {
    facilities.findAllWithFilters.mockResolvedValue([[facilityEntity()], 5]);
    const response = await api()
      .get(path)
      .query({ ...query, status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Get successfully', page));
    expect(facilities.findAllWithFilters).toHaveBeenCalledWith({
      ...query,
      filters: expect.objectContaining({ status: ['ACTIVE'] }) as unknown,
    });
  });

  it.each([
    { access: 'own', id: account.id, role: Role.INSPECTION_OFFICER },
    { access: 'another account as admin', id: 'admin', role: Role.ADMIN },
  ])('lists facilities for $access', async ({ id, role }) => {
    actingUser = { id, role: role };
    facilities.findAllByAccount.mockResolvedValue([[facilityEntity()], 5]);
    const response = await api().get(accountPath).query(query);
    expect(response.status).toBe(200);
    const lastUpdate = { by: 'Test Officer', at: '2026-12-01T00:00:00.000Z' };
    expect(response.body).toEqual(
      success(
        'Get successfully',
        role === Role.ADMIN
          ? { ...page, facilityList: [{ ...detail, lastUpdate }] }
          : page,
      ),
    );
    expect(facilities.findAllByAccount).toHaveBeenCalledWith({
      ...query,
      accountId: account.id,
      filters: expect.any(Object) as unknown,
    });
  });

  it('forbids a non-admin from listing another account', async () => {
    actingUser = { id: 'account-2', role: Role.LEADER };
    const response = await api().get(accountPath).query(query);
    expect(response.status).toBe(403);
    expect(response.body).toEqual(failure(forbidden));
    expect(facilities.findAllByAccount).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'forwards sort and rejects invalid keys for account scope %s',
    async (scoped) => {
      const endpoint = scoped ? accountPath : path;
      const list = scoped
        ? facilities.findAllByAccount
        : facilities.findAllWithFilters;
      list.mockResolvedValue([[], 0]);

      await api()
        .get(endpoint)
        .query({ ...query, pageSize: 0, sortBy: 'field', sortDir: 'asc' })
        .expect(200);
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({
          pageSize: 0,
          sortBy: 'field',
          sortDir: 'asc',
        }),
      );

      const response = await api()
        .get(endpoint)
        .query({ ...query, sortBy: 'facility.id' })
        .expect(400);
      expect(response.body).toHaveProperty(
        'error.errorCode',
        ErrorResponseData.DATA_SEND_INVALID.errorCode,
      );
      expect(list).toHaveBeenCalledTimes(1);
    },
  );

  it.each([false, true])(
    'forwards repeated custom column filters on the account list: %s',
    async (scoped) => {
      const columns = [
        '00000000-0000-4000-8000-000000000001:ORGANIZATION',
        '00000000-0000-4000-8000-000000000002:APPENDIX_3',
      ];
      const list = scoped
        ? facilities.findAllByAccount
        : facilities.findAllWithFilters;
      list.mockResolvedValue([[facilityEntity()], 1]);
      await api()
        .get(scoped ? accountPath : path)
        .query({
          ...query,
          columns,
          ownerType: 'INDIVIDUAL',
          facilityAppendixList: 'APPENDIX_7',
          fireSafetyApprovalStatus: 'APPROVED_AND_ACCEPTED',
        })
        .expect(200);
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({ columns }) as unknown,
        }),
      );
      const [options] = list.mock.calls[0] as [{ filters: object }];
      expect(options.filters).not.toHaveProperty('ownerType');
      expect(options.filters).not.toHaveProperty('facilityAppendixList');
      expect(options.filters).not.toHaveProperty('fireSafetyApprovalStatus');
    },
  );

  it('imports a multipart Excel file', async () => {
    const rows = [facilityEntity()];
    const file = Buffer.from('workbook');
    excel.readDataSheet.mockResolvedValue(rows);
    const response = await api()
      .post(`${path}/excel`)
      .attach('file', file, 'facilities.xlsx');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(success('Create successfully'));
    expect(excel.readDataSheet).toHaveBeenCalledWith(file);
    expect(facilities.save).toHaveBeenCalledWith(rows[0]);
  });

  it('rejects invalid Excel data', async () => {
    excel.readDataSheet.mockRejectedValue(
      new AppError(ErrorResponseData.DATA_SEND_INVALID),
    );
    const response = await api()
      .post(`${path}/excel`)
      .attach('file', Buffer.from('invalid'), 'invalid.xlsx');
    expect(response.status).toBe(400);
    expect(response.body).toEqual(failure(invalidData));
    expect(facilities.save).not.toHaveBeenCalled();
  });

  it('returns an internal error when the Excel file is missing', async () => {
    const message = "Cannot read properties of undefined (reading 'buffer')";
    const response = await api().post(`${path}/excel`);
    expect(response.status).toBe(500);
    expect(response.body).toEqual(
      failure({ errorCode: 2, errorMessage: message }, { message }),
    );
    expect(excel.readDataSheet).not.toHaveBeenCalled();
  });

  describe.each([
    { route: itemPath, id: 'facility-1' },
    { route: `${path}/delete-facility-list`, id: 'body-id' },
  ])('DELETE $route', ({ route, id }) => {
    it('soft deletes the requested facility', async () => {
      const response = await api()
        .delete(route)
        .send({ facilityIdList: ['body-id'] });
      expect(response.status).toBe(200);
      expect(response.body).toEqual(success('Delete successfully'));
      expect(facilities.findOneOrFailByIdWithOpenedBatch).toHaveBeenCalledTimes(
        1,
      );
      expect(facilities.findOneOrFailByIdWithOpenedBatch).toHaveBeenCalledWith(
        id,
        false,
        {
          managementHistoryList: { account: true },
        },
      );
      expect(facilities.save).toHaveBeenCalledWith([
        expect.objectContaining({ id: 'facility-1', isDeleted: true }),
      ]);
      expect(facilities.deletePlans).toHaveBeenCalledWith(
        FacilityPlanImageEntity,
        { facilityId: In(['facility-1']) },
      );
      expect(removeFacilityPlans).toHaveBeenCalledWith('facility-1');
    });

    it.each([
      {
        reason: 'open batch',
        code: ErrorResponseData.BATCH_NOT_FOUND,
        body: batchNotFound,
      },
      {
        reason: 'facility',
        code: ErrorResponseData.FACILITY_NOT_FOUND,
        body: facilityNotFound,
      },
    ])(
      'returns the lookup error for a missing $reason',
      async ({ code, body }) => {
        facilities.findOneOrFailByIdWithOpenedBatch.mockRejectedValue(
          new AppError(code),
        );
        const response = await api()
          .delete(route)
          .send({ facilityIdList: ['body-id'] });
        expect(response.status).toBe(404);
        expect(response.body).toEqual(failure(body));
        expect(facilities.save).not.toHaveBeenCalled();
      },
    );

    it('returns an internal error when TypeORM cannot find the facility', async () => {
      const error = new EntityNotFoundError(FacilityEntity, { id });
      facilities.findOneOrFailByIdWithOpenedBatch.mockRejectedValue(error);
      const response = await api()
        .delete(route)
        .send({ facilityIdList: ['body-id'] });
      expect(response.status).toBe(500);
      expect(response.body).toEqual(
        failure(
          { errorCode: 2, errorMessage: error.message },
          { message: error.message },
        ),
      );
      expect(facilities.save).not.toHaveBeenCalled();
    });

    it.each([
      { relation: 'histories', count: 2 },
      { relation: 'inspections', count: 1 },
    ])(
      'rejects deletion with associated $relation records',
      async ({ relation, count }) => {
        facilities.findUsage.mockResolvedValue([
          {
            id: 'facility-1',
            histories: 1,
            inspections: 0,
            [relation]: count,
          },
        ]);
        const response = await api()
          .delete(route)
          .send({ facilityIdList: ['body-id'] });
        expect(response.status).toBe(400);
        expect(response.body).toEqual(
          failure(
            incorrectFlow(
              703,
              'Cannot delete facility because it has associated records.',
            ),
          ),
        );
        expect(facilities.save).not.toHaveBeenCalled();
      },
    );
  });

  describe('previous-batch import', () => {
    const previous = {
      id: 'batch-0',
      managementHistoryList: [
        {
          id: 'h1',
          facility: { id: 'f1' },
          facilityRecordStatus: FacilityRecordStatus.NEW,
        },
        {
          id: 'h2',
          facility: { id: 'f2' },
          facilityRecordStatus: FacilityRecordStatus.ACTIVE,
        },
        {
          id: 'h3',
          facility: { id: 'f3' },
          facilityRecordStatus: FacilityRecordStatus.ENDED,
        },
      ],
    };

    beforeEach(() => {
      actingUser = { id: 'admin', role: Role.ADMIN };
      batches.find.mockResolvedValue([batch, previous]);
      histories.save.mockResolvedValue([]);
    });

    it('skips facilities already in the latest batch and deleted ones', async () => {
      batches.find.mockResolvedValue([
        { ...batch, managementHistoryList: [{ facility: { id: 'f1' } }] },
        {
          ...previous,
          managementHistoryList: [
            ...previous.managementHistoryList,
            {
              id: 'h4',
              facility: { id: 'f4', isDeleted: true },
              facilityRecordStatus: FacilityRecordStatus.ACTIVE,
            },
          ],
        },
      ]);
      const response = await api().post(importPath);
      expect(response.status).toBe(200);
      expect(histories.save.mock.calls).toEqual([
        [[expect.objectContaining({ facility: { id: 'f2' } })]],
      ]);
    });

    it('copies the active and new facilities in one array', async () => {
      const response = await api().post(importPath);
      expect(response.status).toBe(200);
      expect(response.body).toEqual(success('Create successfully'));
      expect(histories.save.mock.calls).toEqual([
        [
          [
            { facility: { id: 'f1' }, batch, facilityRecordStatus: 'ACTIVE' },
            { facility: { id: 'f2' }, batch, facilityRecordStatus: 'ACTIVE' },
          ],
        ],
      ]);
    });

    it.each([0, 1])('rejects import with only %i batches', async (count) => {
      batches.find.mockResolvedValue([batch].slice(0, count));
      const response = await api().post(importPath);
      expect(response.status).toBe(400);
      expect(response.body).toEqual(
        failure(incorrectFlow(705, 'No previous batch exists')),
      );
      expect(histories.save).not.toHaveBeenCalled();
    });

    it('reports a failed import save', async () => {
      histories.save.mockRejectedValue(new Error('save failed'));
      const response = await api().post(importPath);
      expect(response.status).toBe(500);
      expect(response.body).toEqual(
        failure(
          { errorCode: 2, errorMessage: 'save failed' },
          { message: 'save failed' },
        ),
      );
    });
  });

  describe.each([
    { route: `${path}/statistics/batch/batch-1`, accountId: undefined },
    {
      route: `${path}/statistics/account/account-2/batch/batch-1`,
      accountId: 'account-2',
    },
  ])('GET $route', ({ route, accountId }) => {
    const emptyStatistics = {
      totalFacilities: { total: 0, active: 0, new: 0, ended: 0 },
      columns: [],
    };
    it('returns dynamic column statistics with total facilities', async () => {
      const columns = [
        {
          id: 'column',
          label: 'Choice',
          multiple: true,
          role: 'appendix',
          rows: [{ id: 'none', name: '', count: 2 }],
        },
      ];
      facilities.getStatisticsRaw.mockResolvedValue({
        totalFacilities: { total: '5' },
        facilityStatusCounts: [
          { facilityRecordStatus: FacilityRecordStatus.NEW, count: '5' },
        ],
        columns,
      });
      const response = await api().get(route).expect(200);
      expect(response.body).toEqual(
        success('Get successfully', {
          totalFacilities: { total: 5, active: 0, new: 5, ended: 0 },
          columns,
        }),
      );
      expect(facilities.getStatisticsRaw).toHaveBeenCalledWith(
        'batch-1',
        accountId,
      );
    });
    it('returns zero counts for an empty result', async () => {
      facilities.getStatisticsRaw.mockResolvedValue({
        totalFacilities: { total: '0' },
        facilityStatusCounts: [],
        columns: [],
      });
      const response = await api().get(route).expect(200);
      expect(response.body).toEqual(
        success('Get successfully', emptyStatistics),
      );
    });

    it('reports a failed statistics query', async () => {
      const message = 'statistics query failed';
      facilities.getStatisticsRaw.mockRejectedValue(new Error(message));
      const response = await api().get(route);
      expect(response.status).toBe(500);
      expect(response.body).toEqual(
        failure({ errorCode: 2, errorMessage: message }, { message }),
      );
    });
  });

  it.each([
    {
      route: path,
      method: 'get' as const,
      messages: ['batchId should not be empty', 'batchId must be a string'],
    },
    {
      route: accountPath,
      method: 'get' as const,
      messages: ['batchId should not be empty', 'batchId must be a string'],
    },
    {
      route: path,
      method: 'post' as const,
      body: { ...facilityBody, name: 17, batchId: batch.id },
      messages: ['name must be a string'],
    },
    {
      route: `${path}/list`,
      method: 'post' as const,
      body: { facilityList: [], batchId: batch.id },
      messages: ['facilityList must contain at least 1 elements'],
    },
    {
      route: itemPath,
      method: 'put' as const,
      body: facilityBody,
      messages: ['batchId should not be empty', 'batchId must be a string'],
    },
  ])(
    'validates inputs to $method $route',
    async ({ route, method, body, messages }) => {
      const call = api()[method](route);
      if (body) call.send(body);
      const response = await call;
      expect(response.status).toBe(400);
      expect(response.body).toEqual(
        failure(
          { errorCode: 5, errorMessage: 'Bad Request Exception' },
          {
            message: {
              message: messages,
              error: 'Bad Request',
              statusCode: 400,
            },
          },
        ),
      );
    },
  );

  it.each([
    { route: path, method: 'post' as const },
    { route: `${path}/list`, method: 'post' as const },
    { route: itemPath, method: 'put' as const },
    { route: `${path}/excel`, method: 'post' as const },
    { route: itemPath, method: 'delete' as const },
    { route: `${path}/delete-facility-list`, method: 'delete' as const },
    { route: importPath, method: 'post' as const },
  ])(
    'rejects unauthenticated and wrong-role requests to $method $route',
    async ({ route, method }) => {
      actingUser = undefined;
      const anonymous = await api()[method](route);
      expect(anonymous.status).toBe(401);
      expect(anonymous.body).toEqual(
        failure({ errorCode: 3, errorMessage: 'Unauthorized' }),
      );

      actingUser = { id: 'leader', role: Role.LEADER };
      const denied = await api()[method](route);
      expect(denied.status).toBe(403);
      expect(denied.body).toEqual(failure(forbidden));
    },
  );

  it.each([
    path,
    itemPath,
    accountPath,
    `${path}/statistics/batch/batch-1`,
    `${path}/statistics/account/account-1/batch/batch-1`,
  ])('rejects unauthenticated GET %s', async (route) => {
    actingUser = undefined;
    const response = await api().get(route);
    expect(response.status).toBe(403);
    const message = 'Forbidden resource';
    expect(response.body).toEqual(
      failure({ errorCode: 8, errorMessage: message }, { message }),
    );
  });
  it('keeps duplicate-key failures as the existing generic HTTP 500 response', async () => {
    facilities.save.mockRejectedValueOnce(
      Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }),
    );
    const response = await api()
      .post(path)
      .send({ ...facilityBody, batchId: batch.id });
    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({
      success: false,
      error: { errorCode: 2, errorMessage: 'Duplicate entry' },
    });
  });
});
