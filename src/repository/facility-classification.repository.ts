import { Repository } from 'typeorm';
import { FacilityClassificationEntity } from '../entity/facility-classification.entity';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm/browser';
import { FacilityClassification } from '../common/constant/enum.constant';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class FacilityClassificationRepository extends Repository<FacilityClassificationEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(FacilityClassificationEntity, dataSource.createEntityManager());
  }

  async findByNames(
    names: FacilityClassification[],
  ): Promise<FacilityClassificationEntity[]> {
    const facilityClassificationEntityList = await Promise.all(
      names.map(
        async (name) =>
          await this.findOne({ where: { name } }).then((result) => {
            if (result) {
              return result;
            }
            return null;
          }),
      ),
    );
    return facilityClassificationEntityList;
  }
}
