import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  FacilityTransferEntity,
  FacilityTransferItemEntity,
} from '../../database/entities/facility-transfer.entity';
import { FacilityTransferService } from './application/facility-transfer-service';
import { TypeOrmFacilityTransferStore } from './infrastructure/typeorm-facility-transfer-store';
import { FacilityTransferController } from './presentation/facility-transfer.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FacilityTransferEntity,
      FacilityTransferItemEntity,
    ]),
  ],
  controllers: [FacilityTransferController],
  providers: [
    TypeOrmFacilityTransferStore,
    {
      provide: FacilityTransferService,
      inject: [TypeOrmFacilityTransferStore],
      useFactory: (store: TypeOrmFacilityTransferStore) =>
        new FacilityTransferService(store),
    },
  ],
})
export class FacilityTransferModule {}
