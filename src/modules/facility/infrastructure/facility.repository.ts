import { countColumn } from '../../table-column/infrastructure/column-counts';
import {
  applyColumnFilters,
  withColumnFacets,
} from '../../table-column/infrastructure/column-filters';
import type { FacilityStatisticsCounts } from '../domain/facility-statistics';
import {
  Brackets,
  In,
  DataSource,
  FindOptionsRelations,
  Repository,
} from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FacilityFilterQuery } from '../../../shared/http/dto/query.dto';
import type { FacilitySort, FacilitySortField } from '../domain/facility-sort';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppError } from '../../../shared/http/response.model';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';

const facilitySortExpressions: Record<FacilitySortField, string> = {
  name: 'facility.name',
  pc07RecordCode: 'facility.pc07RecordCode',
  commandCenterCode: 'commandCenter.code',
  ward: 'facility.ward',
  streetName: 'facility.streetName',
  neighborhood: 'facility.neighborhood',
  managementOfficer:
    "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', historyAccountProfile.firstName, historyAccountProfile.lastName)), ''), historyAccount.username)",
  status: 'managementHistory.facilityRecordStatus',
  field: 'field.name',
  industry: 'industry.name',
  createdAt: 'facility.createdAt',
};

type FacilityListOptions = FacilitySort & {
  page: number;
  pageSize: number;
  batchId: string;
  key?: string;
  filters?: FacilityFilterQuery;
};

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

  async findUsage(ids: string[]) {
    if (!ids.length) return [];
    const facilities = await this.find({
      where: { id: In(ids) },
      relations: {
        managementHistoryList: true,
        inspectionList: true,
      },
      relationLoadStrategy: 'query',
    });
    return facilities.map((facility) => ({
      id: facility.id,
      histories: facility.managementHistoryList.length,
      inspections: facility.inspectionList.length,
    }));
  }

  async findAllWithFilters(options: FacilityListOptions) {
    return this.findFacilities(options);
  }

  async findAllByAccount(options: FacilityListOptions & { accountId: string }) {
    return this.findFacilities(options, options.accountId);
  }

  private async findFacilities(
    {
      page,
      pageSize,
      batchId,
      key,
      filters,
      sortBy,
      sortDir,
    }: FacilityListOptions,
    accountId?: string,
  ): Promise<[FacilityEntity[], number]> {
    const queryBuilder = this.createQueryBuilder('facility')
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
      });
    if (accountId !== undefined) {
      queryBuilder.andWhere('historyAccount.id = :accountId', { accountId });
    }
    queryBuilder.andWhere('batch.id = :batchId', { batchId });

    if (key?.trim()) {
      const searchKey = `%${key.trim()}%`;

      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where('facility.name LIKE :searchKey', { searchKey })
            .orWhere('facility.pc07RecordCode LIKE :searchKey', { searchKey })
            .orWhere('commandCenter.code LIKE :searchKey', { searchKey })
            .orWhere('facility.streetName LIKE :searchKey', { searchKey })
            .orWhere('facility.neighborhood LIKE :searchKey', { searchKey })
            .orWhere('facility.ward LIKE :searchKey', { searchKey });
        }),
      );
    }

    if (filters?.status?.length) {
      queryBuilder.andWhere(
        'managementHistory.facilityRecordStatus IN (:...statuses)',
        { statuses: filters.status },
      );
    }

    if (filters?.industry?.length) {
      const industryIds = filters.industry.filter((id) => id !== 'none');
      queryBuilder.andWhere(
        new Brackets((query) => {
          if (industryIds.length)
            query.where('industry.id IN (:...industryIds)', { industryIds });
          if (filters.industry.includes('none'))
            query.orWhere('industry.id IS NULL');
        }),
      );
    }

    if (filters?.ward?.length) {
      const wards = filters.ward.filter((ward) => ward !== 'none');
      queryBuilder.andWhere(
        new Brackets((query) => {
          if (wards.length)
            query.where('facility.ward IN (:...wards)', { wards });
          if (filters.ward.includes('none'))
            query.orWhere("(facility.ward IS NULL OR facility.ward = '')");
        }),
      );
    }

    if (filters?.officer?.length) {
      const officerIds = filters.officer.filter((id) => id !== 'none');
      queryBuilder.andWhere(
        new Brackets((query) => {
          if (officerIds.length)
            query.where('historyAccount.id IN (:...officerIds)', {
              officerIds,
            });
          if (filters.officer.includes('none'))
            query.orWhere('historyAccount.id IS NULL');
        }),
      );
    }

    applyColumnFilters(
      queryBuilder,
      await withColumnFacets(this.manager, ['facility'], filters ?? {}),
    );
    const direction = sortDir === 'desc' ? 'DESC' : 'ASC';
    if (sortBy?.startsWith('column:')) {
      const columnId = sortBy.slice('column:'.length).toLowerCase();
      const value = 'JSON_EXTRACT(facility.customValues, :facilitySortPath)';
      queryBuilder
        .addSelect(
          `CASE WHEN JSON_TYPE(${value}) = 'ARRAY'
            THEN CAST(JSON_QUOTE(JSON_UNQUOTE(${value})) AS JSON)
            ELSE ${value} END`,
          'facility_sort_value',
        )
        .setParameter('facilitySortPath', `$.${JSON.stringify(columnId)}`)
        .orderBy('facility_sort_value', direction);
    } else if (sortBy && Object.hasOwn(facilitySortExpressions, sortBy)) {
      queryBuilder.orderBy(
        facilitySortExpressions[sortBy as FacilitySortField],
        direction,
      );
    } else {
      queryBuilder.orderBy('facility.createdAt', 'DESC');
    }
    queryBuilder.addOrderBy('facility.id', 'ASC');
    if (pageSize !== 0) queryBuilder.skip((page - 1) * pageSize).take(pageSize);
    return queryBuilder.getManyAndCount();
  }

  async getStatisticsRaw(
    batchId: string,
    accountId?: string,
  ): Promise<FacilityStatisticsCounts> {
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

    const [totalFacilities, facilityStatusCounts, facets] = await Promise.all([
      createBaseQuery()
        .select('COUNT(DISTINCT facility.id)', 'total')
        .getRawOne<FacilityStatisticsCounts['totalFacilities']>(),
      createBaseQuery()
        .select('history.facilityRecordStatus', 'facilityRecordStatus')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('history.facilityRecordStatus')
        .getRawMany<FacilityStatisticsCounts['facilityStatusCounts'][number]>(),
      withColumnFacets(this.manager, ['facility'], {}),
    ]);
    const columns = await Promise.all(
      facets.columnFacets.map(({ column }) =>
        countColumn(createBaseQuery(), column),
      ),
    );
    return { totalFacilities, facilityStatusCounts, columns };
  }
}
