import { Injectable } from '@nestjs/common';
import { UpdateIndustryListRequest } from '../presentation/industry.request';
import {
  GetFieldStatisticResponse,
  GetIndustryByFieldCodeResponse,
  GetIndustryListResponse,
} from '../presentation/industry.response';
import { IndustryRepository } from '../infrastructure/industry.repository';
import { FieldRepository } from '../infrastructure/field.repository';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { IndustryEntity } from '../../../database/entities/industry.entity';
import { AccountIdQuery, BatchIdQuery } from '../../../shared/http/dto/query.dto';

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
    accountIdQuery?: AccountIdQuery,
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
