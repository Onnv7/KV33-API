import {
  UnauthorizedException,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { ExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import type { OverviewStore } from '../application/overview-port';
import { OverviewService } from '../application/overview-service';
import type { OverviewView } from '../domain/overview';
import { OverviewController } from './overview.controller';

describe('Overview HTTP contract', () => {
  let app: INestApplication<import('node:http').Server>;
  let role: Role | undefined;
  const store: OverviewStore = {
    openBatch: () => Promise.resolve(null),
    officers: () =>
      Promise.resolve([
        { id: 'one', name: 'One' },
        { id: 'two', name: 'Two' },
      ]),
    managed: () => Promise.resolve([]),
    schedules: () =>
      Promise.resolve(
        ['one', 'two'].map((accountId) => ({
          id: accountId,
          accountId,
          officerName: accountId,
          facilityName: accountId,
          address: null,
          inspectionDay: '2027-01-01',
          reported: false,
          reportedDay: null,
          postponed: false,
        })),
      ),
    reportedDays: () =>
      Promise.resolve(
        ['one', 'two'].map((accountId) => ({
          accountId,
          day: '2027-01-01',
          count: accountId === 'one' ? 1 : 9,
        })),
      ),
    figuresAccounts: () => Promise.resolve([]),
    outreach: () => Promise.resolve([]),
    registeredDays: () => Promise.resolve([]),
    penaltyDays: () => Promise.resolve([]),
    automation: () => Promise.resolve([]),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OverviewController],
      providers: [
        JwtGuard,
        RoleGuard,
        {
          provide: OverviewService,
          useValue: new OverviewService(
            store,
            {
              window: () =>
                Promise.resolve({
                  isOpen: true,
                  manual: true,
                  nextChangeAt: null,
                  openTime: '07:00',
                  lockTime: '18:00',
                }),
            },
            { usage: () => Promise.resolve({ count: 0, bytes: 0 }) },
            () => '2027-01-01',
          ),
        },
      ],
    })
      .overrideProvider(JwtGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          if (!role) throw new UnauthorizedException();
          context.switchToHttp().getRequest<{ user: unknown }>().user = {
            id: 'one',
            role,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalGuards(app.get(JwtGuard), app.get(RoleGuard));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ExceptionHandlerFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /overview as officer returns officer section only', async () => {
    role = Role.INSPECTION_OFFICER;
    await request(app.getHttpServer())
      .get('/api/overview')
      .expect(200)
      .expect(({ body }) => {
        const payload = body as { data: OverviewView };
        expect(body).toMatchObject({
          success: true,
          message: ResponseMessage.GET,
          data: {
            today: '2027-01-01',
            batch: null,
            officer: {
              counts: { managed: 0, dueToday: 1, overdue: 0, upcoming7: 0 },
              schedules: [{ accountId: 'one' }],
            },
          },
        });
        expect(payload.data).not.toHaveProperty('team');
        expect(payload.data).not.toHaveProperty('admin');
        expect(payload.data.officer.trend[29]).toEqual({
          day: '2027-01-01',
          reported: 1,
          penalties: 0,
        });
      });
  });

  it('GET /overview without token is 401', async () => {
    role = undefined;
    await request(app.getHttpServer()).get('/api/overview').expect(401);
  });

  it.each([Role.ADMIN, Role.LEADER, Role.DEPUTY])(
    'GET /overview accepts %s and shapes its sections',
    async (reader) => {
      role = reader;
      await request(app.getHttpServer())
        .get('/api/overview')
        .expect(200)
        .expect(({ body }) => {
          const payload = body as { data: OverviewView };
          expect(payload.data.team.officers).toHaveLength(2);
          expect(payload.data).not.toHaveProperty('officer');
          expect(Object.hasOwn(payload.data, 'admin')).toBe(
            reader === Role.ADMIN,
          );
        });
    },
  );

  it('documents the envelope and optional role sections', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    expect(document.paths['/api/overview'].get.responses['200']).toBeDefined();
    const schema = document.components?.schemas?.OverviewResponse;
    for (const section of ['officer', 'team', 'admin'])
      expect(schema).toHaveProperty(`properties.${section}`);
    expect(schema).toHaveProperty('required', [
      'today',
      'batch',
      'reportWindow',
    ]);
  });
});
