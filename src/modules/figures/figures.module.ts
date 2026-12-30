import { Module } from '@nestjs/common';
import { ReportService } from '../report/application/report-service';
import { ReportModule } from '../report/report.module';
import { FiguresService } from './application/figures-service';
import { TypeOrmFiguresStore } from './infrastructure/typeorm-figures-store';
import { FiguresController } from './presentation/figures.controller';

@Module({
  imports: [ReportModule],
  controllers: [FiguresController],
  exports: [TypeOrmFiguresStore],
  providers: [
    TypeOrmFiguresStore,
    {
      provide: FiguresService,
      inject: [TypeOrmFiguresStore, ReportService],
      useFactory: (store: TypeOrmFiguresStore, reports: ReportService) =>
        new FiguresService(store, () => reports.clock()),
    },
  ],
})
export class FiguresModule {}
