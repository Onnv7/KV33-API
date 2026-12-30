import type { Role } from '../../../shared/domain/enums';
import type { PlaceholderSource } from '../../daily-word/domain/daily-word';

export const channelId = 'zalo' as const;
export const modes = ['polling', 'webhook'] as const;
export type ReceiveMode = (typeof modes)[number];
export type Chat = { chatId: string; displayName: string | null };

export const linkReminderKinds = [
  'schedule',
  'pending',
  'daily_stats',
] as const;
export const reminderKinds = [...linkReminderKinds, 'word_report'] as const;
export type ReminderKind = (typeof reminderKinds)[number];
export type Reminder = {
  kind: ReminderKind;
  enabled: boolean;
  time: string;
  daysBefore: number;
};

export const periods = [
  'today',
  'yesterday',
  'this_week',
  'this_month',
] as const;
export type Period = (typeof periods)[number];
export type CommandContent = {
  reply: string;
  blocks: Record<string, PlaceholderSource>;
  period: Period;
  mine: boolean;
};
export type CommandInput = CommandContent & {
  name: string;
  description: string;
  roles: Role[];
  enabled: boolean;
};
export type Command = CommandInput & { id: string; system?: true };

export const tags = {
  ten: 'Tên tài khoản',
  ngay: 'Ngày hiện tại',
  gio: 'Giờ hiện tại',
  lich_hom_nay: 'Lịch kiểm tra hôm nay',
  lich_ngay_hen: 'Lịch kiểm tra ngày được nhắc',
  lich_tuan_nay: 'Lịch kiểm tra tuần này',
  chua_bao_cao: 'Danh sách chưa nhập báo cáo',
  so_chua_bao_cao: 'Số lượt chưa nhập báo cáo',
  thong_ke_ngay: 'Thống kê trong ngày',
  nguoi_chua_nhap: 'Người chưa nhập báo cáo',
  link_bao_cao_word: 'Liên kết báo cáo Word',
};

export type Tag = keyof typeof tags;
export type TagValues = Partial<Record<Tag, string>>;

export const defaultTemplates: Record<ReminderKind, string> = {
  schedule: 'Chào {ten}, lịch kiểm tra ngày được nhắc:\n{lich_ngay_hen}',
  pending:
    'Chào {ten}, còn {so_chua_bao_cao} lượt chưa nhập báo cáo:\n{chua_bao_cao}',
  daily_stats:
    'Thống kê ngày {ngay}:\n{thong_ke_ngay}\n\nNgười chưa nhập báo cáo:\n{nguoi_chua_nhap}',
  word_report: 'Báo cáo Word ngày {ngay}:\n{link_bao_cao_word}',
};

export const systemCommands: Command[] = [
  {
    id: 'lienket',
    name: 'lienket',
    description: 'Liên kết tài khoản (/lienket <mã>)',
    roles: [],
    reply: '',
    enabled: true,
    blocks: {},
    period: 'today',
    mine: false,
    system: true,
  },
  {
    id: 'huylienket',
    name: 'huylienket',
    description: 'Hủy liên kết tài khoản',
    roles: [],
    reply: '',
    enabled: true,
    blocks: {},
    period: 'today',
    mine: false,
    system: true,
  },
  {
    id: 'help',
    name: 'help',
    description: 'Danh sách lệnh',
    roles: [],
    reply: '',
    enabled: true,
    blocks: {},
    period: 'today',
    mine: false,
    system: true,
  },
  {
    id: 'toi',
    name: 'toi',
    description: 'Thông tin tài khoản và báo cáo chưa nhập',
    roles: [],
    reply:
      'Tài khoản: {ten}\nChưa nhập báo cáo ({so_chua_bao_cao}):\n{chua_bao_cao}',
    enabled: true,
    blocks: {},
    period: 'today',
    mine: false,
    system: true,
  },
  {
    id: 'homnay',
    name: 'homnay',
    description: 'Lịch kiểm tra hôm nay',
    roles: [],
    reply: 'Lịch kiểm tra hôm nay ({ngay}):\n{lich_hom_nay}',
    enabled: true,
    blocks: {},
    period: 'today',
    mine: false,
    system: true,
  },
];
export const linkInstruction =
  'Lấy mã trong hồ sơ trên web, sau đó nhắn /lienket <mã> cho bot.';
