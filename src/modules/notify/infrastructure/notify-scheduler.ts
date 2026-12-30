import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AutomaticReportEvents } from '../../daily-word/application/automatic-report-events';
import { FiguresReminderService } from '../application/figures-reminder-service';
import { NotifyRuntime } from '../application/notify-runtime';
import { vietnamTimeZone } from '../domain/notify-rules';

@Injectable()
export class NotifyScheduler
  implements OnApplicationBootstrap, OnModuleDestroy, OnModuleInit
{
  private readonly logger = new Logger(NotifyScheduler.name);
  private timer: NodeJS.Timeout | undefined;
  private stopped = false;
  private unsubscribe?: () => void;

  constructor(
    private readonly notify: NotifyRuntime,
    private readonly reports: AutomaticReportEvents,
    private readonly figures: FiguresReminderService,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.reports.subscribe((report) =>
      this.notify.wordCreated(report),
    );
  }

  onApplicationBootstrap() {
    this.schedulePoll();
  }

  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.unsubscribe?.();
  }

  @Cron(CronExpression.EVERY_MINUTE, {
    timeZone: vietnamTimeZone,
    waitForCompletion: true,
  })
  async tick() {
    try {
      await this.notify.minute();
    } catch {
      this.logger.error('Không thể xử lý lịch nhắc việc Zalo.');
    }
    try {
      await this.figures.tick();
    } catch {
      this.logger.error('Không thể xử lý lịch nhắc số liệu ngày.');
    }
  }

  private schedulePoll() {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      void this.poll();
    }, 2000);
    this.timer.unref();
  }

  private async poll() {
    try {
      await this.notify.poll();
    } catch {
      this.logger.error('Không thể cập nhật trạng thái nhận tin Zalo.');
    } finally {
      this.schedulePoll();
    }
  }
}
