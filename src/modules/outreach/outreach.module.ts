import { Module } from '@nestjs/common';
import { ReportService } from '../report/application/report-service';
import { ReportModule } from '../report/report.module';
import { OutreachService } from './application/outreach-service';
import { TypeOrmOutreachStore } from './infrastructure/typeorm-outreach-store';
import { OutreachController } from './presentation/outreach.controller';

@Module({
  imports: [ReportModule],
  controllers: [OutreachController],
  providers: [
    TypeOrmOutreachStore,
    {
      provide: OutreachService,
      inject: [TypeOrmOutreachStore, ReportService],
      useFactory: (store: TypeOrmOutreachStore, reports: ReportService) =>
        new OutreachService(store, () => reports.clock()),
    },
  ],
})
export class OutreachModule {}
