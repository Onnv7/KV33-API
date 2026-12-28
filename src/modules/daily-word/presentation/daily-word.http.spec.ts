import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import JSZip from 'jszip';
import type { Server } from 'node:http';
import request from 'supertest';
import { Role } from '../../../shared/domain/enums';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { RoleGuard } from '../../../shared/http/guards/role.guard';
import { ResponseInterceptor } from '../../../shared/http/interceptors/response.interceptor';
import type {
  DailyWordData,
  ReportStorage,
  StoredTemplate,
  TemplateStore,
} from '../application/daily-word-ports';
import {
  DailyWordService,
  maxTemplateSize,
} from '../application/daily-word-service';
import { JszipWordDocument } from '../infrastructure/jszip-word-document';
import { DailyWordController } from './daily-word.controller';
import { warningsHeader } from './daily-word.swagger';

type Body = { data: unknown; error: { errorMessage: string } };

const id = '2026-12-28__28.12.PCCC.KV33.docx';
const endpoints = [
  ['get', 'template'],
  ['put', 'template'],
  ['post', 'template/file'],
  ['get', 'template/file'],
  ['post', 'template/reset'],
  ['get', 'sources'],
  ['post', 'preview'],
  ['post', 'reports'],
  ['get', 'reports'],
  ['get', 'reports/' + id + '/file'],
  ['delete', 'reports/' + id],
] as const;

describe('daily Word HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let stored: StoredTemplate | null;
  const document = new JszipWordDocument();
  const data: DailyWordData = {
    sources: () => Promise.resolve([]),
    day: () =>
      Promise.resolve({
        sources: [],
        rows: { inspection: [], penalty: [], outreach: [], figures: [] },
      }),
  };
  const templates: TemplateStore = {
    find: () => Promise.resolve(stored),
    seed: (template) => Promise.resolve((stored ??= template)),
    change: (update) =>
      Promise.resolve((stored = { ...stored, ...update(stored) })),
    autoRun: () => Promise.resolve(),
  };
  const reports: ReportStorage = {
    save: () => Promise.reject(new Error('Unexpected report save')),
    list: () => Promise.resolve([]),
    read: () => Promise.reject(new Error('Unexpected report read')),
    remove: () => Promise.reject(new Error('Unexpected report deletion')),
    cleanup: () => Promise.resolve(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [DailyWordController],
      providers: [
        {
          provide: DailyWordService,
          useValue: new DailyWordService(templates, data, document, reports),
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              context
                .switchToHttp()
                .getRequest<{ user: { role: Role } }>().user = { role };
              return true;
            },
          },
        },
        { provide: APP_GUARD, useClass: RoleGuard },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new AppExceptionHandlerFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    role = Role.ADMIN;
    stored = null;
  });

  it.each(endpoints)(
    'protects %s %s with the admin role',
    async (method, path) => {
      role = Role.LEADER;
      await request(app.getHttpServer())
        [method]('/api/daily-word/' + path)
        .expect(403);
      role = null;
      await request(app.getHttpServer())
        [method]('/api/daily-word/' + path)
        .expect(401);
    },
  );

  it('returns the catalog to admins and rejects an invalid setting or date', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/daily-word/sources')
      .expect(200);
    expect((response.body as Body).data).toEqual({ sources: [] });
    await request(app.getHttpServer())
      .put('/api/daily-word/template')
      .send({ autoTime: '29:00' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/daily-word/preview?date=2026-02-30')
      .expect(400);
  });

  it('rejects oversized and invalid uploads', async () => {
    await request(app.getHttpServer())
      .post('/api/daily-word/template/file')
      .attach('file', Buffer.alloc(maxTemplateSize + 1), 'too-big.docx')
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/daily-word/template/file')
      .attach('file', Buffer.from('invalid'), 'bad.docx')
      .expect(400);
  });

  it('reconciles uploaded keys and tables, then restores the bundled template', async () => {
    await request(app.getHttpServer())
      .get('/api/daily-word/template')
      .expect(200);
    stored.autoTime = '06:30';
    stored.config.placeholders.ngay_bao_cao = { kind: 'text', text: 'Giữ lại' };
    const zip = await JSZip.loadAsync(stored.file);
    const part = 'word/document.xml';
    const xml = (await zip.file(part).async('string'))
      .replace(
        '<w:body>',
        '<w:body><w:p><w:r><w:t>{{new_key}}</w:t></w:r></w:p>',
      )
      .replace('[KIEM_TRA_TABLE]', '[BANG:new_table]');
    zip.file(part, xml);
    const uploaded = await request(app.getHttpServer())
      .post('/api/daily-word/template/file')
      .attach(
        'file',
        await zip.generateAsync({ type: 'nodebuffer' }),
        'new-template.docx',
      )
      .expect(200);
    expect((uploaded.body as Body).data).toMatchObject({
      fileName: 'new-template.docx',
      autoTime: '06:30',
      tables: ['new_table'],
      config: {
        placeholders: {
          ngay_bao_cao: { kind: 'text', text: 'Giữ lại' },
          new_key: { kind: 'text', text: '' },
        },
        tables: {
          new_table: {
            source: 'inspection',
            filters: [],
            sortBy: [],
            cells: [],
            whenEmpty: 'keep',
          },
        },
      },
    });
    expect(stored.config.tables.kiem_tra).toBeUndefined();
    const reset = await request(app.getHttpServer())
      .post('/api/daily-word/template/reset')
      .expect(200);
    expect((reset.body as Body).data).toMatchObject({
      fileName: 'default-template.docx',
      autoTime: '06:30',
      tables: ['kiem_tra'],
      config: {
        placeholders: { ngay_bao_cao: { kind: 'date', format: 'report' } },
      },
    });
    expect(stored.config.placeholders.new_key).toBeUndefined();
  });

  it('returns a filled attachment and warning header and reports invalid labels', async () => {
    await request(app.getHttpServer())
      .get('/api/daily-word/template')
      .expect(200);
    stored.config = { placeholders: {}, tables: {} };
    const preview = await request(app.getHttpServer())
      .post('/api/daily-word/preview?date=2026-12-28')
      .expect('Content-Type', /wordprocessingml/)
      .expect('Content-Disposition', /28\.12\.PCCC\.KV33\.docx/)
      .expect(200);
    expect(decodeURIComponent(preview.get(warningsHeader))).toContain(
      'ngay_bao_cao',
    );

    stored.config.tables.kiem_tra = {
      source: 'inspection',
      filters: [],
      sortBy: [],
      whenEmpty: 'remove',
      cells: [{ kind: 'template', text: '{Nhãn sai}' }],
    };
    const result = await request(app.getHttpServer())
      .post('/api/daily-word/reports?date=2026-12-28')
      .expect(400);
    expect((result.body as Body).error.errorMessage).toContain(
      '“kiem_tra” có nhãn cột không xác định: “Nhãn sai”',
    );
  });
});
