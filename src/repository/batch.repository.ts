import { Repository, DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { BatchEntity } from '../entity/batch.entity';
import { Injectable } from '@nestjs/common';

@Injectable()
export class BatchRepository extends Repository<BatchEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(BatchEntity, dataSource.createEntityManager());
  }
}
