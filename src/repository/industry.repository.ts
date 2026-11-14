import { Repository, DataSource } from 'typeorm';
import { IndustryEntity } from '../entity/industry.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { GetFieldStatisticResponse } from '../module/industry/payload/response.payload';
import { FacilityClassification } from '../common/constant/enum.constant';

@Injectable()
export class IndustryRepository extends Repository<IndustryEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(IndustryEntity, dataSource.createEntityManager());
  }

  async getFieldStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<GetFieldStatisticResponse[]> {
    const query = this.createQueryBuilder('industry')
      .leftJoin('industry.field', 'field')
      .leftJoin(
        'industry.facilities',
        'facility',
        'facility.isDeleted = :isDeleted',
        { isDeleted: false },
      )
      .leftJoin(
        'facility.managementHistories',
        'managementHistory',
        `managementHistory.batch = :batchId
        ${accountId ? 'AND managementHistory.account = :accountId' : ''}`,
        {
          batchId,
          ...(accountId ? { accountId } : {}),
        },
      )
      .leftJoin('facility.facilityClassifications', 'facilityClassification')
      .select('field.id', 'fieldId')
      .addSelect('field.name', 'fieldName')
      .addSelect('industry.id', 'industryId')
      .addSelect('industry.name', 'industryName')

      // Tổng số cơ sở
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        THEN facility.id
      END)`,
        'quantity',
      )

      // Phụ lục II - Nhóm 1
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        AND facilityClassification.name = :appendix2Group1
        THEN facility.id
      END)`,
        'appendix2Group1Count',
      )

      // Phụ lục II - Nhóm 2
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        AND facilityClassification.name = :appendix2Group2
        THEN facility.id
      END)`,
        'appendix2Group2Count',
      )
      .setParameters({
        appendix2Group1: FacilityClassification.APPENDIX_2_GROUP_1,
        appendix2Group2: FacilityClassification.APPENDIX_2_GROUP_2,
      })
      .where('industry.isDeleted = :industryDeleted', {
        industryDeleted: false,
      })
      .groupBy('field.id')
      .addGroupBy('field.name')
      .addGroupBy('industry.id')
      .addGroupBy('industry.name')
      .orderBy('field.name', 'ASC')
      .addOrderBy('industry.name', 'ASC');

    const result = await query.getRawMany();

    const fieldMap = new Map<string, GetFieldStatisticResponse>();

    for (const item of result) {
      if (!fieldMap.has(item.fieldId)) {
        fieldMap.set(item.fieldId, {
          id: item.fieldId,
          name: item.fieldName,
          quantity: 0,
          industryList: [],
        });
      }

      const field = fieldMap.get(item.fieldId)!;

      const quantity = Number(item.quantity);
      const appendix2Group1Count = Number(item.appendix2Group1Count);
      const appendix2Group2Count = Number(item.appendix2Group2Count);

      field.quantity += quantity;

      field.industryList.push({
        id: item.industryId,
        name: item.industryName,
        quantity,
        appendix2Group1Count,
        appendix2Group2Count,
      });
    }

    return Array.from(fieldMap.values());
  }
}
