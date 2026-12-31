export const fieldKeys = [
  'thang_kiem_tra',
  'so_co_so',
  'can_bo_lap',
  'nguoi_ky',
  'nam_ky',
  'ke_hoach',
  'so_to_trinh',
  'ngay_to_trinh',
  'phuong',
  'truong_doan',
  'truong_doan_chuc_vu',
  'pho_truong_doan',
  'pho_truong_doan_chuc_vu',
  'thanh_vien',
  'thanh_vien_chuc_vu',
  'pho_truong_phong_nhan',
  'nguoi_soan',
  'so_ban',
  'can_bo_lien_he',
  'sdt_lien_he',
] as const;

export type FieldKey = (typeof fieldKeys)[number];
export type FieldValues = Record<FieldKey, string>;

const transientKeys: readonly FieldKey[] = [
  'thang_kiem_tra',
  'so_co_so',
  'so_ban',
  'can_bo_lap',
  'nam_ky',
  'phuong',
];

export const rememberedKeys = fieldKeys.filter(
  (key) => !transientKeys.includes(key),
);

export const templateKinds = ['thong_bao', 'danh_sach', 'quyet_dinh'] as const;
export type TemplateKind = (typeof templateKinds)[number];

export const bundledFileNames: Record<TemplateKind, string> = {
  thong_bao: 'thong-bao.docx',
  danh_sach: 'danh-sach.docx',
  quyet_dinh: 'quyet-dinh.docx',
};

export const archiveEntryNames: Record<TemplateKind, string> = {
  thong_bao: 'Thong_bao.docx',
  danh_sach: 'Danh_sach.docx',
  quyet_dinh: 'Quyet_dinh.docx',
};

export const maxTemplateSize = 5 * 1024 * 1024;
export const maxValueLength = 500;
export const maxInspections = 2000;
export const maxRows = 2000;

export type FacilityRow = {
  name: string;
  address: string;
  time: string;
  note: string;
};

export type GenerateCommand = {
  officerId?: string;
  inspectionIds: string[];
  values: FieldValues;
  rows: FacilityRow[];
  red: boolean;
};

export type Officer = {
  id: string;
  rank: string | null;
  name: string;
  givenName: string;
  phone: string | null;
};

export function officerNames(
  firstName?: string | null,
  lastName?: string | null,
) {
  const given = (firstName ?? '').split(/\s+/).filter(Boolean);
  const family = (lastName ?? '').split(/\s+/).filter(Boolean);
  return { name: [...family, ...given].join(' '), givenName: given.join(' ') };
}

export type StoredTemplate = {
  file: Buffer;
  fileName: string;
  uploadedAt: Date;
};

export type PreviousTemplate = {
  template: StoredTemplate | null;
};

export type PreviousTemplateInfo = {
  uploadedAt: Date | null;
};

export type TemplateBlock =
  | {
      kind: 'paragraph';
      path: { kind: 'paragraph'; body: number };
      text: string;
      locked: string | null;
    }
  | {
      kind: 'table';
      body: number;
      rows: { row: number; texts: string[]; locked: (string | null)[] }[];
    };

export type TemplateOutline = {
  kind: TemplateKind;
  fileName: string;
  uploadedAt: Date | null;
  isDefault: boolean;
  hasPrevious: boolean;
  previousUploadedAt: Date | null;
  blocks: TemplateBlock[];
};

export type TemplateSummary = {
  kind: TemplateKind;
  fileName: string;
  uploadedAt: Date | null;
  isDefault: boolean;
};

export type InspectionDocsFailure = 'invalid' | 'forbidden';

export class InspectionDocsError extends Error {
  constructor(
    message: string,
    readonly reason: InspectionDocsFailure = 'invalid',
  ) {
    super(message);
  }
}

export function emptyValues(): FieldValues {
  return Object.fromEntries(fieldKeys.map((key) => [key, ''])) as FieldValues;
}

export function rememberedValues(values: FieldValues) {
  return Object.fromEntries(
    rememberedKeys.map((key) => [key, values[key]]),
  ) as Partial<FieldValues>;
}

export function documentValues(values: FieldValues, rows: FacilityRow[]) {
  return {
    ...values,
    so_co_so: values.so_co_so.trim() || String(rows.length),
    so_ban: values.so_ban.trim() || String(rows.length),
    ke_hoach_noi_dung: values.ke_hoach
      .trim()
      .replace(/^căn cứ\s+/i, '')
      .replace(/[;.]\s*$/, ''),
  };
}

export function archiveName(month: string) {
  const suffix = month
    .trim()
    .replace(/[\\/]/g, '-')
    .replace(/[^\p{L}\p{N}._-]+/gu, '_');
  return suffix
    ? `Ho_so_dang_ky_kiem_tra_${suffix}.zip`
    : 'Ho_so_dang_ky_kiem_tra.zip';
}
