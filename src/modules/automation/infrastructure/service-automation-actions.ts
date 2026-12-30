import { Injectable } from '@nestjs/common';
import { DailyWordService } from '../../daily-word/application/daily-word-service';
import { FiguresRandomService } from '../../figures-random/application/figures-random-service';
import { NotifyRuntime } from '../../notify/application/notify-runtime';
import { TypeOrmNotifyStore } from '../../notify/infrastructure/typeorm-notify-store';
import { ReportService } from '../../report/application/report-service';
import type { AutomationActions } from '../application/automation-port';
import type {
  AutomationNode,
  LinkedAccount,
  RecipientConfig,
} from '../domain/automation';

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
}
