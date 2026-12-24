import { Module } from '@nestjs/common';
import { FacilityBatchService } from './application/facility-batch-service';
import { FacilityController } from './facility.controller';
import { FacilityService } from './facility.service';
import { TypeOrmFacilityBatchStore } from './infrastructure/typeorm-facility-batch-store';

@Module({
  controllers: [FacilityController],
  providers: [
    FacilityService,
    TypeOrmFacilityBatchStore,
    {
      provide: FacilityBatchService,
      inject: [TypeOrmFacilityBatchStore],
      useFactory: (store: TypeOrmFacilityBatchStore) =>
        new FacilityBatchService(store),
    },
  ],
})
export class FacilityModule {}
