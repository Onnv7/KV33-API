import { Repository } from 'typeorm';
import { AppendixEntity } from '../entity/appendix.entity';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm/browser';
import { FacilityAppendix } from '../common/constant/enum.constant';
import { InjectDataSource } from '@nestjs/typeorm';
import { ErrorResponseData } from '../common/constant/response.constant';
import { AppError } from '../common/model/response-api.model';

@Injectable()
export class FacilityAppendixRepository extends Repository<AppendixEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(AppendixEntity, dataSource.createEntityManager());
  }

  async findByNamesOrFail(
    names: FacilityAppendix[],
  ): Promise<AppendixEntity[]> {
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
    if (
      !facilityAppendixEntityList ||
      facilityAppendixEntityList.length === 0 ||
      facilityAppendixEntityList.includes(null)
    ) {
      throw new AppError(ErrorResponseData.APPENDIX_FACILITY_NOT_FOUND);
    }
    return facilityAppendixEntityList;
  }
}
