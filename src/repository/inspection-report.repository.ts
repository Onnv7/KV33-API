import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InspectionReportEntity } from '../entity/inspection-report.entity';

@Injectable()
export class InspectionReportRepository extends Repository<InspectionReportEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(InspectionReportEntity, dataSource.createEntityManager());
  }
}
