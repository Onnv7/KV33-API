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
  OfficerDirectory,
  ScheduleScope,
  SettingsStore,
} from '../application/inspection-docs-ports';
import { InspectionDocsService } from '../application/inspection-docs-service';
import {
  maxTemplateSize,
  type FieldValues,
  type Officer,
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
const otherOfficerId = 'officer-2';
const ownedIds = ['insp-1', 'insp-2'];
const schedules: Record<string, string> = {
  'insp-1': officerId,
  'insp-2': officerId,
  'insp-3': otherOfficerId,
};
const officers: Record<string, Officer> = {
  [officerId]: {
    id: officerId,
    rank: 'Đại úy',
    name: 'Nguyễn Văn B',
    givenName: 'B',
    phone: '0909000111',
  },
  [otherOfficerId]: {
    id: otherOfficerId,
    rank: null,
    name: 'Trần Thị C',
    givenName: 'C',
    phone: null,
  },
};

describe('inspection docs HTTP', () => {
  let app: INestApplication<Server>;
  let role: Role | null;
  let values: Record<string, Partial<FieldValues>>;
  let stored: Partial<Record<TemplateKind, StoredTemplate>>;
  const scopeCalls: { actor: Actor; officerId: string; ids: string[] }[] = [];

  const settings: SettingsStore = {
    values: (officer) => Promise.resolve(values[officer] ?? {}),
    saveValues: (officer, next) => {
      values[officer] = next;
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
    ownedCount: (actor, officer, ids) => {
      scopeCalls.push({ actor, officerId: officer, ids });
      return Promise.resolve(
        ids.filter((id) => schedules[id] === officer).length,
      );
    },
  };
  const directory: OfficerDirectory = {
    officer: (id) => Promise.resolve(officers[id] ?? null),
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
            directory,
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

  it('returns empty defaults and the caller as officer the first time', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .query({ officerId: otherOfficerId })
      .expect(200);
    const data = (response.body as Body).data as {
      values: FieldValues;
      officer: Officer;
    };
    expect(Object.keys(data.values)).toHaveLength(27);
    expect(Object.values(data.values).every((value) => value === '')).toBe(
      true,
    );
    expect(data.officer).toEqual(officers[officerId]);
  });

  it('requires an admin to choose an officer', async () => {
    role = Role.ADMIN;
    const defaults = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .expect(400);
    expect((defaults.body as Body).error).toEqual(
      expect.objectContaining({
        subErrorCode: 800,
        errorMessage: 'Hãy chọn cán bộ để tạo hồ sơ.',
      }),
    );
    const generate = await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send(generateBody(ownedIds))
      .expect(400);
    expect((generate.body as Body).error.errorMessage).toBe(
      'Hãy chọn cán bộ để tạo hồ sơ.',
    );
  });

  it('returns the chosen officer for an admin', async () => {
    role = Role.ADMIN;
    values[otherOfficerId] = { nguoi_ky: 'Lê Văn D' };
    const response = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .query({ officerId: otherOfficerId })
      .expect(200);
    const data = (response.body as Body).data as {
      values: FieldValues;
      officer: Officer;
    };
    expect(data.officer).toEqual(officers[otherOfficerId]);
    expect(data.values.nguoi_ky).toBe('Lê Văn D');
  });

  it('rejects an unknown officer', async () => {
    role = Role.ADMIN;
    const response = await request(app.getHttpServer())
      .get('/api/inspection-docs/defaults')
      .query({ officerId: 'missing' })
      .expect(400);
    expect((response.body as Body).error.subErrorCode).toBe(800);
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
    expect(notice).toContain('ngày        tháng        năm');
    expect(scopeCalls).toEqual([
      { actor: { id: officerId, role }, officerId, ids: ownedIds },
    ]);
    expect(values[otherOfficerId]).toBeUndefined();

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

  it.each([[['insp-1', 'insp-3']], [['insp-1', 'foreign']]])(
    'rejects inspections of another officer %j',
    async (ids) => {
      const response = await request(app.getHttpServer())
        .post('/api/inspection-docs/generate')
        .send({ ...generateBody(ids), officerId: otherOfficerId })
        .expect(400);
      expect((response.body as Body).error).toEqual(
        expect.objectContaining({
          subErrorCode: 800,
          errorMessage: 'Chỉ tạo hồ sơ cho lịch của một cán bộ.',
        }),
      );
      expect(scopeCalls[0].officerId).toBe(officerId);
      expect(values).toEqual({});
    },
  );

  it('lets an admin generate for the chosen officer only', async () => {
    role = Role.ADMIN;
    await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send({ ...generateBody(['insp-3']), officerId: otherOfficerId })
      .responseType('blob')
      .expect(200);
    expect(values[otherOfficerId]?.nguoi_ky).toBe('Nguyễn Văn A');
    expect(values[officerId]).toBeUndefined();
    await request(app.getHttpServer())
      .post('/api/inspection-docs/generate')
      .send({ ...generateBody(ownedIds), officerId: otherOfficerId })
      .expect(400);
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
