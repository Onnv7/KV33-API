import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FiguresRandomService } from '../application/figures-random-service';

@Injectable()
export class FiguresRandomScheduler {
  private readonly logger = new Logger(FiguresRandomScheduler.name);

  constructor(private readonly figuresRandom: FiguresRandomService) {}

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async tick() {
    try {
      await this.figuresRandom.runAutomatic();
    } catch (error) {
      this.logger.error('Không thể tự động tạo số liệu ngẫu nhiên.', error);
    }
  }
}
