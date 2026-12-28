import { FacilityListController } from './presentation/facility-list.controller';
import { Module } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { json } from 'express';
import { FacilityBatchService } from './application/facility-batch-service';
import { FacilityBatchController } from './presentation/facility-batch.controller';
import { FacilityController } from './presentation/facility.controller';
import { FacilityService } from './application/facility-service';
import { TypeOrmFacilityStore } from './infrastructure/typeorm-facility-store';
import { TypeOrmFacilityBatchStore } from './infrastructure/typeorm-facility-batch-store';

@Module({
  controllers: [
    FacilityController,
    FacilityListController,
    FacilityBatchController,
  ],
  providers: [
    TypeOrmFacilityStore,
    {
      provide: FacilityService,
      inject: [TypeOrmFacilityStore],
      useFactory: (store: TypeOrmFacilityStore) => new FacilityService(store),
    },
    TypeOrmFacilityBatchStore,
    {
      provide: FacilityBatchService,
      inject: [TypeOrmFacilityBatchStore],
      useFactory: (store: TypeOrmFacilityBatchStore) =>
        new FacilityBatchService(store),
    },
  ],
})
export class FacilityModule {
  constructor({ httpAdapter }: HttpAdapterHost) {
    if (httpAdapter?.getType() === 'express') {
      httpAdapter.patch('/api/facility/batch-update', json({ limit: '16mb' }));
    }
  }
}
