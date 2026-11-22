import { Repository } from 'typeorm';
import { AppendixEntity } from '../entity/appendix.entity';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm/browser';
import { FacilityAppendix } from '../common/constant/enum.constant';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class FacilityAppendixRepository extends Repository<AppendixEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(AppendixEntity, dataSource.createEntityManager());
  }

  async findByNames(names: FacilityAppendix[]): Promise<AppendixEntity[]> {
    const facilityAppendixEntityList = await Promise.all(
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
    return facilityAppendixEntityList;
  }
}
