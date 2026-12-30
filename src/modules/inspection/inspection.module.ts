import { Module } from '@nestjs/common';
import { InspectionController } from './presentation/inspection.controller';
import { InspectionService } from './application/inspection-service';
import { TypeOrmInspectionStore } from './infrastructure/typeorm-inspection-store';
import { inspectionToday } from './infrastructure/inspection-clock';

@Module({
  controllers: [InspectionController],
  exports: [InspectionService],
  providers: [
    TypeOrmInspectionStore,
    {
      provide: InspectionService,
      inject: [TypeOrmInspectionStore],
      useFactory: (store: TypeOrmInspectionStore) =>
        new InspectionService(store, inspectionToday),
    },
  ],
})
export class InspectionModule {}
