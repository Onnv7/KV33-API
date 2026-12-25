import { Repository, DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { Injectable } from '@nestjs/common';
import { BatchStatus } from '../../../shared/domain/enums';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';

@Injectable()
export class BatchRepository extends Repository<BatchEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(BatchEntity, dataSource.createEntityManager());
  }
  async countFacilities(batchIds: string[]): Promise<Map<string, number>> {
    if (!batchIds.length) return new Map();
    const rows = await this.createQueryBuilder('batch')
      .innerJoin('batch.managementHistoryList', 'history')
      .innerJoin('history.facility', 'facility', 'facility.isDeleted = false')
      .select('batch.id', 'id')
      .addSelect('COUNT(DISTINCT facility.id)', 'count')
      .where('batch.id IN (:...batchIds)', { batchIds })
      .groupBy('batch.id')
      .getRawMany<{ id: string; count: string }>();
    return new Map(rows.map(({ id, count }) => [id, Number(count)]));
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
      throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
    }

    return batch;
  }
}
