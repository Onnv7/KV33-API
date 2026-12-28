import {
  normalizeLabel,
  type DailyWordConfig,
  type Filter,
  type PlaceholderSource,
  type Source,
  type SourceId,
  type TableCell,
} from './daily-word';

export const emptyTable = () => ({
  source: 'inspection' as const,
  filters: [],
  sortBy: [],
  cells: [],
  whenEmpty: 'keep' as const,
});

const text = (value: string): PlaceholderSource => ({
  kind: 'text',
  text: value,
});

export function buildDefaultConfig(sources: Source[]): DailyWordConfig {
  const field = (source: SourceId, label: string) =>
    sources
      .find(({ id }) => id === source)
      ?.fields.find(
        (entry) => normalizeLabel(entry.label) === normalizeLabel(label),
      );
  function membership(label: string, option: string): Filter {
    const entry = field('inspection', label);
    const id = entry?.options?.find(
      (candidate) => normalizeLabel(candidate.label) === normalizeLabel(option),
    )?.id;
    return {
      fieldId: entry?.id ?? '',
      op: 'includes',
      optionIds: id ? [id] : [],
    };
  }
  function sum(
    source: SourceId,
    label: string,
    filters: Filter[] = [],
  ): PlaceholderSource {
    return {
      kind: 'sum',
      source,
      fieldId: field(source, label)?.id ?? '',
      filters,
      format: 'pad2',
    };
  }
  const count = (filter: Filter): PlaceholderSource => ({
    kind: 'count',
    source: 'inspection',
    filters: [filter],
    format: 'pad2',
  });
  const cell = (label: string): TableCell => ({
    kind: 'template',
    text: '{' + label + '}',
  });
  const mark = (filter: Filter): TableCell => ({
    kind: 'mark',
    filters: [filter],
    mark: 'X',
  });

  const groupOne = membership('Nhóm phụ lục', 'Nhóm I');
  const groupTwo = membership('Nhóm phụ lục', 'Nhóm II');
  const insurance: Filter = {
    fieldId: field('inspection', 'Đã mua bảo hiểm')?.id ?? '',
    op: 'isTrue',
  };
  const form = field('outreach', 'Hình thức');
  const help = form?.options?.find(({ label }) => /help\s*114/i.test(label));
  const placeholders: DailyWordConfig['placeholders'] = {
    ngay_thang_nam: { kind: 'date', format: 'long' },
    ngay_bao_cao: { kind: 'date', format: 'report' },
    ngay_truoc_bao_cao: { kind: 'date', format: 'previous' },
    lap_dat_bao_chay: sum(
      'figures',
      'Tuyên truyền, cam kết lắp đặt truyền tin báo cháy',
    ),
    tuyen_truyen_gmail: sum('figures', 'Số cơ sở tuyên truyền qua Gmail'),
    goi_dien_nhac_nho: sum('figures', 'Gọi điện thoại nhắc nhở cơ sở'),
    khai_bao_CSDL: sum('figures', 'Số lượt khai báo cơ sở dữ liệu'),
    cai_app_help_114: help
      ? sum('outreach', 'Số người tham dự', [
          { fieldId: form.id, op: 'includes', optionIds: [help.id] },
        ])
      : text('0'),
    tu_TTPA: text('0'),
    ktr_dinh_ky_co_so: count(membership('Loại kiểm tra', 'Định kỳ')),
    ktr_dot_xuat_co_so: count(membership('Loại kiểm tra', 'Đột xuất')),
    nhom_1: count(groupOne),
    nhom_2: count(groupTwo),
    SXD: count(membership('Cơ quan phối hợp', 'Sở Xây dựng')),
    SCT: count(membership('Cơ quan phối hợp', 'Sở Công thương')),
    STN: count(membership('Cơ quan phối hợp', 'Sở Tài nguyên và Môi trường')),
    SNN: count(membership('Cơ quan phối hợp', 'Sở Nông nghiệp và Môi trường')),
    BQL: count(membership('Cơ quan phối hợp', 'BQL KCN, KCX')),
    PKT: count(membership('Cơ quan phối hợp', 'Phòng Kinh tế hạ tầng đô thị')),
    so_hd: sum('inspection', 'Số hướng dẫn'),
    so_cs_mua_BH: count(insurance),
    xu_phat_VPHC: {
      kind: 'list',
      source: 'penalty',
      filters: [],
      item: '- Xử phạt {Tên cơ sở}[ tại phường {Phường}]: {Tiền phạt} VNĐ[, với {Tồn tại thiếu sót} tồn tại, thiếu sót được kiến nghị khắc phục][, {Hành vi VPHC} hành vi VPHC về PCCC được phát hiện].',
      fallbackItem: {
        whenZero: 'Tiền phạt',
        item: '- Lập biên bản kiến nghị {Tên cơ sở}[ tại phường {Phường}][: {Tồn tại thiếu sót} tồn tại, thiếu sót được kiến nghị khắc phục].',
      },
      separator: '\n',
      lastSeparator: '\n',
      empty: 'Không.',
    },
    TDNT: text('Không.'),
    nghiep_vu_co_ban: text('Không.'),
  };
  return {
    placeholders,
    tables: {
      kiem_tra: {
        source: 'inspection',
        filters: [],
        sortBy: ['ward', 'officer'],
        cells: [
          cell('STT'),
          cell('Tên cơ sở'),
          cell('Phường'),
          mark(groupOne),
          mark(groupTwo),
          mark(insurance),
          cell('Số hướng dẫn'),
          cell('Ghi chú'),
        ],
        whenEmpty: 'remove',
      },
    },
  };
}
