import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { DataSource, EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import {
  FacilityAppendix,
  FacilityStatus,
  Role,
} from '../../../shared/domain/enums';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { PenaltyService } from '../application/penalty-service';
import type { StoredPenalty } from '../application/penalty-port';
import { TypeOrmPenaltyStore } from '../infrastructure/typeorm-penalty-store';
import { PenaltyController } from './penalty.controller';

const path = '/penalty';
const inspectionId = 'inspection-1';
const itemPath = `${path}/${inspectionId}`;
const officerId = 'officer-1';
const editorId = 'admin-1';
const range = { from: '2026-12-25', to: '2026-12-26' };
const fields = { shortcomingCount: 2, violationCount: 1, fineMillions: 0.125 };
const totals = { ...fields, penalties: 1 };
const summary = {
  ...totals,
  facilities: 1,
  byDay: [],
  columnFacets: [],
  facets: {
    appendix: [
      {
        id: FacilityAppendix.APPENDIX_3,
        name: FacilityAppendix.APPENDIX_3,
        ...totals,
        facilities: 1,
      },
    ],
    ownerType: [],
    field: [],
    industry: [],
    ward: [],
    facilityStatus: [],
    type: [],
    officer: [],
  },
};
const row: StoredPenalty = {
  ...fields,
  inspectionId,
  facility: {
    id: 'facility-1',
    name: 'Facility',
    address: 'Street',
    ward: 'Ward',
    pc07RecordCode: null,
    ownerType: null,
    appendices: [FacilityAppendix.APPENDIX_3, FacilityAppendix.APPENDIX_7],
    field: 'Field',
    industry: 'Industry',
    status: FacilityStatus.ACTIVE,
  },
  inspectionType: { id: 'type-1', name: 'Type' },
  violationDescription: '',
  officerId,
  officerName: 'Officer One',
  inspectionReportedOn: range.from,
  penaltyReportedOn: range.to,
  customValues: null,
  lastUpdate: { by: 'Officer One', at: '2026-12-26T03:00:00.000Z' },
};

describe('Penalty HTTP contract', () => {
  let app: INestApplication<import('node:http').Server>;
  let role: Role;
  let isOpen: boolean;
  let today: string;
  let inspection: InspectionEntity;
  const manager = {
    findOne: jest.fn(),
    update: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn(
      (
        _isolation: string,
        run: (transaction: EntityManager) => Promise<void>,
      ) => run(entityManager),
    ),
  };
  const entityManager = manager as unknown as EntityManager;
  const store = new TypeOrmPenaltyStore({
    manager: entityManager,
  } as unknown as DataSource);
  const list = jest.spyOn(store, 'list');
  const summarize = jest.spyOn(store, 'summary');

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PenaltyController],
      providers: [
        JwtGuard,
        RoleGuard,
        {
          provide: PenaltyService,
          useValue: new PenaltyService(store, () =>
            Promise.resolve({ today, isOpen }),
          ),
        },
      ],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: role === Role.ADMIN ? editorId : officerId,
            role,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(app.get(JwtGuard), app.get(RoleGuard));
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    role = Role.INSPECTION_OFFICER;
    isOpen = true;
    today = range.to;
    inspection = Object.assign(new InspectionEntity(), {
      id: inspectionId,
      account: { id: officerId },
      reportedAt: new Date('2026-12-24T17:00:00.000Z'),
      inspectionRescheduleList: [],
      penalty: null,
    });
    manager.findOne.mockImplementation((entity) =>
      Promise.resolve(
        entity === AccountEntity ? inspection.account : inspection,
      ),
    );
    manager.save.mockResolvedValue({ id: 'penalty-1' });
    list.mockResolvedValue({ items: [row], totalItems: 1 });
    summarize.mockResolvedValue(summary);
  });

  afterAll(async () => {
    await app?.close();
  });

  const api = () => request(app.getHttpServer());

  it('allows an officer to add a penalty the day after the report', async () => {
    await api().put(itemPath).send(fields).expect(200);
    expect(manager.save).toHaveBeenCalledWith(PenaltyEntity, {
      ...fields,
      violationDescription: null,
      customValues: null,
      reportedAt: expect.any(Date) as unknown,
      reportedBy: { id: officerId },
      updatedAt: expect.any(Date) as unknown,
      editedBy: { id: officerId },
    });
    expect(manager.update).toHaveBeenCalledWith(
      InspectionEntity,
      inspectionId,
      { penalty: { id: 'penalty-1' } },
    );
  });

  it('rejects a penalty when the window is locked', async () => {
    isOpen = false;
    await api()
      .put(itemPath)
      .send(fields)
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({ error: { subErrorCode: 731 } }),
      );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects edits on a later day for officers and preserves the initial report on admin edits', async () => {
    inspection.penalty = Object.assign(new PenaltyEntity(), {
      id: 'penalty-1',
      reportedAt: new Date('2026-12-24T17:00:00.000Z'),
      reportedBy: { id: officerId },
    });
    await api().put(itemPath).send(fields).expect(400);
    expect(manager.update).not.toHaveBeenCalled();

    role = Role.ADMIN;
    isOpen = false;
    await api().put(itemPath).send(fields).expect(200);
    expect(manager.update).toHaveBeenCalledWith(PenaltyEntity, 'penalty-1', {
      ...fields,
      violationDescription: null,
      customValues: null,
      updatedAt: expect.any(Date) as unknown,
      editedBy: { id: editorId },
    });

    await api().delete(itemPath).expect(200);
    expect(manager.update).toHaveBeenLastCalledWith(
      InspectionEntity,
      inspectionId,
      { penalty: null },
    );
    expect(manager.delete).toHaveBeenCalledWith(PenaltyEntity, 'penalty-1');
  });

  it('rejects an admin penalty before a report', async () => {
    role = Role.ADMIN;
    inspection.reportedAt = null;
    await api()
      .put(itemPath)
      .send(fields)
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({ error: { subErrorCode: 738 } }),
      );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it.each([
    { ...fields, shortcomingCount: 0, violationCount: 0, fineMillions: 0 },
    { ...fields, shortcomingCount: 0 },
    { ...fields, violationCount: 0 },
    { ...fields, fineMillions: 0 },
    { ...fields, violationDescription: null },
    { ...fields, violationDescription: 'a'.repeat(2001) },
    { ...fields, fineMillions: 0.0001 },
    { ...fields, shortcomingCount: '1' },
    {},
  ])('rejects invalid fields %j', async (invalid) => {
    await api()
      .put(itemPath)
      .send(invalid)
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({ error: { subErrorCode: 739 } }),
      );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('trims descriptions and stores blank as null', async () => {
    await api()
      .put(itemPath)
      .send({ ...fields, violationDescription: '  Lỗi  ' })
      .expect(200);
    expect(manager.save).toHaveBeenCalledWith(
      PenaltyEntity,
      expect.objectContaining({ violationDescription: 'Lỗi' }),
    );
    await api()
      .put(itemPath)
      .send({ ...fields, violationDescription: '  ' })
      .expect(200);
    expect(manager.save).toHaveBeenLastCalledWith(
      PenaltyEntity,
      expect.objectContaining({ violationDescription: null }),
    );
  });

  it.each([
    'appendix=bad',
    'ownerType=bad',
    'facilityStatus=bad',
    'ward=A&ward=B',
    `type=${'a'.repeat(101)}`,
  ])('rejects invalid filter %s', async (filter) => {
    await api().get(`${path}?${filter}`).expect(400);
    await api().get(`${path}/summary?${filter}`).query(range).expect(400);
    expect(list).not.toHaveBeenCalled();
    expect(summarize).not.toHaveBeenCalled();
  });

  it.each([Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY, Role.ADMIN])(
    'applies list and summary scope for %s',
    async (userRole) => {
      role = userRole;
      const requested = {
        ...range,
        officerId: 'other-officer',
        officer: 'other-officer',
        appendix: FacilityAppendix.APPENDIX_3,
        ward: 'Phường 1',
        field: 'none',
      };
      const { lastUpdate, ...data } = row;
      const canWrite = role === Role.ADMIN || role === Role.INSPECTION_OFFICER;
      await api()
        .get(path)
        .query({ ...requested, keyword: 'Facility' })
        .expect(200)
        .expect(({ body }) =>
          expect(body).toMatchObject({
            data: {
              items: [
                {
                  ...data,
                  canEdit: canWrite,
                  canDelete: canWrite,
                  ...(role === Role.ADMIN ? { lastUpdate } : {}),
                },
              ],
              page: 1,
              pageSize: 10,
              totalItems: 1,
              totalPages: 1,
            },
          }),
        );
      await api()
        .get(`${path}/summary`)
        .query(requested)
        .expect(200)
        .expect(({ body }: { body: { data: unknown } }) =>
          expect(body.data).toEqual(summary),
        );
      const scoped = {
        ...requested,
        officerId:
          role === Role.INSPECTION_OFFICER ? officerId : requested.officerId,
      };
      expect(list).toHaveBeenCalledWith({
        ...scoped,
        page: 1,
        pageSize: 10,
        keyword: 'Facility',
      });
      expect(summarize).toHaveBeenCalledWith(scoped);
    },
  );
});
