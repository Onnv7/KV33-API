import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AutomaticReportEvents } from '../application/automatic-report-events';
import { DailyWordService } from '../application/daily-word-service';

@Injectable()
export class DailyWordScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(DailyWordScheduler.name);

  constructor(
    private readonly reports: DailyWordService,
    private readonly events: AutomaticReportEvents,
  ) {}

  async onApplicationBootstrap() {
    await this.cleanup();
  }

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async tick() {
    await this.cleanup();
    try {
      const report = await this.reports.runAutomatic();
      if (report) {
        try {
          await this.events.publish(report);
        } catch (error) {
          this.logger.error('Không thể thông báo báo cáo Word đã tạo.', error);
        }
      }
    } catch (error) {
      this.logger.error('Không thể tự động tạo báo cáo Word.', error);
    }
  }

  private async cleanup() {
    try {
      await this.reports.cleanup();
    } catch (error) {
      this.logger.error('Không thể dọn tệp báo cáo Word.', error);
    }
  }
}
