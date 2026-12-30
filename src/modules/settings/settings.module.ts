import { Module } from '@nestjs/common';
import { DailyWordModule } from '../daily-word/daily-word.module';
import { FiguresRandomModule } from '../figures-random/figures-random.module';
import { NotifyModule } from '../notify/notify.module';
import { ReportModule } from '../report/report.module';
import { AutomaticJobService } from './application/automatic-job-service';
import { StoreJobSources } from './infrastructure/store-job-sources';
import { SettingsController } from './presentation/settings.controller';

@Module({
  imports: [DailyWordModule, FiguresRandomModule, NotifyModule, ReportModule],
  controllers: [SettingsController],
  providers: [
    StoreJobSources,
    {
      provide: AutomaticJobService,
      inject: [StoreJobSources],
      useFactory: (sources: StoreJobSources) =>
        new AutomaticJobService(sources),
    },
  ],
})
export class SettingsModule {}
