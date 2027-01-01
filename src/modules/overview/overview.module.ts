import { Module } from '@nestjs/common';
import { FacilityModule } from '../facility/facility.module';
import { FacilityPlanService } from '../facility/application/facility-plan-service';
import { inspectionToday } from '../inspection/infrastructure/inspection-clock';
import { ReportModule } from '../report/report.module';
import { ReportService } from '../report/application/report-service';
import {
  OVERVIEW_STORE,
  type OverviewStore,
} from './application/overview-port';
import { OverviewService } from './application/overview-service';
import { TypeOrmOverviewStore } from './infrastructure/typeorm-overview-store';
import { OverviewController } from './presentation/overview.controller';

@Module({
  imports: [ReportModule, FacilityModule],
  controllers: [OverviewController],
  providers: [
    { provide: OVERVIEW_STORE, useClass: TypeOrmOverviewStore },
    {
      provide: OverviewService,
      inject: [OVERVIEW_STORE, ReportService, FacilityPlanService],
      useFactory: (
        store: OverviewStore,
        reports: ReportService,
        plans: FacilityPlanService,
      ) => new OverviewService(store, reports, plans, inspectionToday),
    },
  ],
})
export class OverviewModule {}
