import { assembleJobs, type JobSnapshot } from './automatic-jobs';

function snapshot(change: Partial<JobSnapshot> = {}): JobSnapshot {
  return {
    dailyWord: { autoTime: '17:00', lastAutoRun: '2026-12-29' },
    reportWindow: { openTime: '05:00', lockTime: '18:30' },
    notify: {
      enabled: true,
      mode: 'polling',
      lastPollAt: new Date('2026-12-30T01:00:00.000Z'),
      lastError: null,
      linkedAccounts: 3,
      reminders: [
        { kind: 'schedule', enabled: true, time: '07:00', daysBefore: 1 },
        { kind: 'schedule', enabled: true, time: '06:30', daysBefore: 0 },
        { kind: 'schedule', enabled: false, time: '09:00', daysBefore: 1 },
        { kind: 'pending', enabled: true, time: '17:30', daysBefore: 0 },
        { kind: 'pending', enabled: true, time: '17:30', daysBefore: 0 },
        { kind: 'word_report', enabled: true, time: '00:00', daysBefore: 0 },
      ],
      lastSends: {
        pending: {
          at: new Date('2026-12-29T10:30:00.000Z'),
          ok: false,
          error: 'Hết hạn token',
        },
        word_report: {
          at: new Date('2026-12-29T10:00:05.000Z'),
          ok: true,
          error: null,
        },
      },
    },
    figuresReminder: {
      enabled: true,
      times: ['16:00', '17:00'],
      skipWeekends: true,
      lastRun: {
        at: new Date('2026-12-29T10:00:00.000Z'),
        result: 'Thành công: đã gửi 2 tin',
      },
    },
    ...change,
  };
}

function byKey(jobs: ReturnType<typeof assembleJobs>) {
  return Object.fromEntries(jobs.map((job) => [job.key, job]));
}

describe('assembleJobs', () => {
  it('lists every automatic job once with a unique key', () => {
    const keys = assembleJobs(snapshot()).map((job) => job.key);
    expect(keys).toEqual([
      'daily-word-report',
      'zalo-schedule',
      'zalo-pending',
      'zalo-daily-stats',
      'zalo-word-report',
      'figures-reminder',
      'report-window',
      'zalo-polling',
      'zalo-cleanup',
      'daily-word-cleanup',
    ]);
  });

  it('reads the Word report time and last automatic run from the template', () => {
    const job = byKey(assembleJobs(snapshot()))['daily-word-report'];
    expect(job).toMatchObject({
      schedule: 'Hằng ngày lúc 17:00',
      enabled: true,
      configurable: true,
      lastRunAt: '2026-12-29',
      lastResult: 'Thành công',
      editPath: '/dashboard/settings/daily-word',
    });
  });

  it('shows the Word report as off when no time is set', () => {
    const jobs = byKey(
      assembleJobs(
        snapshot({ dailyWord: { autoTime: null, lastAutoRun: null } }),
      ),
    );
    expect(jobs['daily-word-report']).toMatchObject({
      schedule: 'Chưa đặt giờ',
      enabled: false,
      lastRunAt: null,
      lastResult: null,
    });
    expect(jobs['zalo-word-report'].enabled).toBe(false);
  });

  it('merges enabled reminder times across accounts', () => {
    const jobs = byKey(assembleJobs(snapshot()));
    expect(jobs['zalo-schedule'].schedule).toBe(
      'Hằng ngày lúc 06:30 (lịch trong ngày), 07:00 (trước 1 ngày)',
    );
    expect(jobs['zalo-schedule'].description).toContain('2/3');
    expect(jobs['zalo-pending'].schedule).toBe('Hằng ngày lúc 17:30');
    expect(jobs['zalo-daily-stats']).toMatchObject({
      schedule: 'Chưa có tài khoản bật',
      enabled: false,
    });
  });

  it('reports the latest reminder send result from the log', () => {
    const jobs = byKey(assembleJobs(snapshot()));
    expect(jobs['zalo-pending']).toMatchObject({
      lastRunAt: '2026-12-29T10:30:00.000Z',
      lastResult: 'Thất bại: Hết hạn token',
    });
    expect(jobs['zalo-word-report']).toMatchObject({
      lastRunAt: '2026-12-29T10:00:05.000Z',
      lastResult: 'Thành công',
      enabled: true,
    });
    expect(jobs['zalo-schedule'].lastRunAt).toBeNull();
  });

  it('turns every Zalo job off when the bot is off', () => {
    const base = snapshot();
    const jobs = byKey(
      assembleJobs(snapshot({ notify: { ...base.notify, enabled: false } })),
    );
    for (const key of [
      'zalo-schedule',
      'zalo-pending',
      'zalo-word-report',
      'zalo-polling',
    ])
      expect(jobs[key].enabled).toBe(false);
    expect(jobs['zalo-schedule'].description).toContain('Bot Zalo đang tắt');
  });

  it('shows the report window times and polling state', () => {
    const base = snapshot();
    const jobs = byKey(
      assembleJobs(
        snapshot({
          reportWindow: { openTime: '06:00', lockTime: '19:00' },
          notify: { ...base.notify, mode: 'webhook', lastError: 'Mất kết nối' },
        }),
      ),
    );
    expect(jobs['report-window']).toMatchObject({
      schedule: 'Hằng ngày: mở 06:00, khóa 19:00',
      configurable: true,
      editPath: '/dashboard/settings/daily-report',
    });
    expect(jobs['zalo-polling']).toMatchObject({
      enabled: false,
      configurable: false,
      lastResult: 'Thất bại: Mất kết nối',
    });
  });

  it('shows the figures reminder times, state and last run', () => {
    const job = byKey(assembleJobs(snapshot()))['figures-reminder'];
    expect(job).toMatchObject({
      schedule: 'Hằng ngày lúc 16:00, 17:00, trừ thứ Bảy, Chủ nhật',
      enabled: true,
      lastRunAt: '2026-12-29T10:00:00.000Z',
      lastResult: 'Thành công: đã gửi 2 tin',
      editPath: '/dashboard/settings/figures-reminder',
    });
  });

  it('keeps hard-coded jobs read-only', () => {
    const jobs = byKey(assembleJobs(snapshot()));
    expect(jobs['zalo-cleanup']).toMatchObject({
      configurable: false,
      editPath: null,
      enabled: true,
    });
    expect(jobs['daily-word-cleanup'].configurable).toBe(false);
  });
});
