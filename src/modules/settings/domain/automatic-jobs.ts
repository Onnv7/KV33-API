export const reminderJobKinds = [
  'schedule',
  'pending',
  'daily_stats',
  'word_report',
] as const;
export type ReminderJobKind = (typeof reminderJobKinds)[number];

export type ReminderSetting = {
  kind: string;
  enabled: boolean;
  time: string;
  daysBefore: number;
};

export type LastSend = { at: Date; ok: boolean; error: string | null };

export type JobSnapshot = {
  dailyWord: { autoTime: string | null; lastAutoRun: string | null };
  reportWindow: { openTime: string; lockTime: string };
  figuresRandom: {
    autoTime: string | null;
    weekdays: number[];
    lastRun: string | null;
  };
  notify: {
    enabled: boolean;
    mode: 'polling' | 'webhook';
    lastPollAt: Date | null;
    lastError: string | null;
    linkedAccounts: number;
    reminders: ReminderSetting[];
    lastSends: Partial<Record<string, LastSend>>;
  };
};

export type AutomaticJob = {
  key: string;
  name: string;
  description: string;
  schedule: string;
  enabled: boolean;
  configurable: boolean;
  lastRunAt: string | null;
  lastResult: string | null;
  editPath: string | null;
};

export const jobPaths = {
  dailyWord: '/dashboard/settings/daily-word',
  figuresRandom: '/dashboard/settings/figures-random',
  reportWindow: '/dashboard/settings/daily-report',
  zalo: '/dashboard/notify/zalo',
  zaloConfiguration: '/dashboard/notify/zalo/configuration',
};

const success = 'Thành công';

const reminderTexts: Record<
  Exclude<ReminderJobKind, 'word_report'>,
  { name: string; description: string }
> = {
  schedule: {
    name: 'Nhắc lịch kiểm tra qua Zalo',
    description:
      'Gửi lịch kiểm tra của ngày được nhắc cho từng tài khoản đã liên kết Zalo.',
  },
  pending: {
    name: 'Nhắc nhập báo cáo qua Zalo',
    description:
      'Gửi danh sách lượt kiểm tra chưa nhập báo cáo cho cán bộ còn thiếu báo cáo.',
  },
  daily_stats: {
    name: 'Thống kê ngày qua Zalo',
    description:
      'Gửi thống kê trong ngày và danh sách người chưa nhập báo cáo.',
  },
};

function sendResult(send: LastSend | undefined) {
  if (!send) return null;
  return send.ok ? success : `Thất bại: ${send.error ?? 'không rõ lỗi'}`;
}

function reminderTime({ kind, time, daysBefore }: ReminderSetting) {
  if (kind !== 'schedule') return time;
  return daysBefore === 0
    ? `${time} (lịch trong ngày)`
    : `${time} (trước ${daysBefore} ngày)`;
}

function reminderUsage(
  enabledCount: number,
  { enabled, linkedAccounts }: JobSnapshot['notify'],
) {
  const usage = ` Đang bật cho ${enabledCount}/${linkedAccounts} tài khoản liên kết.`;
  return enabled ? usage : `${usage} Bot Zalo đang tắt.`;
}

function reminderJob(
  kind: ReminderJobKind,
  snapshot: JobSnapshot,
): AutomaticJob {
  const { notify, dailyWord } = snapshot;
  const active = notify.reminders.filter(
    (reminder) => reminder.kind === kind && reminder.enabled,
  );
  const send = notify.lastSends[kind];
  const common = {
    key: `zalo-${kind.replace('_', '-')}`,
    configurable: true,
    lastRunAt: send?.at.toISOString() ?? null,
    lastResult: sendResult(send),
    editPath: jobPaths.zalo,
  };
  if (kind === 'word_report')
    return {
      ...common,
      name: 'Gửi báo cáo Word qua Zalo',
      description:
        'Gửi liên kết báo cáo Word vừa được tạo tự động.' +
        reminderUsage(active.length, notify),
      schedule: 'Ngay sau khi tạo báo cáo Word tự động',
      enabled:
        notify.enabled && active.length > 0 && dailyWord.autoTime !== null,
    };
  const times = [...new Set(active.map(reminderTime))].sort();
  return {
    ...common,
    ...reminderTexts[kind],
    description:
      reminderTexts[kind].description + reminderUsage(active.length, notify),
    schedule: times.length
      ? `Hằng ngày lúc ${times.join(', ')}`
      : 'Chưa có tài khoản bật',
    enabled: notify.enabled && active.length > 0,
  };
}

const weekdayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function figuresRandomJob({
  autoTime,
  weekdays,
  lastRun,
}: JobSnapshot['figuresRandom']): AutomaticJob {
  const days =
    weekdays.length === weekdayNames.length
      ? 'Hằng ngày'
      : [1, 2, 3, 4, 5, 6, 0]
          .filter((day) => weekdays.includes(day))
          .map((day) => weekdayNames[day])
          .join(', ');
  const enabled = autoTime !== null && weekdays.length > 0;
  return {
    key: 'figures-random',
    name: 'Tạo số liệu ngẫu nhiên',
    description:
      'Điền số ngẫu nhiên vào các ô còn trống của bảng Số liệu ngày hôm nay.',
    schedule: enabled
      ? `${days} lúc ${autoTime}`
      : autoTime === null
        ? 'Chưa đặt giờ'
        : 'Chưa chọn thứ chạy',
    enabled,
    configurable: true,
    lastRunAt: lastRun,
    lastResult: lastRun ? success : null,
    editPath: jobPaths.figuresRandom,
  };
}

export function assembleJobs(snapshot: JobSnapshot): AutomaticJob[] {
  const { dailyWord, reportWindow, figuresRandom, notify } = snapshot;
  return [
    {
      key: 'daily-word-report',
      name: 'Tạo báo cáo Word tự động',
      description: 'Tạo báo cáo Word của ngày hiện tại theo mẫu đã cấu hình.',
      schedule: dailyWord.autoTime
        ? `Hằng ngày lúc ${dailyWord.autoTime}`
        : 'Chưa đặt giờ',
      enabled: dailyWord.autoTime !== null,
      configurable: true,
      lastRunAt: dailyWord.lastAutoRun,
      lastResult: dailyWord.lastAutoRun ? success : null,
      editPath: jobPaths.dailyWord,
    },
    figuresRandomJob(figuresRandom),
    ...reminderJobKinds.map((kind) => reminderJob(kind, snapshot)),
    {
      key: 'report-window',
      name: 'Mở và khóa nhập báo cáo ngày',
      description: 'Tự động mở nhập báo cáo ngày ở giờ mở và khóa ở giờ khóa.',
      schedule: `Hằng ngày: mở ${reportWindow.openTime}, khóa ${reportWindow.lockTime}`,
      enabled: true,
      configurable: true,
      lastRunAt: null,
      lastResult: null,
      editPath: jobPaths.reportWindow,
    },
    {
      key: 'zalo-polling',
      name: 'Nhận tin nhắn Zalo',
      description:
        'Hỏi Zalo để nhận tin nhắn và lệnh gửi tới bot khi dùng chế độ nhận tin định kỳ.',
      schedule: 'Mỗi 2 giây',
      enabled: notify.enabled && notify.mode === 'polling',
      configurable: false,
      lastRunAt: notify.lastPollAt?.toISOString() ?? null,
      lastResult: notify.lastPollAt
        ? notify.lastError
          ? `Thất bại: ${notify.lastError}`
          : success
        : null,
      editPath: jobPaths.zaloConfiguration,
    },
    {
      key: 'zalo-cleanup',
      name: 'Dọn dữ liệu bot Zalo',
      description:
        'Xóa nhật ký gửi tin cũ hơn 30 ngày và mã liên kết Zalo đã hết hạn.',
      schedule: 'Mỗi phút',
      enabled: true,
      configurable: false,
      lastRunAt: null,
      lastResult: null,
      editPath: null,
    },
    {
      key: 'daily-word-cleanup',
      name: 'Dọn tệp báo cáo Word',
      description: 'Xóa các tệp báo cáo Word được tạo trước ngày hiện tại.',
      schedule: 'Mỗi phút và khi khởi động máy chủ',
      enabled: true,
      configurable: false,
      lastRunAt: null,
      lastResult: null,
      editPath: null,
    },
  ];
}
