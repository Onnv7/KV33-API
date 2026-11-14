import { Brackets, DataSource, Repository } from 'typeorm';
import { FacilityEntity } from '../entity/facility.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FacilityFilterQuery } from '../common/model/query.model';

@Injectable()
export class FacilityRepository extends Repository<FacilityEntity> {
  constructor(@InjectDataSource() private dataSource: DataSource) {
    super(FacilityEntity, dataSource.createEntityManager());
  }

  async findAllWithFilters({
    page,
    pageSize,
    batchId,
    key,
    filters,
  }: {
    page: number;
    pageSize: number;
    batchId: string;
    key?: string;
    filters?: FacilityFilterQuery;
  }): Promise<[FacilityEntity[], number]> {
    const queryBuilder = this.createQueryBuilder('facility')
      .leftJoinAndSelect('facility.facilityScale', 'facilityScale')
      .leftJoinAndSelect(
        'facility.facilityClassifications',
        'facilityClassification',
      )
      .leftJoinAndSelect('facility.industry', 'industry')
      .leftJoinAndSelect('industry.field', 'field')
      .leftJoinAndSelect('facility.editedBy', 'editedBy')
      .leftJoinAndSelect('editedBy.profile', 'editedByProfile')
      .leftJoinAndSelect('facility.managementHistories', 'managementHistory')
      .leftJoinAndSelect('managementHistory.batch', 'batch')
      .leftJoinAndSelect('managementHistory.account', 'historyAccount')
      .leftJoinAndSelect('historyAccount.profile', 'historyAccountProfile')
      .where('facility.isDeleted = :isDeleted', {
        isDeleted: false,
      })
      .andWhere('batch.id = :batchId', { batchId });

    // Tìm kiếm theo tên cơ sở, mã PC07 hoặc mã Trung tâm chỉ huy.
    if (key?.trim()) {
      const searchKey = `%${key.trim()}%`;

      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where('facility.name LIKE :searchKey', { searchKey })
            .orWhere('facility.pc07RecordCode LIKE :searchKey', {
              searchKey,
            })
            .orWhere('facility.commandCenterCode LIKE :searchKey', {
              searchKey,
            });
        }),
      );
    }

    if (filters?.status?.length) {
      queryBuilder.andWhere(
        'managementHistory.facilityRecordStatus IN (:...statuses)',
        { statuses: filters.status },
      );
    }

    if (filters?.ownerType?.length) {
      queryBuilder.andWhere('facility.ownerType IN (:...ownerTypes)', {
        ownerTypes: filters.ownerType,
      });
    }

    if (filters?.fireSafetyApprovalStatus?.length) {
      queryBuilder.andWhere(
        'facility.fireSafetyApprovalStatus IN (:...approvalStatuses)',
        { approvalStatuses: filters.fireSafetyApprovalStatus },
      );
    }
    if (filters?.facilityClassifications?.length) {
      queryBuilder.andWhere(
        'facilityClassification.name IN (:...classifications)',
        {
          classifications: filters.facilityClassifications,
        },
      );
    }
    if (filters?.subjectToInsurance?.length) {
      queryBuilder.andWhere(
        'facility.subjectToInsurance IN (:...insuranceValues)',
        { insuranceValues: filters.subjectToInsurance },
      );
    }

    if (filters?.industry?.length) {
      queryBuilder.andWhere('industry.id IN (:...industryIds)', {
        industryIds: filters.industry,
      });
    }

    return queryBuilder
      .orderBy('facility.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
  }

  async findAllByAccount({
    page,
    pageSize,
    batchId,
    accountId,
    key,
    filters,
  }: {
    page: number;
    pageSize: number;
    batchId: string;
    accountId: string;
    key?: string;
    filters?: FacilityFilterQuery;
  }): Promise<[FacilityEntity[], number]> {
    const queryBuilder = this.createQueryBuilder('facility')
      .leftJoinAndSelect('facility.facilityScale', 'facilityScale')
      .leftJoinAndSelect(
        'facility.facilityClassifications',
        'facilityClassification',
      )
      .leftJoinAndSelect('facility.industry', 'industry')
      .leftJoinAndSelect('industry.field', 'field')
      .leftJoinAndSelect('facility.editedBy', 'editedBy')
      .leftJoinAndSelect('editedBy.profile', 'editedByProfile')
      .leftJoinAndSelect('facility.managementHistories', 'managementHistory')
      .leftJoinAndSelect('managementHistory.batch', 'batch')
      .leftJoinAndSelect('managementHistory.account', 'historyAccount')
      .leftJoinAndSelect('historyAccount.profile', 'historyAccountProfile')
      .where('facility.isDeleted = :isDeleted', {
        isDeleted: false,
      })
      .andWhere('historyAccount.id = :accountId', { accountId })
      .andWhere('batch.id = :batchId', { batchId });

    // Tìm kiếm theo tên cơ sở, mã PC07 hoặc mã Trung tâm chỉ huy.
    if (key?.trim()) {
      const searchKey = `%${key.trim()}%`;

      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where('facility.name LIKE :searchKey', { searchKey })
            .orWhere('facility.pc07RecordCode LIKE :searchKey', {
              searchKey,
            })
            .orWhere('facility.commandCenterCode LIKE :searchKey', {
              searchKey,
            });
        }),
      );
    }

    if (filters?.status?.length) {
      queryBuilder.andWhere(
        'managementHistory.facilityRecordStatus IN (:...statuses)',
        { statuses: filters.status },
      );
    }

    if (filters?.ownerType?.length) {
      queryBuilder.andWhere('facility.ownerType IN (:...ownerTypes)', {
        ownerTypes: filters.ownerType,
      });
    }

    if (filters?.fireSafetyApprovalStatus?.length) {
      queryBuilder.andWhere(
        'facility.fireSafetyApprovalStatus IN (:...approvalStatuses)',
        { approvalStatuses: filters.fireSafetyApprovalStatus },
      );
    }
    if (filters?.facilityClassifications?.length) {
      queryBuilder.andWhere(
        'facilityClassification.name IN (:...classifications)',
        {
          classifications: filters.facilityClassifications,
        },
      );
    }
    if (filters?.subjectToInsurance?.length) {
      queryBuilder.andWhere(
        'facility.subjectToInsurance IN (:...insuranceValues)',
        { insuranceValues: filters.subjectToInsurance },
      );
    }

    if (filters?.industry?.length) {
      queryBuilder.andWhere('industry.id IN (:...industryIds)', {
        industryIds: filters.industry,
      });
    }

    return queryBuilder
      .orderBy('facility.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
  }
}
