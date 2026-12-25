import { Repository, DataSource } from 'typeorm';
import { IndustryEntity } from '../../../database/entities/industry.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FieldStatistic } from '../application/industry-port';
import { FacilityAppendix } from '../../../shared/domain/enums';

@Injectable()
export class IndustryRepository extends Repository<IndustryEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(IndustryEntity, dataSource.createEntityManager());
  }

  async getFieldStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<FieldStatistic[]> {
    const query = this.createQueryBuilder('industry')
      .leftJoin('industry.field', 'field')
      .leftJoin(
        'industry.facilityList',
        'facility',
        'facility.isDeleted = :isDeleted',
        { isDeleted: false },
      )
      .leftJoin(
        'facility.managementHistoryList',
        'managementHistory',
        `managementHistory.batch = :batchId
        ${accountId ? 'AND managementHistory.account = :accountId' : ''}`,
        {
          batchId,
          ...(accountId ? { accountId } : {}),
        },
      )
      .leftJoin('facility.facilityAppendixList', 'facilityAppendix')
      .select('field.id', 'fieldId')
      .addSelect('field.name', 'fieldName')
      .addSelect('industry.id', 'industryId')
      .addSelect('industry.name', 'industryName')

      // Total facilities
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        THEN facility.id
      END)`,
        'quantity',
      )

      // Appendix II - Group 1
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        AND facilityAppendix.name = :appendix2Group1
        THEN facility.id
      END)`,
        'appendix2Group1Count',
      )

      // Appendix II - Group 2
      .addSelect(
        `COUNT(DISTINCT CASE
        WHEN managementHistory.id IS NOT NULL
        AND facilityAppendix.name = :appendix2Group2
        THEN facility.id
      END)`,
        'appendix2Group2Count',
      )
      .setParameters({
        appendix2Group1: FacilityAppendix.APPENDIX_2_GROUP_1,
        appendix2Group2: FacilityAppendix.APPENDIX_2_GROUP_2,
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

    const result = await query.getRawMany<{
      fieldId: string;
      fieldName: string;
      industryId: string;
      industryName: string;
      quantity: string;
      appendix2Group1Count: string;
      appendix2Group2Count: string;
    }>();

    const fieldMap = new Map<string, FieldStatistic>();

    for (const item of result) {
      if (!fieldMap.has(item.fieldId)) {
        fieldMap.set(item.fieldId, {
          id: item.fieldId,
          name: item.fieldName,
          quantity: 0,
          industryList: [],
        });
      }

      const field = fieldMap.get(item.fieldId);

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
