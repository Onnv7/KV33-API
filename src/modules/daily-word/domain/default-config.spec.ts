import { buildDefaultConfig } from './default-config';
import type { Source } from './daily-word';

const sources: Source[] = [
  {
    id: 'inspection',
    label: 'Kiểm tra',
    fields: [
      {
        id: 'real-type',
        type: 'select',
        label: ' LOẠI kiểm tra ',
        options: [{ id: 'periodic-id', label: 'đỊNH KỲ' }],
      },
      {
        id: 'appendix',
        type: 'multi',
        label: 'Nhóm phụ lục',
        options: [{ id: 'APPENDIX_2_GROUP_1', label: 'Nhóm I' }],
      },
      {
        id: 'agency-id',
        type: 'multi',
        label: 'Cơ quan phối hợp',
        options: [{ id: 'construction-id', label: 'Sở Xây dựng' }],
      },
      { id: 'insurance-id', type: 'boolean', label: 'Đã mua bảo hiểm' },
      { id: 'guidance-id', type: 'number', label: 'Số hướng dẫn' },
    ],
  },
  {
    id: 'outreach',
    label: 'Tuyên truyền',
    fields: [
      {
        id: 'form-id',
        type: 'multi',
        label: 'Hình thức',
        options: [{ id: 'app-id', label: 'Cài Help114' }],
      },
      { id: 'attendance-id', type: 'number', label: 'Số người tham dự' },
    ],
  },
  {
    id: 'figures',
    label: 'Số liệu ngày',
    fields: [
      { id: 'daily-id', type: 'number', label: 'TIẾP NHẬN' },
      {
        id: 'gmail-id',
        type: 'number',
        label: 'Số cơ sở tuyên truyền qua Gmail',
      },
      {
        id: 'alarm-id',
        type: 'number',
        label: 'Tuyên truyền, cam kết lắp đặt truyền tin báo cháy',
      },
      {
        id: 'calls-id',
        type: 'number',
        label: 'Gọi điện thoại nhắc nhở cơ sở',
      },
      {
        id: 'database-id',
        type: 'number',
        label: 'Số lượt khai báo cơ sở dữ liệu',
      },
    ],
  },
];

it('uses catalog IDs for all four figures, agency, type, Help 114, and table marks', () => {
  const { placeholders, tables } = buildDefaultConfig(sources);
  expect(placeholders.lap_dat_bao_chay).toMatchObject({
    fieldId: 'alarm-id',
    kind: 'sum',
    format: 'pad2',
  });
  expect(placeholders.tuyen_truyen_gmail).toMatchObject({
    fieldId: 'gmail-id',
  });
  expect(placeholders.goi_dien_nhac_nho).toMatchObject({ fieldId: 'calls-id' });
  expect(placeholders.khai_bao_CSDL).toMatchObject({ fieldId: 'database-id' });
  expect(placeholders.ktr_dinh_ky_co_so).toMatchObject({
    filters: [{ fieldId: 'real-type', optionIds: ['periodic-id'] }],
  });
  expect(placeholders.SXD).toMatchObject({
    filters: [{ fieldId: 'agency-id', optionIds: ['construction-id'] }],
  });
  expect(placeholders.cai_app_help_114).toMatchObject({
    fieldId: 'attendance-id',
    filters: [{ fieldId: 'form-id', optionIds: ['app-id'] }],
  });
  expect(tables.kiem_tra).toMatchObject({
    sortBy: ['ward', 'officer'],
    whenEmpty: 'remove',
  });
  expect(tables.kiem_tra.cells[3]).toEqual({
    kind: 'mark',
    mark: 'X',
    filters: [
      {
        fieldId: 'appendix',
        op: 'includes',
        optionIds: ['APPENDIX_2_GROUP_1'],
      },
    ],
  });
  expect(tables.kiem_tra.cells[5]).toEqual({
    kind: 'mark',
    mark: 'X',
    filters: [{ fieldId: 'insurance-id', op: 'isTrue' }],
  });
});

it('uses text zero when there is no matching outreach option', () => {
  const config = buildDefaultConfig(
    sources.filter(({ id }) => id !== 'outreach'),
  );
  expect(config.placeholders.cai_app_help_114).toEqual({
    kind: 'text',
    text: '0',
  });
});
