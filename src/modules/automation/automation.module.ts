import { Module } from '@nestjs/common';
import { DailyWordModule } from '../daily-word/daily-word.module';
import { FiguresRandomModule } from '../figures-random/figures-random.module';
import { NotifyModule } from '../notify/notify.module';
import { ReportService } from '../report/application/report-service';
import { ReportModule } from '../report/report.module';
import { AUTOMATION_ACTIONS } from './application/automation-port';
import type { AutomationActions } from './application/automation-port';
import { AutomationService } from './application/automation-service';
import { AutomationScheduler } from './infrastructure/automation-scheduler';
import { ServiceAutomationActions } from './infrastructure/service-automation-actions';
import { TypeOrmAutomationStore } from './infrastructure/typeorm-automation-store';
import { AutomationController } from './presentation/automation.controller';

@Module({
  imports: [ReportModule, FiguresRandomModule, DailyWordModule, NotifyModule],
  controllers: [AutomationController],
  providers: [
    TypeOrmAutomationStore,
    AutomationScheduler,
    { provide: AUTOMATION_ACTIONS, useClass: ServiceAutomationActions },
    {
      provide: AutomationService,
      inject: [TypeOrmAutomationStore, AUTOMATION_ACTIONS, ReportService],
      useFactory: (
        store: TypeOrmAutomationStore,
        actions: AutomationActions,
        report: ReportService,
      ) => new AutomationService(store, actions, report),
    },
  ],
})
export class AutomationModule {}
