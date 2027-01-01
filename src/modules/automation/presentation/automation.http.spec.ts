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
  type AutomationChain,
  type AutomationNode,
  type InfoCardPlacement,
  type NodeRecord,
  type NodeType,
} from '../domain/automation';
import { AutomationController } from './automation.controller';

type Body = {
  data: Record<string, unknown>;
  error: { subErrorCode: number; subErrorMessage: string };
};

const id = (index: number) => `00000000-0000-4000-8000-00000000000${index}`;
const openId = id(1);
const lockId = id(2);
const chainId = id(9);

function card(
  cardId: string,
  type: NodeType,
  time: string,
  extra: Partial<AutomationNode> = {},
): AutomationNode {
  return {
    id: cardId,
    type,
    chainId: null,
    enabled: true,
    runOnFailure: true,
    timing: { mode: 'fixed', time, weekdays: allWeekdays },
    config: {},
    x: 0,
    y: 0,
    ...extra,
  };
}

const chain: AutomationChain = {
  id: chainId,
  name: 'Chuỗi 17:00',
  x: 40,
  y: 60,
  width: 320,
  height: 160,
  collapsed: false,
};

describe('automation HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let records: NodeRecord[];
  let chains: AutomationChain[];
  let placements: InfoCardPlacement[];
  const saveGraph = jest.fn(
    (
      nextChains: AutomationChain[],
      nodes: NodeRecord[],
      _actorId: string,
      infoCards?: InfoCardPlacement[],
    ) => {
      chains = nextChains;
      records = nodes;
      placements = infoCards ?? placements;
      return Promise.resolve();
    },
  );
  const store: AutomationStore = {
    chains: () => Promise.resolve(chains),
    nodes: () => Promise.resolve(records),
    infoCards: () => Promise.resolve(placements),
    saveGraph,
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
    reminders: () =>
      Promise.resolve([
        {
          kind: 'pending',
          label: 'Nhắc chưa nhập báo cáo',
          enabledCount: 2,
          times: ['16:00', '17:00'],
          lastSentOn: '2026-12-29',
        },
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

  const nodes = [
    card(openId, 'report_open', '05:00'),
    card(lockId, 'report_lock', '18:30'),
    card(id(3), 'figures_random', '07:00', { enabled: false }),
    card(id(4), 'daily_word', '07:00', { enabled: false }),
    card(id(5), 'zalo_word_link', '07:00', { enabled: false }),
  ];

  beforeEach(() => {
    role = Role.ADMIN;
    chains = [];
    placements = [];
    records = nodes.map((node) => ({ ...node, timingChangedAt: new Date(0) }));
    saveGraph.mockClear();
  });

  afterAll(async () => app.close());

  const http = () => request(app.getHttpServer());

  it.each([Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY])(
    'forbids %s',
    async (other) => {
      role = other;
      await http().get('/automation').expect(403);
      await http().put('/automation').send({ chains, nodes }).expect(403);
      await http().post('/automation/report_open/rerun').expect(403);
      expect(saveGraph).not.toHaveBeenCalled();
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
    expect(data.chains).toEqual([]);
    expect(data.nodes).toEqual(nodes);
    expect(data.reminders).toEqual([
      {
        kind: 'pending',
        label: 'Nhắc chưa nhập báo cáo',
        enabledCount: 2,
        times: ['16:00', '17:00'],
        lastSentOn: '2026-12-29',
      },
    ]);
    expect(data.systemJobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: expect.any(String) as string,
          schedule: expect.any(String) as string,
        }),
      ]),
    );
  });

  const chained = [
    nodes[0],
    card(lockId, 'report_lock', '19:00'),
    card(id(3), 'figures_random', '17:00', { chainId }),
    card(id(4), 'daily_word', '07:00', {
      chainId,
      timing: {
        mode: 'after',
        parentId: id(3),
        delayMinutes: 0,
        weekdays: allWeekdays,
        notBefore: null,
      },
    }),
    card(id(5), 'zalo_word_link', '07:00', {
      chainId,
      timing: {
        mode: 'after',
        parentId: id(4),
        delayMinutes: 5,
        weekdays: allWeekdays,
        notBefore: null,
      },
      config: { roles: [Role.LEADER], accountIds: ['account-1'] },
    }),
  ];

  it('saves a valid diagram with a chain', async () => {
    const response = await http()
      .put('/automation')
      .send({ chains: [chain], nodes: chained })
      .expect(200);
    const { data } = response.body as Body;
    expect(data.chains).toEqual([chain]);
    expect(data.nodes).toEqual(chained);
    expect(saveGraph).toHaveBeenCalledTimes(1);
  });

  it('returns info cards and saves their placement', async () => {
    const initial = await http().get('/automation').expect(200);
    expect((initial.body as Body).data.infoCards).toEqual(
      expect.arrayContaining([
        {
          key: 'zalo_pending',
          chainId: null,
          x: 0,
          y: 0,
          label: 'Nhắc chưa nhập báo cáo',
          kind: 'reminder',
          summary: '2 người · 16:00, 17:00',
        },
        expect.objectContaining({
          key: 'zalo_schedule',
          summary: 'Chưa ai bật',
        }),
        expect.objectContaining({
          key: 'system_zalo_poll',
          kind: 'system',
          summary: 'Mỗi 2 giây',
        }),
      ]),
    );
    const placed = { key: 'zalo_pending', chainId, x: 40, y: 80 };
    const response = await http()
      .put('/automation')
      .send({ chains: [chain], nodes: chained, infoCards: [placed] })
      .expect(200);
    expect((response.body as Body).data.infoCards).toEqual(
      expect.arrayContaining([expect.objectContaining(placed)]),
    );
  });

  it.each([
    [
      { key: 'unknown', chainId: null, x: 0, y: 0 },
      'Thẻ thông tin không tồn tại.',
    ],
    [
      { key: 'zalo_pending', chainId: id(8), x: 0, y: 0 },
      'Thẻ thông tin thuộc nhóm không tồn tại.',
    ],
  ])('rejects an invalid info card %j', async (infoCard, message) => {
    const response = await http()
      .put('/automation')
      .send({ chains: [chain], nodes: chained, infoCards: [infoCard] })
      .expect(400);
    expect((response.body as Body).error).toMatchObject({
      subErrorCode: 780,
      subErrorMessage: message,
    });
    expect(saveGraph).not.toHaveBeenCalled();
  });

  it('rejects a group whose parent card was moved out', async () => {
    const moved = chained.map((node) =>
      node.type === 'figures_random' ? { ...node, chainId: null } : node,
    );
    const response = await http()
      .put('/automation')
      .send({ chains: [chain], nodes: moved })
      .expect(400);
    const { error } = response.body as Body;
    expect(error).toMatchObject({
      subErrorCode: 780,
      subErrorMessage: 'Thẻ "Tạo báo cáo Word" chỉ nối được với thẻ cùng nhóm.',
    });
    expect(saveGraph).not.toHaveBeenCalled();
  });

  it('rejects a diagram without the lock card', async () => {
    const response = await http()
      .put('/automation')
      .send({ chains: [], nodes: nodes.filter((node) => node.id !== lockId) })
      .expect(400);
    const { error } = response.body as Body;
    expect(error.subErrorCode).toBe(780);
    expect(error.subErrorMessage).toBe('Thiếu thẻ "Khóa báo cáo".');
    expect(saveGraph).not.toHaveBeenCalled();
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
