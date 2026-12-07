import {
  Brackets,
  DataSource,
  FindOptionsRelations,
  Repository,
} from 'typeorm';
import { FacilityEntity } from '../entity/facility.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FacilityFilterQuery } from '../common/model/query.model';
import { BatchEntity } from '../entity/batch.entity';
import { ErrorResponseData } from '../common/constant/response.constant';
import { AppError } from '../common/model/response-api.model';
import { BatchRepository } from './batch.repository';

@Injectable()
export class FacilityRepository extends Repository<FacilityEntity> {
  constructor(
    @InjectDataSource() private dataSource: DataSource,
    private readonly batchRepository: BatchRepository,
  ) {
    super(FacilityEntity, dataSource.createEntityManager());
  }

  async findOneOrFailByIdWithOpenedBatch(
    facilityId: string,
    isDeleted: boolean = false,
    relations?: FindOptionsRelations<FacilityEntity>,
  ): Promise<FacilityEntity> {
    const batch = await this.batchRepository.findOpenBatchOrFail();

    const mergedRelations: FindOptionsRelations<FacilityEntity> = {
      ...relations,
    };

    const facility = await this.findOneOrFail({
      where: {
        id: facilityId,
        isDeleted,
        managementHistoryList: {
          batch: {
            id: batch.id,
          },
        },
      },
      relations: mergedRelations,
    });

    if (!facility) {
      throw new AppError(ErrorResponseData.FACILITY_NOT_FOUND);
    }

    return facility;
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
      .leftJoinAndSelect('facility.facilityAppendixList', 'facilityAppendix')
      .leftJoinAndSelect('facility.commandCenter', 'commandCenter')
      .leftJoinAndSelect('facility.industry', 'industry')
      .leftJoinAndSelect('industry.field', 'field')
      .leftJoinAndSelect('facility.editedBy', 'editedBy')
      .leftJoinAndSelect('editedBy.profile', 'editedByProfile')
      .leftJoinAndSelect('facility.managementHistoryList', 'managementHistory')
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
            .orWhere('facility.pc07RecordCode LIKE :searchKey', { searchKey })
            .orWhere('commandCenter.code LIKE :searchKey', { searchKey });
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
    if (filters?.facilityAppendixList?.length) {
      queryBuilder.andWhere('facilityAppendix.name IN (:...appendixList)', {
        appendixList: filters.facilityAppendixList,
      });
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
      .leftJoinAndSelect('facility.facilityAppendixList', 'facilityAppendix')
      .leftJoinAndSelect('facility.commandCenter', 'commandCenter')
      .leftJoinAndSelect('facility.industry', 'industry')
      .leftJoinAndSelect('industry.field', 'field')
      .leftJoinAndSelect('facility.editedBy', 'editedBy')
      .leftJoinAndSelect('editedBy.profile', 'editedByProfile')
      .leftJoinAndSelect('facility.managementHistoryList', 'managementHistory')
      .leftJoinAndSelect('managementHistory.batch', 'batch')
      .leftJoinAndSelect('managementHistory.account', 'historyAccount')
      .leftJoinAndSelect('historyAccount.profile', 'historyAccountProfile')
      .where('facility.isDeleted = :isDeleted', {
        isDeleted: false,
      })
      .andWhere('historyAccount.id = :accountId', { accountId })
      .andWhere('batch.id = :batchId', { batchId });

    if (key?.trim()) {
      const searchKey = `%${key.trim()}%`;

      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where('facility.name LIKE :searchKey', { searchKey })
            .orWhere('facility.pc07RecordCode LIKE :searchKey', { searchKey })
            .orWhere('commandCenter.code LIKE :searchKey', { searchKey });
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
    if (filters?.facilityAppendixList?.length) {
      queryBuilder.andWhere('facilityAppendix.name IN (:...appendixList)', {
        appendixList: filters.facilityAppendixList,
      });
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

  async getStatisticsRaw(batchId: string, accountId?: string): Promise<any> {
    const createBaseQuery = () => {
      const queryBuilder = this.createQueryBuilder('facility')
        .innerJoin('facility.managementHistoryList', 'history')
        .innerJoin('history.batch', 'batch')
        .where('facility.isDeleted = :isDeleted', { isDeleted: false })
        .andWhere('batch.id = :batchId', { batchId });

      if (accountId) {
        queryBuilder
          .innerJoin('history.account', 'account')
          .andWhere('account.id = :accountId', { accountId });
      }

      return queryBuilder;
    };

    const [
      totalFacilities,
      facilityStatusCounts,
      appendixCounts,
      approvalStatusCounts,
      ownerTypeCounts,
    ] = await Promise.all([
      createBaseQuery()
        .select('COUNT(DISTINCT facility.id)', 'total')
        .getRawOne(),

      createBaseQuery()
        .select('history.facilityRecordStatus', 'facilityRecordStatus')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('history.facilityRecordStatus')
        .getRawMany(),

      createBaseQuery()
        .innerJoin('facility.facilityAppendixList', 'appendix')
        .select('appendix.name', 'appendix')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('appendix.name')
        .getRawMany(),

      createBaseQuery()
        .select('facility.fireSafetyApprovalStatus', 'status')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('facility.fireSafetyApprovalStatus')
        .getRawMany(),

      createBaseQuery()
        .select('facility.ownerType', 'ownerType')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('facility.ownerType')
        .getRawMany(),
    ]);

    return {
      totalFacilities,
      facilityStatusCounts,
      appendixCounts,
      approvalStatusCounts,
      ownerTypeCounts,
    };
  }
}
