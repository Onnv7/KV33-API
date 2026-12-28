import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolve } from 'node:path';
import { DAILY_WORD_DIR_ENV } from '../../config/env.constant';
import { DailyWordTemplateEntity } from '../../database/entities/daily-word-template.entity';
import { DailyWordService } from './application/daily-word-service';
import { DailyWordScheduler } from './infrastructure/daily-word-scheduler';
import { DiskReportStorage } from './infrastructure/disk-report-storage';
import { JszipWordDocument } from './infrastructure/jszip-word-document';
import { TypeOrmDailyWordData } from './infrastructure/typeorm-daily-word-data';
import { TypeOrmTemplateStore } from './infrastructure/typeorm-template-store';
import { DailyWordController } from './presentation/daily-word.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DailyWordTemplateEntity])],
  controllers: [DailyWordController],
  providers: [
    TypeOrmTemplateStore,
    TypeOrmDailyWordData,
    DailyWordScheduler,
    {
      provide: DailyWordService,
      inject: [TypeOrmTemplateStore, TypeOrmDailyWordData, ConfigService],
      useFactory: (
        templates: TypeOrmTemplateStore,
        data: TypeOrmDailyWordData,
        config: ConfigService,
      ) =>
        new DailyWordService(
          templates,
          data,
          new JszipWordDocument(),
          new DiskReportStorage(
            resolve(
              process.cwd(),
              config.get<string>(DAILY_WORD_DIR_ENV) || 'storage/daily-word',
            ),
          ),
        ),
    },
  ],
})
export class DailyWordModule {}
