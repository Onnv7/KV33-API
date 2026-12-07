import { Injectable } from '@nestjs/common';
import {
  CreateInspectionReportRequest,
  CreateInspectionScheduleRequest,
  CancelInspectionRequest as DeleteInspectionRequest,
} from './payload/request.payload';
import { AccountRepository } from '../../repository/auth.repository';
import {
  AccountStatus,
  FacilityStatus,
  InspectionStatus,
} from '../../common/constant/enum.constant';
import { AppError } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';
import { FacilityRepository } from '../../repository/facility.repository';
import { InspectionRepository } from '../../repository/inspection.repository';
import { BatchRepository } from '../../repository/batch.repository';
import {
  PageSizeQuery,
  DateRangeQuery,
  InspectionStatusQuery,
  KeyQuery,
  AccountIdQuery,
} from '../../common/model/query.model';
import {
  GetInspectionScheduleList,
  InspectionScheduleItem,
} from './payload/response.payload';
import { AuthService } from '../auth/auth.service';
import { AuthContextProvider } from '../../provider/auth-context.provider';
import { InspectionReportEntity } from '../../entity/inspection-report.entity';
import { InspectionReportRepository } from '../../repository/inspection-report.repository';

@Injectable()
export class InspectionService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly facilityRepository: FacilityRepository,
    private readonly inspectionRepository: InspectionRepository,
    private readonly batchRepository: BatchRepository,
    private readonly authContextProvider: AuthContextProvider,
    private readonly inspectionReportRepository: InspectionReportRepository,
  ) {}

  async createInspectionReport(body: CreateInspectionReportRequest) {
    this.authContextProvider.checkCurrentUser(body.accountId);
    const accountEntity = await this.accountRepository.findActiveAccountOrFail(
      body.accountId,
    );
    let inspectionEntity = await this.inspectionRepository.findOne({
      where: { id: body.inspectionId },
    });
    const reportEntity: InspectionReportEntity =
      this.inspectionReportRepository.create({
        hasInsurance: body.hasInsurance,
        facilityStatus: body.facilityStatus,
        guidelineCount: body.guidelineCount,
        note: body.note,
        inspection: inspectionEntity,
      });
    inspectionEntity.report = reportEntity;
    await this.inspectionRepository.save(inspectionEntity);
  }

  async getInspectionScheduleListByAccount(
    pageSizeQuery: PageSizeQuery,
    keyQuery: KeyQuery,
    dateRangeQuery: DateRangeQuery,
    inspectionStatusQuery: InspectionStatusQuery,
    accountId: string,
  ): Promise<GetInspectionScheduleList> {
    this.authContextProvider.checkCurrentUser(accountId);

    const data = await this.getInspectionScheduleList(
      pageSizeQuery,
      keyQuery,
      dateRangeQuery,
      inspectionStatusQuery,
      { accountId },
    );
    return data;
  }

  async getInspectionScheduleList(
    pageSizeQuery: PageSizeQuery,
    keyQuery: KeyQuery,
    dateRangeQuery: DateRangeQuery,
    inspectionStatusQuery: InspectionStatusQuery,
    accountQuery: AccountIdQuery,
  ): Promise<GetInspectionScheduleList> {
    const [inspectionList, totalCount] =
      await this.inspectionRepository.getInspectionScheduleList(
        pageSizeQuery.page,
        pageSizeQuery.pageSize,
        accountQuery.accountId,
        keyQuery.key,
        dateRangeQuery.from,
        dateRangeQuery.to,
        inspectionStatusQuery.statusList,
      );
    const data: GetInspectionScheduleList = {
      totalItems: totalCount,
      totalPages: Math.ceil(totalCount / pageSizeQuery.pageSize),
      facilityList:
        InspectionScheduleItem.fromInspectionEntityList(inspectionList),
    };
    return data;
  }

  async registerInspectionSchedule(body: CreateInspectionScheduleRequest) {
    const accountEntity = await this.accountRepository.findActiveAccountOrFail(
      body.accountId,
    );
    const inspectionType = body.type;
    const inspectionList = await Promise.all(
      body.inspectionRegisterList.map(async (inspection) => {
        const facility =
          await this.facilityRepository.findOneOrFailByIdWithOpenedBatch(
            inspection.facilityId,
          );

        return await this.inspectionRepository.create({
          account: accountEntity,
          facility: facility,
          type: inspectionType,
          inspectionRescheduleList: [{ date: inspection.date }],
        });
      }),
    );

    await this.inspectionRepository.save(inspectionList, {});
  }

  async deleteInspection(inspectionId: string) {
    const accountId = this.authContextProvider.getAuthContext().user.id;
    const accountEntity =
      await this.accountRepository.findActiveAccountOrFail(accountId);

    const inspection =
      await this.inspectionRepository.findInspectionOrFail(inspectionId);

    if (accountEntity.id === inspection.account.id) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    }
    if (!inspection.report && !inspection.penaltyList) {
      await this.inspectionReportRepository.delete(inspection);
    } else {
      throw new AppError(ErrorResponseData.CANT_DELETE);
    }
  }
}
