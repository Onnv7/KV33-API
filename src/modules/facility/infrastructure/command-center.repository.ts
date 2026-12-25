import { DataSource, Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { CommandCenterEntity } from '../../../database/entities/command-center.entity';

@Injectable()
export class CommandCenterRepository extends Repository<CommandCenterEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(CommandCenterEntity, dataSource.createEntityManager());
  }
}
