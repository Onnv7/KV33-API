import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { FiguresReminderService } from '../application/figures-reminder-service';
import { FiguresReminderController } from './figures-reminder.controller';

const body = {
  enabled: true,
  times: ['17:00'],
  skipWeekends: true,
  adminSummary: false,
};
const settings = jest.fn().mockResolvedValue(body);
const save = jest.fn().mockResolvedValue(body);
const runNow = jest
  .fn()
  .mockResolvedValue({ sent: 2, failed: 0, skipped: null });

describe('figures reminder HTTP', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FiguresReminderController],
      providers: [
        {
          provide: FiguresReminderService,
          useValue: { settings, save, runNow },
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              const req = context.switchToHttp().getRequest<{
                headers: { 'test-role'?: Role };
                user?: { id: string; role: Role };
              }>();
              const role = req.headers['test-role'];
              if (role) req.user = { id: 'account', role };
              return true;
            },
          },
        },
        { provide: APP_GUARD, useClass: JwtGuard },
        { provide: APP_GUARD, useClass: RoleGuard },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalFilters(
      new ExceptionHandlerFilter(),
      new AppExceptionHandlerFilter(),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());

  afterAll(async () => app.close());

  const path = '/settings/figures-reminder';
  const http = () => request(app.getHttpServer());

  it.each([Role.INSPECTION_OFFICER, Role.LEADER, Role.DEPUTY, undefined])(
    'denies %s',
    async (role) => {
      const status = role ? 403 : 401;
      const headers: Record<string, string> = role ? { 'test-role': role } : {};
      await http().get(path).set(headers).expect(status);
      await http().put(path).set(headers).send(body).expect(status);
      await http().post(`${path}/run`).set(headers).expect(status);
      expect(save).not.toHaveBeenCalled();
      expect(runNow).not.toHaveBeenCalled();
    },
  );

  it('lets an admin read, save and run', async () => {
    const headers = { 'test-role': Role.ADMIN };
    await http().get(path).set(headers).expect(200);
    await http().put(path).set(headers).send(body).expect(200);
    expect(save).toHaveBeenCalledWith('account', body);
    const response = await http().post(`${path}/run`).set(headers);
    expect(response.body).toMatchObject({ data: { sent: 2 } });
  });

  it('rejects invalid settings', async () => {
    await http()
      .put(path)
      .set({ 'test-role': Role.ADMIN })
      .send({ ...body, times: ['7h'] })
      .expect(400);
    expect(save).not.toHaveBeenCalled();
  });
});
