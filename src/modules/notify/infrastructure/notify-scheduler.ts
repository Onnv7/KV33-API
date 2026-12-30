import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotifyRuntime } from '../application/notify-runtime';
import { vietnamTimeZone } from '../domain/notify-rules';

@Injectable()
export class NotifyScheduler
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(NotifyScheduler.name);
  private timer: NodeJS.Timeout | undefined;
  private stopped = false;
  constructor(private readonly notify: NotifyRuntime) {}

  onApplicationBootstrap() {
    this.schedulePoll();
  }

  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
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
