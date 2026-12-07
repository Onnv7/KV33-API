import { Repository, DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { BatchEntity } from '../entity/batch.entity';
import { Injectable } from '@nestjs/common';
import { BatchStatus } from '../common/constant/enum.constant';
import { AppError } from '../common/model/response-api.model';
import { ErrorResponseData } from '../common/constant/response.constant';

@Injectable()
export class BatchRepository extends Repository<BatchEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(BatchEntity, dataSource.createEntityManager());
  }
  async findOpenBatch(): Promise<BatchEntity | null> {
    return this.findOne({
      where: {
        status: BatchStatus.OPEN,
      },
    });
  }

  async findOpenBatchOrFail(): Promise<BatchEntity> {
    const batch = await this.findOpenBatch();

    if (!batch) {
      throw new AppError(ErrorResponseData.BATCH_OPEN_EXISTED);
    }

    return batch;
  }
}
