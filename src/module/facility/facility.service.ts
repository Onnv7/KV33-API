import { Injectable } from '@nestjs/common';
import { ExcelProvider } from '../../provider/excel.provider';
import { FacilityRepository } from '../../repository/facility.repository';
import { AccountRepository } from '../../repository/auth.repository';
import { FacilityEntity } from '../../entity/facility.entity';
import { IndustryEntity } from '../../entity/industry.entity';
import { IndustryRepository } from '../../repository/industry.repository';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
  DeleteFacilityListDto,
  UpdateFacilityDto,
} from './payload/facility.request';
import {
  BatchStatus,
  FacilityRecordStatus,
  FacilityClassification,
  Role,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../common/constant/enum.constant';
import { AuthContextProvider } from '../../provider/auth-context.provider';
import { AppError } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';
import {
  CreateFacilityResponse,
  GetAllFacilityListResponse,
  GetFacilityListResponse,
  GetFacilityResponse,
  GetFacilityStatisticsResponse,
  UpdateFacilityResponse,
} from './payload/facility.response';
import { BatchRepository } from '../../repository/batch.repository';
import { FacilityClassificationRepository } from '../../repository/facility-classification.repository';
import {
  BatchIdQuery,
  FacilityFilterQuery,
  KeyQuery,
  PageSizeQuery,
} from '../../common/model/query.model';
import { Like } from 'typeorm/browser/find-options/operator/Like.js';
import { Brackets } from 'typeorm/browser/query-builder/Brackets.js';
import { FindOptionsWhere, In } from 'typeorm';
import { ManagementHistoryRepository } from '../../repository/management-history.repository';

@Injectable()
export class FacilityService {
  constructor(
    private readonly facilityRepository: FacilityRepository,
    private readonly authContextProvider: AuthContextProvider,
    private readonly accountRepository: AccountRepository,
    private readonly industryRepository: IndustryRepository,
    private readonly batchRepository: BatchRepository,
    private readonly facilityClassificationRepository: FacilityClassificationRepository,
    private readonly excelProvider: ExcelProvider,
    private readonly managementHistoryRepository: ManagementHistoryRepository,
  ) {}

  async createFacility(
    body: CreateFacilityRequest,
  ): Promise<CreateFacilityResponse> {
    const accountId = this.authContextProvider.getAuthContext().user?.id;
    const account = await this.accountRepository.findOneBy({ id: accountId });
    const industry = await this.industryRepository.findOne({
      where: { id: body.industryId },
      relations: {
        field: true,
      },
    });
    if (!industry) {
      throw new AppError(ErrorResponseData.INDUSTRY_NOT_FOUND);
    }
    const batch = await this.batchRepository
      .findOne({
        where: { id: body.batchId, status: BatchStatus.OPEN },
      })
      .then((batch) => {
        if (!batch) {
          throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
        }
        return batch;
      });

    const classifications = body.facilityClassificationList;

    if (
      new Set(classifications).size !== classifications.length ||
      (classifications.includes(FacilityClassification.APPENDIX_2_GROUP_1) &&
        classifications.includes(FacilityClassification.APPENDIX_2_GROUP_2))
    ) {
      throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
    }

    const facilityClassificationList =
      await this.facilityClassificationRepository
        .findByNames(body.facilityClassificationList)
        .then((result) => {
          if (!result || result.length === 0 || result.includes(null)) {
            throw new AppError(
              ErrorResponseData.FACILITY_CLASSIFICATION_NOT_FOUND,
            );
          }
          return result;
        });

    const facility = this.facilityRepository.create({
      name: body.name,
      ownerType: body.ownerType,
      pc07RecordCode: body.pc07RecordCode,
      commandCenterCode: body.commandCenterCode,
      streetName: body.streetName,
      neighborhood: body.neighborhood,
      ward: body.ward,
      establishedYear: body.establishedYear,
      fireSafetyApprovalStatus: body.facilityClassificationList.includes(
        FacilityClassification.APPENDIX_3,
      )
        ? body.fireSafetyApprovalStatus
        : null,
      facilityClassifications: facilityClassificationList,
      subjectToInsurance: body.subjectToInsurance,
      facilityScale: {
        numberOfFloors: body.numberOfFloors,
        totalArea: body.totalArea,
        volume: body.volume,
      },
      industry: industry,
      managementHistories: [
        {
          facilityRecordStatus: body.facilityRecordStatus,
          account: account,
          batch: batch,
        },
      ],
    });
    return CreateFacilityResponse.fromFacilityEntity(
      await this.facilityRepository.save(facility),
    );
  }
  async getFacilityById(facilityId: string, batchId: string) {
    const facility = await this.facilityRepository.findOne({
      where: {
        id: facilityId,
        managementHistories: {
          batch: {
            id: batchId,
          },
        },
      },
      relations: {
        facilityScale: true,
        managementHistories: {
          batch: true,
          account: {
            profile: true,
          },
        },
        industry: { field: true },
        editedBy: {
          profile: true,
        },
        facilityClassifications: true,
      },
    });
    return GetFacilityResponse.fromFacilityEntity(facility, batchId);
  }

  async updateFacility(
    facilityId: string,
    batchIdQuery: BatchIdQuery,
    body: UpdateFacilityDto,
  ) {
    const facility = await this.facilityRepository.findOne({
      where: {
        id: facilityId,
        isDeleted: false,
        managementHistories: {
          batch: {
            id: batchIdQuery.batchId,
            status: BatchStatus.OPEN,
          },
        },
      },
      relations: {
        managementHistories: {
          batch: true,
        },
        facilityClassifications: true,
      },
    });
    if (!facility) {
      throw new AppError(ErrorResponseData.FACILITY_NOT_FOUND);
    }
    const industry = await this.industryRepository
      .findOne({
        where: { id: body.industryId },
      })
      .then((industry) => {
        return (
          industry ??
          (() => {
            throw new AppError(ErrorResponseData.INDUSTRY_NOT_FOUND);
          })()
        );
      });
    const classifications = await this.facilityClassificationRepository
      .find({
        where: {
          name: In(body.facilityClassificationList),
        },
      })
      .then((classifications) => {
        if (!classifications || classifications.length === 0) {
          throw new AppError(ErrorResponseData.USER_NOT_FOUND);
        }
        return classifications;
      });
    facility.industry = industry;
    facility.name = body.name;
    facility.managementHistories.find(
      (history) => history.batch.id === batchIdQuery.batchId,
    ).facilityRecordStatus = body.facilityRecordStatus;
    facility.ownerType = body.ownerType;
    facility.pc07RecordCode = body.pc07RecordCode;
    facility.commandCenterCode = body.commandCenterCode;
    facility.streetName = body.streetName;
    facility.neighborhood = body.neighborhood;
    facility.ward = body.ward;
    facility.establishedYear = body.establishedYear;
    facility.fireSafetyApprovalStatus = body.fireSafetyApprovalStatus;
    facility.facilityClassifications = classifications;
    facility.subjectToInsurance = body.subjectToInsurance;
    facility.facilityScale = {
      ...facility.facilityScale,
      numberOfFloors: body.numberOfFloors,
      totalArea: body.totalArea,
      volume: body.volume,
    };
    await this.facilityRepository.save(facility);
  }
  async createFacilityList(body: CreateFacilityListRequest): Promise<void> {
    const batch = await this.batchRepository
      .findOne({
        where: { id: body.batchId, status: BatchStatus.OPEN },
      })
      .then((batch) => {
        if (!batch) {
          throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
        }
        return batch;
      });

    const accountId = this.authContextProvider.getAuthContext().user?.id;
    const account = await this.accountRepository.findOneBy({ id: accountId });
    let facilityList = [];
    for (const facilityData of body.facilities) {
      const industry = await this.industryRepository.findOne({
        where: { id: facilityData.industryId },
        relations: {
          field: true,
        },
      });
      if (!industry) {
        throw new AppError(ErrorResponseData.INDUSTRY_NOT_FOUND);
      }

      const classifications = facilityData.facilityClassificationList;

      if (
        new Set(classifications).size !== classifications.length ||
        (classifications.includes(FacilityClassification.APPENDIX_2_GROUP_1) &&
          classifications.includes(FacilityClassification.APPENDIX_2_GROUP_2))
      ) {
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      }

      const facilityClassificationList =
        await this.facilityClassificationRepository
          .findByNames(facilityData.facilityClassificationList)
          .then((result) => {
            if (!result || result.length === 0 || result.includes(null)) {
              throw new AppError(
                ErrorResponseData.FACILITY_CLASSIFICATION_NOT_FOUND,
              );
            }
            return result;
          });

      const facility = this.facilityRepository.create({
        name: facilityData.name,
        ownerType: facilityData.ownerType,
        pc07RecordCode: facilityData.pc07RecordCode,
        commandCenterCode: facilityData.commandCenterCode,
        streetName: facilityData.streetName,
        neighborhood: facilityData.neighborhood,
        ward: facilityData.ward,
        establishedYear: facilityData.establishedYear,
        fireSafetyApprovalStatus:
          facilityData.facilityClassificationList.includes(
            FacilityClassification.APPENDIX_3,
          )
            ? facilityData.fireSafetyApprovalStatus
            : null,
        facilityClassifications: facilityClassificationList,
        subjectToInsurance: facilityData.subjectToInsurance,
        facilityScale: {
          numberOfFloors: facilityData.numberOfFloors,
          totalArea: facilityData.totalArea,
          volume: facilityData.volume,
        },
        industry: industry,
        managementHistories: [
          {
            facilityRecordStatus: facilityData.facilityRecordStatus,
            account: account,
            batch: batch,
          },
        ],
      });
      facilityList.push(facility);
    }
    await this.facilityRepository.save(facilityList);
  }

  async getAllFacilityList(
    pageSizeQuery: PageSizeQuery,
    batchIdQuery: BatchIdQuery,
    keyQuery: KeyQuery,
    facilityFilterQuery: FacilityFilterQuery,
  ): Promise<GetAllFacilityListResponse> {
    const { page, pageSize } = pageSizeQuery;

    const [facilities, totalItems] =
      await this.facilityRepository.findAllWithFilters({
        page,
        pageSize,
        batchId: batchIdQuery.batchId,
        key: keyQuery.key,
        filters: facilityFilterQuery,
      });

    return {
      facilityList: GetAllFacilityListResponse.fromFacilityEntityList(
        facilities,
        batchIdQuery.batchId,
      ),
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    };
  }

  async getFacilityList(
    accountId: string,
    pageSizeQuery: PageSizeQuery,
    batchIdQuery: BatchIdQuery,
    keyQuery: KeyQuery,
    facilityFilterQuery: FacilityFilterQuery,
  ): Promise<GetFacilityListResponse> {
    const { page, pageSize } = pageSizeQuery;
    const currentAccount = this.authContextProvider.getAuthContext();
    if (
      !currentAccount.user.roles.includes(Role.ADMIN) &&
      !this.authContextProvider.checkCurrentUser(accountId)
    ) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    }
    const [facilities, totalItems] =
      await this.facilityRepository.findAllByAccount({
        page,
        pageSize,
        batchId: batchIdQuery.batchId,
        accountId,
        key: keyQuery.key,
        filters: facilityFilterQuery,
      });

    const totalPages = Math.ceil(totalItems / pageSize);
    return {
      facilityList: GetFacilityListResponse.fromFacilityEntityList(
        facilities,
        batchIdQuery.batchId,
      ),
      totalItems: totalItems,
      totalPages: totalPages,
    };
  }

  async createFacilityListExcel(buffer: Buffer): Promise<void> {
    const facilityDataList = await this.excelProvider.readDataSheet(buffer);
    await this.facilityRepository.save(facilityDataList);
  }

  async deleteFacility(facilityId: string): Promise<void> {
    const facility = await this.facilityRepository.findOne({
      where: { id: facilityId, isDeleted: false },
      relations: {
        managementHistories: {
          batch: true,
        },
      },
    });
    if (!facility) {
      throw new Error('Facility not found');
    } else if (facility.managementHistories.length > 1) {
      throw new AppError(ErrorResponseData.DELETE_FACILITY_HAS_BATCHES);
    }
    facility.isDeleted = true;
    await this.facilityRepository.save(facility);
  }

  async importFacilityFromPreviousBatch(): Promise<void> {
    const batchEntityList = await this.batchRepository.find({
      order: {
        createdAt: 'DESC',
      },
      relations: {
        managementHistories: {
          facility: {
            facilityClassifications: true,
            industry: true,
            facilityScale: true,
            editedBy: {
              profile: true,
            },
          },
        },
      },
    });

    if (batchEntityList.length <= 1) {
      throw new AppError(ErrorResponseData.NO_PREVIOUS_BATCH);
    }
    const openedBatch = batchEntityList[0];
    const latestClosedFacilityBatch = batchEntityList[1];
    const newFacilityList = [];
    latestClosedFacilityBatch.managementHistories.forEach(async (history) => {
      const { id, ...newFacility } = { ...history, batch: openedBatch };
      if (history.facilityRecordStatus === FacilityRecordStatus.ACTIVE) {
        const savedFacility =
          await this.managementHistoryRepository.save(newFacility);
        newFacilityList.push(savedFacility);
      } else if (history.facilityRecordStatus === FacilityRecordStatus.NEW) {
        const savedFacility = await this.managementHistoryRepository.save({
          ...newFacility,
          facilityRecordStatus: FacilityRecordStatus.ACTIVE,
        });
        newFacilityList.push(savedFacility);
      }
    });
  }

  async deleteFacilityList(body: DeleteFacilityListDto): Promise<void> {
    const idList = body.facilityIdList;
    const batchOpen = await this.batchRepository.findOne({
      where: { status: BatchStatus.OPEN },
    });
    for (const id of idList) {
      const facilityEntity = await this.facilityRepository
        .findOne({
          where: { id, isDeleted: false },
          relations: {
            facilityScale: true,
            facilityClassifications: true,
            managementHistories: {
              batch: true,
            },
          },
        })
        .then((facility) => {
          if (!facility)
            throw new AppError(ErrorResponseData.FACILITY_NOT_FOUND);
          return facility;
        });

      if (
        facilityEntity.managementHistories.length > 1 &&
        facilityEntity.managementHistories.find(
          (history) => history.batch.id === batchOpen.id,
        )
      ) {
        throw new AppError(ErrorResponseData.DELETE_FACILITY_HAS_BATCHES);
      }
      facilityEntity.isDeleted = true;
      await this.facilityRepository.save(facilityEntity);
    }
  }
  async getFacilityStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<GetFacilityStatisticsResponse> {
    // Query chung cho tất cả thống kê
    const createBaseQuery = () => {
      const queryBuilder = this.facilityRepository
        .createQueryBuilder('facility')
        .innerJoin('facility.managementHistories', 'history')
        .innerJoin('history.batch', 'batch')
        .where('facility.isDeleted = :isDeleted', { isDeleted: false })
        .andWhere('batch.id = :batchId', { batchId });

      // Chỉ lọc theo accountId khi có truyền vào
      if (accountId) {
        queryBuilder
          .innerJoin('history.account', 'account')
          .andWhere('account.id = :accountId', { accountId });
      }

      return queryBuilder;
    };

    // Thực hiện các truy vấn song song
    const [
      totalFacilities,
      facilityStatusCounts,
      classificationCounts,
      approvalStatusCounts,
      insuranceCounts,
      ownerTypeCounts,
    ] = await Promise.all([
      // Tổng số cơ sở
      createBaseQuery()
        .select('COUNT(DISTINCT facility.id)', 'total')
        .getRawOne(),

      // Thống kê theo FacilityStatus
      createBaseQuery()
        .select('history.facilityRecordStatus', 'facilityRecordStatus')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('history.facilityRecordStatus')
        .getRawMany(),

      // Thống kê theo FacilityClassification
      createBaseQuery()
        .innerJoin('facility.facilityClassifications', 'classification')
        .select('classification.name', 'classification')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('classification.name')
        .getRawMany(),

      // Thống kê theo FireSafetyApprovalStatus
      createBaseQuery()
        .select('facility.fireSafetyApprovalStatus', 'status')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('facility.fireSafetyApprovalStatus')
        .getRawMany(),

      // Thống kê theo diện bảo hiểm
      createBaseQuery()
        .select('facility.subjectToInsurance', 'subjectToInsurance')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('facility.subjectToInsurance')
        .getRawMany(),

      // Thống kê theo OwnerType
      createBaseQuery()
        .select('facility.ownerType', 'ownerType')
        .addSelect('COUNT(DISTINCT facility.id)', 'count')
        .groupBy('facility.ownerType')
        .getRawMany(),
    ]);
    console.log(
      '🚀 ~ FacilityService ~ getFacilityStatistics ~ ',

      facilityStatusCounts,
      classificationCounts,
      approvalStatusCounts,
      insuranceCounts,
      ownerTypeCounts,
    );
    // Chuyển kết quả truy vấn thành số
    const toNumber = (value: unknown): number => Number(value ?? 0);

    // Thống kê theo trạng thái hồ sơ
    const facilityStatusMap: Record<FacilityRecordStatus, number> = {
      [FacilityRecordStatus.ACTIVE]: 0,
      [FacilityRecordStatus.NEW]: 0,
      [FacilityRecordStatus.ENDED]: 0,
    };

    facilityStatusCounts.forEach(({ facilityRecordStatus, count }) => {
      facilityStatusMap[facilityRecordStatus as FacilityRecordStatus] =
        toNumber(count);
    });

    // Thống kê theo phân loại cơ sở
    const facilityClassificationMap: Record<FacilityClassification, number> = {
      [FacilityClassification.APPENDIX_2_GROUP_1]: 0,
      [FacilityClassification.APPENDIX_2_GROUP_2]: 0,
      [FacilityClassification.APPENDIX_3]: 0,
      [FacilityClassification.APPENDIX_4]: 0,
    };

    classificationCounts.forEach(({ classification, count }) => {
      facilityClassificationMap[classification as FacilityClassification] =
        toNumber(count);
    });

    // Thống kê theo tình trạng thẩm duyệt PCCC
    const fireSafetyApprovalMap: Record<FireSafetyApprovalStatus, number> = {
      [FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED]: 0,
      [FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED]: 0,
      [FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED]: 0,
    };

    approvalStatusCounts.forEach(({ status, count }) => {
      fireSafetyApprovalMap[status as FireSafetyApprovalStatus] =
        toNumber(count);
    });

    // Thống kê theo diện bảo hiểm
    const insuranceMap = {
      subjectToInsurance: 0,
      notSubjectToInsurance: 0,
    };

    insuranceCounts.forEach(({ subjectToInsurance, count }) => {
      const key =
        subjectToInsurance === true ||
        subjectToInsurance === 'true' ||
        subjectToInsurance === 1
          ? 'subjectToInsurance'
          : 'notSubjectToInsurance';

      insuranceMap[key] = toNumber(count);
    });

    // Thống kê theo loại chủ thể
    const ownerTypeMap = {
      individual: 0,
      organization: 0,
    };

    ownerTypeCounts.forEach(({ ownerType, count }) => {
      if (ownerType === OwnerType.INDIVIDUAL) {
        ownerTypeMap.individual = toNumber(count);
      } else if (ownerType === OwnerType.ORGANIZATION) {
        ownerTypeMap.organization = toNumber(count);
      }
    });

    // Ánh xạ vào DTO
    const result: GetFacilityStatisticsResponse = {
      totalFacilities: {
        total: toNumber(totalFacilities.total),
        active: facilityStatusMap[FacilityRecordStatus.ACTIVE],
        new: facilityStatusMap[FacilityRecordStatus.NEW],
        ended: facilityStatusMap[FacilityRecordStatus.ENDED],
      },

      facilityClassificationStatistics: {
        appendix2Group1:
          facilityClassificationMap[FacilityClassification.APPENDIX_2_GROUP_1],
        appendix2Group2:
          facilityClassificationMap[FacilityClassification.APPENDIX_2_GROUP_2],
        appendix3: facilityClassificationMap[FacilityClassification.APPENDIX_3],
        appendix4: facilityClassificationMap[FacilityClassification.APPENDIX_4],
      },

      fireSafetyApprovalStatistics: {
        notSubjectToApproval:
          fireSafetyApprovalMap[FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED],
        approvedAndAccepted:
          fireSafetyApprovalMap[FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED],
        approvedNotAccepted:
          fireSafetyApprovalMap[FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED],
        notApprovedNotAccepted:
          fireSafetyApprovalMap[
            FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED
          ],
      },

      insuranceStatistics: insuranceMap,
      ownerTypeStatistics: ownerTypeMap,
    };

    return result;
  }
}
