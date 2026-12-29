import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FacilityShareLinkEntity } from '../../database/entities/facility-share-link.entity';
import { TableColumnModule } from '../table-column/table-column.module';
import { FacilityPlanService } from './application/facility-plan-service';
import { FacilityShareService } from './application/facility-share-service';
import { FacilityModule } from './facility.module';
import { TypeOrmFacilityShareStore } from './infrastructure/typeorm-facility-share-store';
import { FacilitySharePublicController } from './presentation/facility-share-public.controller';
import { FacilityShareController } from './presentation/facility-share.controller';

@Module({
  imports: [
    FacilityModule,
    TableColumnModule,
    TypeOrmModule.forFeature([FacilityShareLinkEntity]),
  ],
  controllers: [FacilityShareController, FacilitySharePublicController],
  providers: [
    TypeOrmFacilityShareStore,
    {
      provide: FacilityShareService,
      inject: [TypeOrmFacilityShareStore, FacilityPlanService],
      useFactory: (
        store: TypeOrmFacilityShareStore,
        plans: FacilityPlanService,
      ) => new FacilityShareService(store, plans),
    },
  ],
})
export class FacilityShareModule {}
