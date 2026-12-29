import { FacilityListController } from './presentation/facility-list.controller';
import { Module } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { json } from 'express';
import { resolve } from 'node:path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { FACILITY_PLAN_DIR_ENV } from '../../config/env.constant';
import { FacilityPlanService } from './application/facility-plan-service';
import { DiskFacilityPlanStorage } from './infrastructure/disk-facility-plan-storage';
import { TypeOrmFacilityPlanStore } from './infrastructure/typeorm-facility-plan-store';
import { FacilityPlanController } from './presentation/facility-plan.controller';
import { FacilityBatchService } from './application/facility-batch-service';
import { FacilityBatchController } from './presentation/facility-batch.controller';
import { FacilityController } from './presentation/facility.controller';
import { FacilityService } from './application/facility-service';
import { TypeOrmFacilityStore } from './infrastructure/typeorm-facility-store';
import { TypeOrmFacilityBatchStore } from './infrastructure/typeorm-facility-batch-store';

@Module({
  imports: [ConfigModule],
  exports: [TypeOrmFacilityStore, FacilityPlanService],
  controllers: [
    FacilityController,
    FacilityListController,
    FacilityBatchController,
    FacilityPlanController,
  ],
  providers: [
    TypeOrmFacilityPlanStore,
    {
      provide: DiskFacilityPlanStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new DiskFacilityPlanStorage(
          resolve(
            config.get<string>(FACILITY_PLAN_DIR_ENV) ||
              'storage/facility-plans',
          ),
        ),
    },
    {
      provide: FacilityPlanService,
      inject: [TypeOrmFacilityPlanStore, DiskFacilityPlanStorage],
      useFactory: (
        store: TypeOrmFacilityPlanStore,
        storage: DiskFacilityPlanStorage,
      ) => new FacilityPlanService(store, storage),
    },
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
