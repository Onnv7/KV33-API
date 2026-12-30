import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { defaultWindow } from '../../report/domain/report-window';
import type {
  AutomationActions,
  AutomationReport,
  AutomationStore,
} from '../application/automation-port';
import { AutomationService } from '../application/automation-service';
import {
  allWeekdays,
  type AutomationNode,
  type NodeRecord,
} from '../domain/automation';
import { AutomationController } from './automation.controller';

type Body = {
  data: Record<string, unknown>;
  error: { subErrorCode: number; subErrorMessage: string };
};

const openId = '00000000-0000-4000-8000-000000000001';
const lockId = '00000000-0000-4000-8000-000000000002';

function card(
  id: string,
  type: 'report_open' | 'report_lock',
  time: string,
): AutomationNode {
  return {
    id,
    type,
    enabled: true,
    runOnFailure: true,
    timing: { mode: 'fixed', time, weekdays: allWeekdays },
    config: {},
    x: 0,
    y: 0,
  };
}

describe('automation HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let records: NodeRecord[];
  const replaceNodes = jest.fn((nodes: NodeRecord[]) => {
    records = nodes;
    return Promise.resolve();
  });
  const store: AutomationStore = {
    nodes: () => Promise.resolve(records),
    replaceNodes,
    runs: () => Promise.resolve([]),
    latestRuns: () => Promise.resolve([]),
    claim: () => Promise.resolve(true),
    finish: () => Promise.resolve(),
    clearRuns: () => Promise.resolve(),
    expireRunning: () => Promise.resolve(),
  };
  const actions: AutomationActions = {
    run: () => Promise.resolve(),
    linkedAccounts: () =>
      Promise.resolve([
        { accountId: 'account-1', name: 'Nguyễn Văn A', role: Role.LEADER },
      ]),
  };
  const report: AutomationReport = {
    window: () =>
      Promise.resolve({
        isOpen: false,
        manual: false,
        nextChangeAt: null,
        openTime: defaultWindow.openTime,
        lockTime: defaultWindow.lockTime,
      }),
    setTimes: () => Promise.resolve(),
    setNextChange: () => Promise.resolve(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AutomationController],
      providers: [
        {
          provide: AutomationService,
          useValue: new AutomationService(
            store,
            actions,
            report,
            () => new Date('2026-12-30T03:00:00.000Z'),
          ),
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              context.switchToHttp().getRequest<{ user?: unknown }>().user = {
                id: 'admin',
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
    role = Role.ADMIN;
    records = [
      {
        ...card(openId, 'report_open', '05:00'),
        timingChangedAt: new Date(0),
      },
      {
        ...card(lockId, 'report_lock', '18:30'),
        timingChangedAt: new Date(0),
      },
    ];
    replaceNodes.mockClear();
  });

  afterAll(async () => app.close());

  const http = () => request(app.getHttpServer());
  const nodes = [
    card(openId, 'report_open', '05:00'),
    card(lockId, 'report_lock', '18:30'),
  ];

  it.each([Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY])(
    'forbids %s',
    async (other) => {
      role = other;
      await http().get('/automation').expect(403);
      await http().put('/automation').send({ nodes }).expect(403);
      await http().post('/automation/report_open/rerun').expect(403);
      expect(replaceNodes).not.toHaveBeenCalled();
    },
  );

  it('returns the diagram view', async () => {
    const response = await http().get('/automation').expect(200);
    const data = (response.body as Body).data;
    expect(data).toMatchObject({
      today: '2026-12-30',
      runs: [],
      expected: {
        report_open: '2026-12-29T22:00:00.000Z',
        report_lock: '2026-12-30T11:30:00.000Z',
      },
      linkedAccounts: [
        { accountId: 'account-1', name: 'Nguyễn Văn A', role: Role.LEADER },
      ],
    });
    expect(data.nodes).toEqual(nodes);
    expect(data.systemJobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: expect.any(String) as string,
          schedule: expect.any(String) as string,
        }),
      ]),
    );
  });

  it('saves a valid diagram', async () => {
    const changed = [nodes[0], card(lockId, 'report_lock', '19:00')];
    const response = await http()
      .put('/automation')
      .send({ nodes: changed })
      .expect(200);
    expect((response.body as Body).data.nodes).toEqual(changed);
    expect(replaceNodes).toHaveBeenCalledTimes(1);
  });

  it('rejects a diagram without the lock card', async () => {
    const response = await http()
      .put('/automation')
      .send({ nodes: [nodes[0]] })
      .expect(400);
    const { error } = response.body as Body;
    expect(error.subErrorCode).toBe(780);
    expect(error.subErrorMessage).toContain('Khóa báo cáo');
    expect(replaceNodes).not.toHaveBeenCalled();
  });

  it('rejects a rerun of a card that did not fail', async () => {
    const response = await http()
      .post('/automation/report_open/rerun')
      .expect(400);
    expect((response.body as Body).error).toMatchObject({
      subErrorCode: 780,
      subErrorMessage: 'Chỉ chạy lại thẻ lỗi hoặc bị bỏ qua.',
    });
  });
});
