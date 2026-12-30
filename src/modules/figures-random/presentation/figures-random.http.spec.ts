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
import type {
  FiguresStore,
  FiguresTransaction,
} from '../../figures/application/figures-port';
import type { FiguresRandomStore } from '../application/figures-random-port';
import { FiguresRandomService } from '../application/figures-random-service';
import { FiguresRandomController } from './figures-random.controller';
import type {
  FiguresRandomResponse,
  FiguresRandomRunResponse,
} from './figures-random.swagger';

type Body = {
  data: FiguresRandomResponse & FiguresRandomRunResponse;
  error: { subErrorCode: number; subErrorMessage: string };
};

describe('figures random HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  const save = jest.fn(() => Promise.resolve());
  const store: FiguresRandomStore = {
    settings: () => Promise.resolve(null),
    columns: () =>
      Promise.resolve([
        {
          columnId: 'visits',
          label: 'Số lượt',
          group: null,
          type: 'INTEGER',
          ruleMin: 0,
          ruleMax: null,
          enabled: true,
          min: 1,
          max: 3,
        },
      ]),
    officerIds: () => Promise.resolve(['officer']),
    save,
  };
  const figures = {
    change: (
      _day: string,
      operation: (transaction: FiguresTransaction) => Promise<number>,
    ) =>
      operation({
        rows: [],
        save: () => Promise.resolve(),
      } as unknown as FiguresTransaction),
  } as unknown as FiguresStore;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FiguresRandomController],
      providers: [
        {
          provide: FiguresRandomService,
          useValue: new FiguresRandomService(store, figures),
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              context.switchToHttp().getRequest<{ user?: unknown }>().user = {
                id: 'user',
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
    save.mockClear();
  });

  afterAll(async () => app.close());

  const http = () => request(app.getHttpServer());
  const body = {
    columns: [{ columnId: 'visits', enabled: true, min: 1, max: 3 }],
  };

  it.each([Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY])(
    'forbids %s',
    async (other) => {
      role = other;
      await http().get('/figures-random').expect(403);
      await http().put('/figures-random').send(body).expect(403);
      await http().post('/figures-random/run').expect(403);
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('returns the defaults before anything is saved', async () => {
    const response = await http().get('/figures-random').expect(200);
    expect((response.body as Body).data).toEqual({
      columns: [
        expect.objectContaining({
          columnId: 'visits',
          ruleMin: 0,
          enabled: true,
        }),
      ],
    });
  });

  it('saves valid settings with the admin as owner', async () => {
    await http().put('/figures-random').send(body).expect(200);
    expect(save).toHaveBeenCalledWith(body, 'user');
  });

  it('rejects invalid settings with a Vietnamese message', async () => {
    const response = await http()
      .put('/figures-random')
      .send({ ...body, columns: null })
      .expect(400);
    expect((response.body as Body).error).toMatchObject({
      subErrorCode: 757,
      subErrorMessage: 'Dữ liệu cấu hình số ngẫu nhiên không hợp lệ.',
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('runs for today and reports the filled cells', async () => {
    const response = await http().post('/figures-random/run').expect(200);
    expect((response.body as Body).data).toEqual({ filled: 1 });
  });
});
