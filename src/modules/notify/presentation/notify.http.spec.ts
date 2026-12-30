import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import { Readable } from 'node:stream';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from '../../../shared/http/filters/exception.filter';
import { JwtGuard } from '../../../shared/http/guards/jwt.guard';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import { DailyWordError } from '../../daily-word/domain/daily-word';
import { DiskReportStorage } from '../../daily-word/infrastructure/disk-report-storage';
import { wordMime } from '../../daily-word/presentation/daily-word.swagger';
import { NotifyRenderer } from '../application/notify-renderer';
import { NotifyRuntime } from '../application/notify-runtime';
import { NotifyService } from '../application/notify-service';
import { createFileToken } from '../domain/file-token';
import { NotifyMeController } from './notify-me.controller';
import { NotifyPublicController } from './notify-public.controller';
import { NotifyController } from './notify.controller';
import { webhookBodyParser } from './webhook-body-parser';

const secret = 'file-test';
const id = '2026-12-29__report.docx';
const settings = { hasToken: false };
const myLinks = { zalo: { linked: false } };
const webhook = jest.fn();
const stream = jest.fn();

describe('notify HTTP', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        NotifyController,
        NotifyMeController,
        NotifyPublicController,
      ],
      providers: [
        {
          provide: NotifyService,
          useValue: {
            settings: () => settings,
            myLinks: () => myLinks,
            sources: () => [],
          },
        },
        { provide: NotifyRuntime, useValue: { webhook } },
        {
          provide: NotifyRenderer,
          useValue: new NotifyRenderer({} as never, null, secret),
        },
        { provide: DiskReportStorage, useValue: { stream } },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              const req = context.switchToHttp().getRequest<{
                headers: { 'test-role'?: Role | 'none' };
                user?: { id: string; role: Role | null };
              }>();
              const role = req.headers['test-role'];
              if (role)
                req.user = {
                  id: 'account',
                  role: role === 'none' ? null : role,
                };
              return true;
            },
          },
        },
        { provide: APP_GUARD, useClass: JwtGuard },
        { provide: APP_GUARD, useClass: RoleGuard },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.use(webhookBodyParser);
    app.useGlobalFilters(
      new ExceptionHandlerFilter(),
      new AppExceptionHandlerFilter(),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    webhook.mockReset();
    stream.mockReset();
  });

  it('guards admin routes and allows me routes for authenticated accounts without a role', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/notify/zalo/settings').expect(401);
    await request(server)
      .get('/api/notify/zalo/settings')
      .set('test-role', Role.LEADER)
      .expect(403);
    await request(server)
      .get('/api/notify/zalo/settings')
      .set('test-role', Role.ADMIN)
      .expect(200)
      .expect(({ body }: { body: { data: unknown } }) =>
        expect(body.data).toEqual(settings),
      );
    await request(server).get('/api/notify/me/links').expect(401);
    await request(server)
      .get('/api/notify/me/links')
      .set('test-role', 'none')
      .expect(200)
      .expect(({ body }: { body: { data: unknown } }) =>
        expect(body.data).toEqual(myLinks),
      );
  });

  it('lists command block sources for admins only', async () => {
    const server = app.getHttpServer();
    const path = '/api/notify/zalo/commands/sources';
    await request(server).get(path).set('test-role', Role.LEADER).expect(403);
    await request(server)
      .get(path)
      .set('test-role', Role.ADMIN)
      .expect(200)
      .expect(({ body }: { body: { data: unknown } }) =>
        expect(body.data).toEqual({ sources: [] }),
      );
  });

  it('acknowledges webhook requests with invalid credentials, malformed JSON, or handler failure', async () => {
    const server = app.getHttpServer();
    const path = '/api/notify/zalo/webhook/secret';
    webhook.mockRejectedValueOnce(new Error('offline'));
    await request(server)
      .post(path)
      .set('Authorization', 'Bearer unused')
      .send({ message: {} })
      .expect(200);
    expect(webhook).toHaveBeenCalledWith('secret', { message: {} });
    await request(server)
      .post(path)
      .type('json')
      .send('{malformed')
      .expect(200);
    expect(webhook).toHaveBeenCalledTimes(1);
  });

  it('streams an authorized report and returns 404 for invalid or missing files', async () => {
    const server = app.getHttpServer();
    const path = '/api/notify/files/';
    const report = 'Word file';
    const token = createFileToken(id, secret, new Date());
    stream.mockResolvedValueOnce({
      file: Readable.from([report]),
      fileName: 'report.docx',
    });
    const response = await request(server)
      .get(path + token)
      .set('Authorization', 'Bearer unused')
      .buffer(true)
      .parse((incoming, done) => {
        const chunks: Buffer[] = [];
        incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
        incoming.on('end', () => done(null, Buffer.concat(chunks)));
        incoming.on('error', done);
      })
      .expect('Content-Type', wordMime)
      .expect('Content-Disposition', 'attachment; filename="report.docx"')
      .expect(200);
    expect(response.body).toEqual(Buffer.from(report));
    expect(stream).toHaveBeenCalledWith(id);
    await request(server)
      .get(path + 'invalid')
      .expect(404);
    stream.mockRejectedValueOnce(
      new DailyWordError('Không tìm thấy tệp.', 'not-found'),
    );
    await request(server)
      .get(path + token)
      .expect(404);
    expect(stream).toHaveBeenCalledTimes(2);
  });
});
