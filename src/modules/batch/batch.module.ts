import { Module } from '@nestjs/common';
import { BatchController } from './presentation/batch.controller';
import { BatchService } from './application/batch-service';
import { TypeOrmBatchStore } from './infrastructure/typeorm-batch-store';

@Module({
  controllers: [BatchController],
  providers: [
    TypeOrmBatchStore,
    {
      provide: BatchService,
      inject: [TypeOrmBatchStore],
      useFactory: (store: TypeOrmBatchStore) => new BatchService(store),
    },
  ],
})
export class BatchModule {}
