import type { ColumnTable, TableColumn } from './table-column';

function builtin(key: string, label: string, locked = false) {
  return { key, label, locked };
}

export const builtinColumns = {
  facility: [
    builtin('name', 'Tên cơ sở', true),
    builtin('facilityRecordStatus', 'Trạng thái hồ sơ'),
    builtin('facilityStatus', 'Trạng thái cơ sở'),
    builtin('facilityCodes', 'Mã PC07 / Mã Trung tâm chỉ huy'),
    builtin('address', 'Địa chỉ'),
    builtin('establishedYear', 'Năm thành lập'),
    builtin('fireSafetyApprovalStatus', 'Tình trạng PCCC'),
    builtin('facilityAppendixList', 'Phân loại cơ sở'),
    builtin('numberOfFloors', 'Số tầng'),
    builtin('totalArea', 'Tổng diện tích'),
    builtin('volume', 'Thể tích'),
    builtin('industry', 'Ngành nghề'),
    builtin('commandCenterStatus', 'Thông tin Trung tâm chỉ huy'),
    builtin('managementOfficer', 'Cán bộ quản lý'),
  ],
  report: [
    builtin('facility', 'Cơ sở', true),
    builtin('officer', 'Cán bộ'),
    builtin('type', 'Loại kiểm tra'),
    builtin('report-dates', 'Ngày đăng ký / báo cáo'),
    builtin('penalty', 'Xử phạt'),
    builtin('postponed', 'Dời lịch'),
    builtin('status', 'Trạng thái cơ sở'),
    builtin('insurance', 'Đã mua bảo hiểm'),
    builtin('agency', 'Cơ quan phối hợp'),
    builtin('guidelines', 'Số hướng dẫn'),
  ],
  penalty: [
    builtin('facility', 'Cơ sở', true),
    builtin('owner', 'Tổ chức/Cá nhân'),
    builtin('appendix', 'Phụ lục'),
    builtin('officer', 'Cán bộ'),
    builtin('date', 'Ngày báo cáo'),
    builtin('shortcomings', 'Tồn tại thiếu sót'),
    builtin('violations', 'Hành vi VPHC'),
    builtin('fine', 'Tiền phạt'),
    builtin('description', 'Mô tả lỗi'),
    builtin('updated', 'Cập nhật cuối'),
  ],
} satisfies Record<ColumnTable, ReturnType<typeof builtin>[]>;

export function defaultColumns(table: ColumnTable): TableColumn[] {
  return builtinColumns[table].map(({ key, label, locked }) => ({
    id: key,
    builtin: true,
    label,
    type: null,
    required: false,
    rules: {},
    options: [],
    hidden: table === 'penalty' && key === 'appendix',
    locked,
  }));
}
