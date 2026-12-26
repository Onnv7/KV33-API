import { Module } from '@nestjs/common';
import { ReportService } from '../report/application/report-service';
import { ReportModule } from '../report/report.module';
import { PenaltyService } from './application/penalty-service';
import { TypeOrmPenaltyStore } from './infrastructure/typeorm-penalty-store';
import { PenaltyController } from './presentation/penalty.controller';

@Module({
  imports: [ReportModule],
  controllers: [PenaltyController],
  providers: [
    TypeOrmPenaltyStore,
    {
      provide: PenaltyService,
      inject: [TypeOrmPenaltyStore, ReportService],
      useFactory: (store: TypeOrmPenaltyStore, reports: ReportService) =>
        new PenaltyService(store, () => reports.clock()),
    },
  ],
})
export class PenaltyModule {}
