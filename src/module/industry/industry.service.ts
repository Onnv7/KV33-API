import { Get, Injectable } from '@nestjs/common';
import { UpdateIndustryListRequest } from './payload/request.payload';
import {
  GetFieldStatisticResponse,
  GetIndustryByFieldCodeResponse,
  GetIndustryListResponse,
} from './payload/response.payload';
import { IndustryRepository } from '../../repository/industry.repository';
import { FieldRepository } from '../../repository/field.repository';
import { AppError } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';
import { IndustryEntity } from '../../entity/industry.entity';
import {
  AccountIdOptionalQuery,
  BatchIdQuery,
} from '../../common/model/query.model';

@Injectable()
export class IndustryService {
  constructor(
    private readonly industryRepository: IndustryRepository,
    private readonly fieldRepository: FieldRepository,
  ) {}

  async getIndustries(): Promise<GetIndustryListResponse[]> {
    const fieldList = await this.fieldRepository.find({
      where: {
        isDeleted: false,
      },
      relations: {
        industryList: true,
      },
    });
    return GetIndustryListResponse.fromFieldEntityList(fieldList);
  }

  async getIndustryByFieldCode(
    fieldCode: string,
  ): Promise<GetIndustryByFieldCodeResponse> {
    const field = await this.fieldRepository.findOne({
      where: {
        code: fieldCode,
        isDeleted: false,
      },
      relations: {
        industryList: true,
      },
    });
    return GetIndustryByFieldCodeResponse.fromIndustryEntityList(
      field?.industryList || [],
    );
  }

  async getFieldStatistic(
    batchIdQuery: BatchIdQuery,
    accountIdQuery?: AccountIdOptionalQuery,
  ): Promise<GetFieldStatisticResponse[]> {
    const data = await this.industryRepository.getFieldStatistics(
      batchIdQuery.batchId,
      accountIdQuery?.accountId,
    );
    return data;
  }

  async updateIndustryList(fieldId: string, body: UpdateIndustryListRequest) {
    const fieldEntity = await this.fieldRepository.findOne({
      where: {
        id: fieldId,
        isDeleted: false,
      },
      relations: {
        industryList: true,
      },
    });
    if (!fieldEntity) {
      throw new AppError(ErrorResponseData.FIELD_NOT_FOUND);
    }

    fieldEntity.name = body.name;
    fieldEntity.industryList = body.industryList.map(
      (industry) =>
        ({
          ...industry,
          name: industry.name,
          code: industry.code,
        }) as IndustryEntity,
    );

    await this.fieldRepository.save(fieldEntity);
  }
}
