import { Module } from '@nestjs/common';
import { inspectionToday } from '../inspection/infrastructure/inspection-clock';
import { ReportService } from './application/report-service';
import { TypeOrmReportStore } from './infrastructure/typeorm-report-store';
import { ReportController } from './presentation/report.controller';

@Module({
  exports: [ReportService],
  controllers: [ReportController],
  providers: [
    TypeOrmReportStore,
    {
      provide: ReportService,
      inject: [TypeOrmReportStore],
      useFactory: (store: TypeOrmReportStore) =>
        new ReportService(store, inspectionToday),
    },
  ],
})
export class ReportModule {}
