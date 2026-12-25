import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';
import { DataSource, Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class ManagementHistoryRepository extends Repository<ManagementHistoryEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(ManagementHistoryEntity, dataSource.createEntityManager());
  }
}
