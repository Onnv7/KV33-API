import {
  DailyWordError,
  type PlaceholderSource,
} from '../../daily-word/domain/daily-word';
import { evaluate } from '../../daily-word/domain/evaluation';
import { createFileToken, readFileToken } from '../domain/file-token';
import type { CommandContent, TagValues } from '../domain/notify';
import {
  addDays,
  emptyList,
  periodRange,
  renderList,
  renderTemplate,
  templateTags,
  vietnamClock,
  weekOf,
} from '../domain/notify-rules';
import { apiUrl } from '../domain/notify-settings';
import type { Account, NotifyData, Visit } from './notify-ports';

export type RenderContext = {
  account: Account | null;
  at: Date;
  daysBefore?: number;
  reportId?: string;
  reportDate?: string;
  pending?: Visit[];
  command?: Omit<CommandContent, 'reply'>;
};

export class NotifyRenderer {
  constructor(
    private readonly data: NotifyData,
    readonly publicUrl: string | null,
    private readonly linkSecret: string,
  ) {}

  reportId(token: string, at: Date) {
    return readFileToken(token, this.linkSecret, at);
  }

  async render(
    text: string,
    {
      account,
      at,
      daysBefore = 0,
      reportId,
      reportDate,
      pending,
      command,
    }: RenderContext,
  ) {
    const clock = vietnamClock(at);
    const day = reportDate ?? clock.day;
    const target = addDays(day, daysBefore);
    const used = templateTags(text);
    const values: TagValues = {
      ten: account?.name ?? 'Người nhận',
      ngay: day.split('-').reverse().join('/'),
      gio: clock.time,
    };

    const renderSchedule = async (from: string, to: string) =>
      account
        ? renderList(await this.data.schedule(account.id, from, to))
        : emptyList;
    const todaySchedule =
      used.has('lich_hom_nay') || (day === target && used.has('lich_ngay_hen'))
        ? await renderSchedule(day, day)
        : null;
    if (used.has('lich_hom_nay') && todaySchedule !== null)
      values.lich_hom_nay = todaySchedule;
    if (used.has('lich_ngay_hen')) {
      values.lich_ngay_hen =
        todaySchedule !== null && day === target
          ? todaySchedule
          : await renderSchedule(target, target);
    }
    if (used.has('lich_tuan_nay')) {
      const { from, to } = weekOf(day);
      values.lich_tuan_nay = await renderSchedule(from, to);
    }
    if (used.has('chua_bao_cao') || used.has('so_chua_bao_cao')) {
      const visits =
        pending ?? (account ? await this.data.pending(account.id, day) : []);
      values.chua_bao_cao = renderList(visits);
      values.so_chua_bao_cao = String(visits.length);
    }
    if (used.has('thong_ke_ngay')) {
      const { inspections, penalties, fine, outreach } =
        await this.data.dailyStats(day);
      values.thong_ke_ngay = [
        `- Kiểm tra: ${inspections} lượt`,
        `- Xử phạt: ${penalties} lượt · ${new Intl.NumberFormat('vi-VN').format(fine)} đồng`,
        `- Tuyên truyền: ${outreach} lượt`,
      ].join('\n');
    }
    if (used.has('nguoi_chua_nhap')) {
      const officers = await this.data.pendingOfficers(day);
      values.nguoi_chua_nhap =
        officers
          .map(({ name, count }) => `- ${name}: ${count} lượt`)
          .join('\n') || emptyList;
    }
    if (used.has('link_bao_cao_word')) {
      values.link_bao_cao_word = await this.wordLink(day, at, reportId);
    }
    const blocks = command ? await this.blockValues(command, account, at) : {};
    return renderTemplate(text, { ...values, ...blocks });
  }

  private async blockValues(
    { blocks, period, mine }: Omit<CommandContent, 'reply'>,
    account: Account | null,
    at: Date,
  ) {
    const entries: [string, PlaceholderSource][] = Object.entries(blocks);
    if (!entries.length) return {};
    const range = periodRange(period, at);
    const { sources, rows } = await this.data.load(range);
    if (mine) {
      for (const source of sources) {
        rows[source.id] = rows[source.id].filter(
          ({ officerId }) => !!account && officerId === account.id,
        );
      }
    }
    return Object.fromEntries(
      entries.map(([key, block]) => {
        try {
          const { placeholders } = evaluate(
            { placeholders: { [key]: block }, tables: {} },
            sources,
            rows,
            range.to,
          );
          return [key, placeholders.get(key)?.text ?? ''];
        } catch (error) {
          if (!(error instanceof DailyWordError)) throw error;
          return [key, 'Không tính được (khối lỗi cấu hình)'];
        }
      }),
    );
  }

  private async wordLink(day: string, at: Date, reportId?: string) {
    if (!this.publicUrl) return 'Chưa cấu hình địa chỉ công khai';
    const id = reportId ?? (await this.data.todayWord(day));
    if (!id) return 'Chưa có báo cáo Word hôm nay.';
    return apiUrl(
      this.publicUrl,
      'files/' + createFileToken(id, this.linkSecret, at),
    );
  }
}
