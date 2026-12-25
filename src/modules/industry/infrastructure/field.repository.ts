import { Repository, DataSource } from 'typeorm';
import { FieldEntity } from '../../../database/entities/field.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class FieldRepository extends Repository<FieldEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(FieldEntity, dataSource.createEntityManager());
  }
}
