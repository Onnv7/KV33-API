import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ProfileEntity } from '../../../database/entities/profile.entity';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class ProfileRepository extends Repository<ProfileEntity> {
  constructor(@InjectDataSource() private dataSource: DataSource) {
    super(ProfileEntity, dataSource.createEntityManager());
  }
}
