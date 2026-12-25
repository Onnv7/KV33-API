import { Injectable } from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { RoleEntity } from '../../../database/entities/role.entity';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class RoleRepository extends Repository<RoleEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(RoleEntity, dataSource.createEntityManager());
  }
}
