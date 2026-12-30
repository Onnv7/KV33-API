import { Injectable } from '@nestjs/common';
import { TypeOrmTemplateStore } from '../../daily-word/infrastructure/typeorm-template-store';
import { TypeOrmFiguresRandomStore } from '../../figures-random/infrastructure/typeorm-figures-random-store';
import { allWeekdays } from '../../figures-random/domain/figures-random';
import { TypeOrmNotifyStore } from '../../notify/infrastructure/typeorm-notify-store';
import { ReportService } from '../../report/application/report-service';
import type { JobSources } from '../application/automatic-job-service';
import { reminderJobKinds } from '../domain/automatic-jobs';

@Injectable()
export class StoreJobSources implements JobSources {
  constructor(
    private readonly templates: TypeOrmTemplateStore,
    private readonly reports: ReportService,
    private readonly notifyStore: TypeOrmNotifyStore,
    private readonly figuresRandomStore: TypeOrmFiguresRandomStore,
  ) {}

  async dailyWord() {
    const template = await this.templates.find();
    return {
      autoTime: template?.autoTime ?? null,
      lastAutoRun: template?.lastAutoRun ?? null,
    };
  }

  async reportWindow() {
    const { openTime, lockTime } = await this.reports.window();
    return { openTime, lockTime };
  }

  async figuresRandom() {
    const settings = await this.figuresRandomStore.settings();
    return {
      autoTime: settings?.autoTime ?? null,
      weekdays: settings?.weekdays ?? allWeekdays,
      lastRun: settings?.lastRun ?? null,
    };
  }

  async notify() {
    const [settings, links, lastSends] = await Promise.all([
      this.notifyStore.settings(),
      this.notifyStore.links(),
      this.notifyStore.latestSends(reminderJobKinds),
    ]);
    const active = links.filter((link) => link.account.active);
    return {
      enabled: settings.enabled && Boolean(settings.token),
      mode: settings.mode,
      lastPollAt: settings.lastPollAt,
      lastError: settings.lastError,
      linkedAccounts: active.length,
      reminders: active.flatMap((link) => link.reminders),
      lastSends,
    };
  }
}
