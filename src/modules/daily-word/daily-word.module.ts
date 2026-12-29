import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolve } from 'node:path';
import { DAILY_WORD_DIR_ENV, PUBLIC_URL_ENV } from '../../config/env.constant';
import { DailyWordTemplateEntity } from '../../database/entities/daily-word-template.entity';
import { DailyWordService } from './application/daily-word-service';
import { AutomaticReportEvents } from './application/automatic-report-events';
import { DailyWordScheduler } from './infrastructure/daily-word-scheduler';
import { DiskReportStorage } from './infrastructure/disk-report-storage';
import { JszipWordDocument } from './infrastructure/jszip-word-document';
import { TypeOrmDailyWordData } from './infrastructure/typeorm-daily-word-data';
import { TypeOrmTemplateStore } from './infrastructure/typeorm-template-store';
import { DailyWordController } from './presentation/daily-word.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DailyWordTemplateEntity])],
  controllers: [DailyWordController],
  exports: [AutomaticReportEvents, DiskReportStorage],
  providers: [
    TypeOrmTemplateStore,
    TypeOrmDailyWordData,
    DailyWordScheduler,
    AutomaticReportEvents,
    {
      provide: DiskReportStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new DiskReportStorage(
          resolve(
            process.cwd(),
            config.get<string>(DAILY_WORD_DIR_ENV) || 'storage/daily-word',
          ),
          Boolean(config.get<string>(PUBLIC_URL_ENV)?.trim()),
        ),
    },
    {
      provide: DailyWordService,
      inject: [TypeOrmTemplateStore, TypeOrmDailyWordData, DiskReportStorage],
      useFactory: (
        templates: TypeOrmTemplateStore,
        data: TypeOrmDailyWordData,
        storage: DiskReportStorage,
      ) =>
        new DailyWordService(templates, data, new JszipWordDocument(), storage),
    },
  ],
})
export class DailyWordModule {}
