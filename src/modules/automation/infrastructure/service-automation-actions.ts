import { Injectable } from '@nestjs/common';
import { DailyWordService } from '../../daily-word/application/daily-word-service';
import { FiguresRandomService } from '../../figures-random/application/figures-random-service';
import { NotifyRuntime } from '../../notify/application/notify-runtime';
import { TypeOrmNotifyStore } from '../../notify/infrastructure/typeorm-notify-store';
import { ReportService } from '../../report/application/report-service';
import type { AutomationActions } from '../application/automation-port';
import { linkReminderKinds } from '../../notify/domain/notify';
import type {
  AutomationNode,
  LinkedAccount,
  RecipientConfig,
  ReminderSummary,
} from '../domain/automation';

const reminderLabels: Record<ReminderSummary['kind'], string> = {
  schedule: 'Nhắc lịch kiểm tra',
  pending: 'Nhắc chưa nhập báo cáo',
  daily_stats: 'Thống kê cuối ngày',
};

@Injectable()
export class ServiceAutomationActions implements AutomationActions {
  constructor(
    private readonly figuresRandom: FiguresRandomService,
    private readonly reports: ReportService,
    private readonly dailyWord: DailyWordService,
    private readonly notify: NotifyRuntime,
    private readonly notifyStore: TypeOrmNotifyStore,
  ) {}

  async run(node: AutomationNode, day: string, at: Date) {
    switch (node.type) {
      case 'figures_random':
        await this.figuresRandom.runFor(day);
        return;
      case 'report_open':
        await this.reports.applyAutomation(true, at);
        return;
      case 'report_lock':
        await this.reports.applyAutomation(false, at);
        return;
      case 'daily_word':
        await this.dailyWord.runFor(day);
        return;
      case 'zalo_word_link': {
        const report = await this.dailyWord.latestFor(day);
        if (!report) throw new Error('Chưa có báo cáo Word hôm nay.');
        const recipients: RecipientConfig = {
          roles: node.config.roles ?? [],
          accountIds: node.config.accountIds ?? [],
        };
        await this.notify.sendWordLink(report, recipients);
        return;
      }
    }
  }

  async linkedAccounts(): Promise<LinkedAccount[]> {
    const links = await this.notifyStore.links();
    return links.flatMap(({ account }) =>
      account.active && account.role
        ? [{ accountId: account.id, name: account.name, role: account.role }]
        : [],
    );
  }

  async reminders(): Promise<ReminderSummary[]> {
    const jobs = await this.notifyStore.reminderJobs();
    return linkReminderKinds.map((kind) => {
      const ofKind = jobs.filter((job) => job.kind === kind);
      const sent = ofKind.flatMap((job) =>
        job.lastSentOn ? [job.lastSentOn] : [],
      );
      return {
        kind,
        label: reminderLabels[kind],
        enabledCount: ofKind.length,
        times: [...new Set(ofKind.map((job) => job.time))].sort(),
        lastSentOn: sent.sort().at(-1) ?? null,
      };
    });
  }
}
