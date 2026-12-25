import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';

@Injectable()
export class InspectionRescheduleRepository extends Repository<InspectionRescheduleEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(InspectionRescheduleEntity, dataSource.createEntityManager());
  }
}
