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
  Actor,
  ScheduleScope,
  SettingsStore,
} from '../application/inspection-docs-ports';
import { InspectionDocsService } from '../application/inspection-docs-service';
import {
  maxTemplateSize,
  type FieldValues,
  type StoredTemplate,
  type TemplateKind,
} from '../domain/inspection-docs';
import { JszipRegistrationDocuments } from '../infrastructure/jszip-registration-documents';
import {
  parseXml,
  visibleText,
} from '../../daily-word/infrastructure/word-xml';
import { InspectionDocsController } from './inspection-docs.controller';

type Body = {
  data: unknown;
  error: { errorMessage: string; subErrorCode: number };
};

async function documentText(file: Buffer | undefined) {
  if (!file) return '';
  const xml = await (
    await JSZip.loadAsync(file)
  )
    .file('word/document.xml')
    ?.async('string');
  return visibleText(parseXml(xml ?? ''));
}

const officerId = 'officer-1';
const ownedIds = ['insp-1', 'insp-2'];

describe('inspection docs HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let values: Partial<FieldValues>;
  let stored: Partial<Record<TemplateKind, StoredTemplate>>;
  const scopeCalls: { actor: Actor; ids: string[] }[] = [];

  const settings: SettingsStore = {
    values: () => Promise.resolve(values),
    saveValues: (next) => {
      values = next;
      return Promise.resolve();
    },
    templates: () =>
      Promise.resolve({
        thong_bao: stored.thong_bao ?? null,
        danh_sach: stored.danh_sach ?? null,
        quyet_dinh: stored.quyet_dinh ?? null,
      }),
    template: (kind) => Promise.resolve(stored[kind] ?? null),
    saveTemplate: (kind, template) => {
      if (template) stored[kind] = template;
      else delete stored[kind];
      return Promise.resolve();
    },
  };
  const scope: ScheduleScope = {
    visibleCount: (actor, ids) => {
      scopeCalls.push({ actor, ids });
      const wide = actor.role === Role.ADMIN;
      return Promise.resolve(
        ids.filter((id) => wide || ownedIds.includes(id)).length,
      );
    },
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [InspectionDocsController],
      providers: [
        {
          provide: InspectionDocsService,
          useValue: new InspectionDocsService(
            settings,
            scope,
            new JszipRegistrationDocuments(),
            () => new Date('2026-12-30T03:00:00Z'),
          ),
        },
        {
          provide: APP_GUARD,
          useValue: {
            canActivate(context: ExecutionContext) {
              context.switchToHttp().getRequest<{ user: Actor }>().user = {
                id: officerId,
                role,
              };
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
    role = Role.INSPECTION_OFFICER;
    values = {};
    stored = {};
    scopeCalls.length = 0;
  });

  const generateBody = (inspectionIds: string[]) => ({
    inspectionIds,
    values: {
      thang_kiem_tra: '01/2027',
      so_van_ban: '15',
      nguoi_ky: 'Nguyễn Văn A',
      phuong: 'Tân Định',
      so_co_so: '',
    },
    rows: [
      { name: 'Công ty A & B', address: 'Số 1', time: '05/01/2027', note: '' },
      { name: 'Cửa hàng C', address: 'Số 2', time: '06/01/2027', note: 'x' },
    ],
  });

  it('returns empty defaults the first time', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .expect(200);
    const data = (response.body as Body).data as { values: FieldValues };
    expect(Object.keys(data.values)).toHaveLength(27);
    expect(Object.values(data.values).every((value) => value === '')).toBe(
      true,
    );
  });

  it('generates a zip with three filled documents and remembers values', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send(generateBody(ownedIds))
      .responseType('blob')
      .expect(200);
    expect(response.headers['content-type']).toContain('application/zip');
    expect(response.headers['content-disposition']).toContain(
      'Ho_so_dang_ky_kiem_tra_01-2027.zip',
    );
    const zip = await JSZip.loadAsync(response.body as Buffer);
    const names = Object.keys(zip.files).sort();
    expect(names).toEqual([
      'Danh_sach.docx',
      'Quyet_dinh.docx',
      'Thong_bao.docx',
    ]);
    const list = await documentText(
      await zip.file('Danh_sach.docx')?.async('nodebuffer'),
    );
    expect(list).toContain('Công ty A & B');
    expect(list).toContain('Cửa hàng C');
    expect(list).not.toContain('{{');
    const notice = await documentText(
      await zip.file('Thong_bao.docx')?.async('nodebuffer'),
    );
    expect(notice).toContain('15/TB-PC07-KV33');
    expect(notice).toContain('Tân Định');
    expect(scopeCalls).toEqual([
      { actor: { id: officerId, role }, ids: ownedIds },
    ]);

    const defaults = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .expect(200);
    const remembered = ((defaults.body as Body).data as { values: FieldValues })
      .values;
    expect(remembered.so_van_ban).toBe('15');
    expect(remembered.nguoi_ky).toBe('Nguyễn Văn A');
    expect(remembered.thang_kiem_tra).toBe('');
    expect(remembered.phuong).toBe('');
  });

  it('rejects inspections outside the caller scope', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send(generateBody(['insp-1', 'foreign']))
      .expect(403);
    expect((response.body as Body).error.subErrorCode).toBe(800);
    expect(values).toEqual({});
  });

  it('lets an admin generate for any inspection', async () => {
    role = Role.ADMIN;
    await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send(generateBody(['foreign']))
      .responseType('blob')
      .expect(200);
  });

  it.each([
    [{ ...generateBody(ownedIds), inspectionIds: [] }],
    [{ ...generateBody(ownedIds), values: { unknown_key: 'x' } }],
    [{ ...generateBody(ownedIds), values: { so_ban: 'x'.repeat(501) } }],
    [{ ...generateBody(ownedIds), rows: [{ name: 1 }] }],
  ])('rejects an invalid body', async (body) => {
    const response = await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send(body)
      .expect(400);
    expect((response.body as Body).error.subErrorCode).toBe(800);
  });

  it.each([
    ['get', 'templates'],
    ['put', 'templates/thong_bao'],
    ['post', 'templates/thong_bao/reset'],
    ['get', 'templates/thong_bao/file'],
  ] as const)('limits %s %s to admins', async (method, path) => {
    await request(app.getHttpServer())
      [method]('/api/inspection-docs/' + path)
      .expect(403);
  });

  it('uploads, downloads and resets a template', async () => {
    role = Role.ADMIN;
    const listed = await request(app.getHttpServer())
      .get('/api/inspection-docs/templates')
      .expect(200);
    expect((listed.body as Body).data).toEqual([
      {
        kind: 'thong_bao',
        fileName: 'thong-bao.docx',
        uploadedAt: null,
        isDefault: true,
      },
      {
        kind: 'danh_sach',
        fileName: 'danh-sach.docx',
        uploadedAt: null,
        isDefault: true,
      },
      {
        kind: 'quyet_dinh',
        fileName: 'quyet-dinh.docx',
        uploadedAt: null,
        isDefault: true,
      },
    ]);

    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Mẫu {{so_van_ban}}</w:t></w:r></w:p></w:body></w:document>',
    );
    const custom = await zip.generateAsync({ type: 'nodebuffer' });
    const uploaded = await request(app.getHttpServer())
      .put('/api/inspection-docs/templates/danh_sach')
      .attach('file', custom, 'mau-moi.docx')
      .expect(200);
    expect((uploaded.body as Body).data).toContainEqual({
      kind: 'danh_sach',
      fileName: 'mau-moi.docx',
      uploadedAt: '2026-12-30T03:00:00.000Z',
      isDefault: false,
    });

    const downloaded = await request(app.getHttpServer())
      .get('/api/inspection-docs/templates/danh_sach/file')
      .responseType('blob')
      .expect(200);
    expect(Buffer.compare(downloaded.body as Buffer, custom)).toBe(0);

    await request(app.getHttpServer())
      .post('/api/inspection-docs/templates/danh_sach/reset')
      .expect(200);
    expect(stored.danh_sach).toBeUndefined();
  });

  it.each([
    [Buffer.alloc(maxTemplateSize + 1), 'too-big.docx'],
    [Buffer.from('invalid'), 'bad.docx'],
    [Buffer.from('invalid'), 'bad.pdf'],
  ])('rejects an invalid template upload', async (file, name) => {
    role = Role.ADMIN;
    const response = await request(app.getHttpServer())
      .put('/api/inspection-docs/templates/thong_bao')
      .attach('file', file, name)
      .expect(400);
    expect((response.body as Body).error.subErrorCode).toBe(800);
  });

  it('rejects an unknown template kind', async () => {
    role = Role.ADMIN;
    await request(app.getHttpServer())
      .post('/api/inspection-docs/templates/other/reset')
      .expect(400);
  });
});
