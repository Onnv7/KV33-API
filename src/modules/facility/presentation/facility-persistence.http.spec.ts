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
  FacilityAppendix,
  FacilityRecordStatus,
  FacilityStatus,
  FireSafetyApprovalStatus,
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
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { FacilityExcelReader } from '../infrastructure/facility-excel.reader';
import { FacilityAppendixRepository } from '../infrastructure/facility-appendix.repository';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { FacilityRepository } from '../infrastructure/facility.repository';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { ManagementHistoryRepository } from '../infrastructure/management-history.repository';
import { FacilityModule } from '../facility.module';

const path = '/api/facility';
const itemPath = `${path}/facility-1`;
const commandCenter = {
  code: 'CC1',
  isDbDeclared: true,
  isTransmissionCommitted: false,
  hasInstalledTransmission: true,
};
const facilityScale = { numberOfFloors: 2, totalArea: 20, volume: 60 };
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
  facilityStatus: FacilityStatus.ACTIVE,
  facilityRecordStatus: FacilityRecordStatus.NEW,
  ownerType: OwnerType.ORGANIZATION,
  pc07RecordCode: 'PC07',
  commandCenter,
  streetName: 'Main Street',
  neighborhood: 'Quarter',
  ward: 'Ward',
  establishedYear: 2020,
  fireSafetyApprovalStatus: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
  facilityAppendixList: [appendix.name],
  industryId: industry.id,
  ...facilityScale,
};
const created = {
  id: 'facility-1',
  name: 'Test facility',
  ownerType: 'ORGANIZATION',
  pc07RecordCode: 'PC07',
  commandCenter,
  streetName: 'Main Street',
  neighborhood: 'Quarter',
  ward: 'Ward',
  establishedYear: 2020,
  fireSafetyApprovalStatus: 'APPROVED_AND_ACCEPTED',
  facilityAppendixList: ['APPENDIX_3'],
  facilityScale,
  industry: { id: 'industry-1', name: 'Industry' },
};

function facilityEntity() {
  return {
    ...created,
    facilityStatus: facilityBody.facilityStatus,
    industry,
    facilityAppendixList: [appendix],
    managementHistoryList: [
      { batch, account, facilityRecordStatus: FacilityRecordStatus.NEW },
    ],
    editedBy: account,
    inspectionList: [],
  };
}

const facilities = {
  create: jest.fn(),
  save: jest.fn(),
  manager: {
    transaction: (run: (manager: object) => unknown) =>
      run({
        findOneOrFail: () => Promise.resolve({ customValues: null }),
        save: (_entity: unknown, value: unknown): unknown =>
          facilities.save(value),
      }),
  },
  findOne: jest.fn(),
  findOneOrFailByIdWithOpenedBatch: jest.fn(),
  findAllWithFilters: jest.fn(),
  findAllByAccount: jest.fn(),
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

describe('Facility HTTP persistence', () => {
  let app: INestApplication<import('node:http').Server>;
  let actingUser: { id: string; role: Role } | undefined;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [TestFacilityDependencies, FacilityModule],
      providers: [JwtGuard, RoleGuard],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: unknown }>().user =
            actingUser;
          app.get(AuthContextProvider).setAuthContext({
            user: actingUser && { ...actingUser, username: actingUser.id },
          });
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
    actingUser = { id: account.id, role: Role.INSPECTION_OFFICER };
    facilities.create.mockImplementation((fields: object) => ({
      id: 'facility-1',
      ...fields,
    }));
    facilities.save.mockImplementation((value: unknown) =>
      Promise.resolve(value),
    );
    facilities.findOne.mockResolvedValue(facilityEntity());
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

  const otherAppendix = { name: FacilityAppendix.APPENDIX_2_GROUP_1 };

  function persistedCreation(body = facilityBody) {
    return {
      id: 'facility-1',
      name: body.name,
      facilityStatus: body.facilityStatus,
      ownerType: body.ownerType,
      pc07RecordCode: body.pc07RecordCode,
      commandCenter: body.commandCenter,
      streetName: body.streetName,
      neighborhood: body.neighborhood,
      ward: body.ward,
      establishedYear: body.establishedYear,
      fireSafetyApprovalStatus: body.fireSafetyApprovalStatus,
      facilityAppendixList: [appendix],
      facilityScale: {
        numberOfFloors: body.numberOfFloors,
        totalArea: body.totalArea,
        volume: body.volume,
      },
      industry,
      managementHistoryList: [
        { facilityRecordStatus: body.facilityRecordStatus, account, batch },
      ],
    };
  }

  it('saves the complete facility as a new record on create', async () => {
    const response = await api()
      .post(path)
      .send({
        ...facilityBody,
        facilityRecordStatus: FacilityRecordStatus.ACTIVE,
        batchId: batch.id,
      });

    expect(response.status).toBe(200);
    expect(facilities.save.mock.calls).toEqual([
      [{ ...persistedCreation(), customValues: null }],
    ]);
  });

  it('saves the entire list in one call and clears approval without appendix 3', async () => {
    appendices.findByNames.mockResolvedValueOnce([appendix]);
    appendices.findByNames.mockResolvedValueOnce([otherAppendix]);
    const secondBody = { ...facilityBody, name: 'Second facility' };
    const response = await api()
      .post(`${path}/list`)
      .send({
        batchId: batch.id,
        facilityList: [
          facilityBody,
          { ...secondBody, facilityAppendixList: [otherAppendix.name] },
        ],
      });

    expect(response.status).toBe(200);
    expect(facilities.save.mock.calls).toEqual([
      [
        [
          persistedCreation(),
          {
            ...persistedCreation(secondBody),
            facilityAppendixList: [otherAppendix],
            fireSafetyApprovalStatus: null,
          },
        ],
      ],
    ]);
  });

  it('saves all updated fields and clears approval without appendix 3', async () => {
    const stored = {
      ...facilityEntity(),
      fireSafetyApprovalStatus: null,
    };
    stored.commandCenter = {
      ...stored.commandCenter,
      id: 'command-1',
    } as typeof stored.commandCenter;
    stored.facilityScale = {
      ...stored.facilityScale,
      id: 'scale-1',
    } as typeof stored.facilityScale;
    stored.managementHistoryList[0].facilityRecordStatus =
      FacilityRecordStatus.ACTIVE;
    const nextIndustry = { ...industry, id: 'industry-2' };
    const body = {
      ...facilityBody,
      name: 'Updated facility',
      facilityStatus: FacilityStatus.INACTIVE,
      facilityRecordStatus: FacilityRecordStatus.ENDED,
      ownerType: OwnerType.INDIVIDUAL,
      pc07RecordCode: 'PC07-new',
      commandCenter: {
        code: 'CC2',
        isDbDeclared: false,
        isTransmissionCommitted: true,
        hasInstalledTransmission: false,
      },
      streetName: 'New street',
      neighborhood: 'New quarter',
      ward: 'New ward',
      establishedYear: 2024,
      fireSafetyApprovalStatus: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
      facilityAppendixList: [otherAppendix.name],
      industryId: nextIndustry.id,
      numberOfFloors: 3,
      totalArea: 30,
      volume: 90,
    };
    facilities.findOne.mockResolvedValue(stored);
    industries.findOne.mockResolvedValue(nextIndustry);
    appendices.find.mockResolvedValue([otherAppendix]);

    const response = await api()
      .put(itemPath)
      .query({ batchId: batch.id })
      .send(body);

    expect(response.status).toBe(200);
    const expected = persistedCreation({
      ...body,
      facilityAppendixList: [appendix.name],
    });
    expect(facilities.save.mock.calls).toEqual([
      [
        {
          ...expected,
          commandCenter: { ...body.commandCenter, id: 'command-1' },
          facilityScale: { ...expected.facilityScale, id: 'scale-1' },
          industry: nextIndustry,
          fireSafetyApprovalStatus: null,
          facilityAppendixList: [otherAppendix],
          editedBy: account,
          updatedAt: expect.any(Date) as unknown,
          inspectionList: [],
          customValues: null,
        },
      ],
    ]);
  });
});
