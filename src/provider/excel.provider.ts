import { Injectable } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { AppError } from '../common/model/response-api.model';
import { ErrorResponseData } from '../common/constant/response.constant';
import { FacilityEntity } from '../entity/facility.entity';
import { IndustryRepository } from '../repository/industry.repository';
import { BatchRepository } from '../repository/batch.repository';
import {
  BatchStatus,
  FacilityClassification,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../common/constant/enum.constant';
import { FacilityClassificationRepository } from '../repository/facility-classification.repository';
import { AuthContextProvider } from './auth-context.provider';
import { AccountRepository } from '../repository/auth.repository';
import { ManagementHistoryEntity } from '../entity/management-history.entity';

@Injectable()
export class ExcelProvider {
  constructor(
    private readonly industryRepository: IndustryRepository,
    private readonly facilityClassificationRepository: FacilityClassificationRepository,
    private readonly authContextProvider: AuthContextProvider,
    private readonly accountRepository: AccountRepository,
    private readonly batchRepository: BatchRepository,
  ) {}
  async readDataSheet(buffer: Buffer): Promise<FacilityEntity[]> {
    const workbook = XLSX.read(buffer, {
      type: 'buffer',
    });

    const worksheet = workbook.Sheets['Data'];

    if (!worksheet) {
      throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
    }

    const rows = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: null,
    }) as unknown[][];

    const facilityEntityList: FacilityEntity[] = [];
    const currentAccount = this.authContextProvider.getAuthContext();
    const accountEntity = await this.accountRepository.findOne({
      where: { id: currentAccount.user.id },
    });
    const batch = await this.batchRepository.findOne({
      where: { status: BatchStatus.OPEN },
    });
    const facilityBatch = new ManagementHistoryEntity();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      if (
        row[1] === null ||
        row[1] === undefined ||
        String(row[1]).trim() === ''
      ) {
        break;
      }
      const facility: FacilityEntity = new FacilityEntity();
      // const accountFacility: AccountFacilityEntity =
      //   new AccountFacilityEntity();
      // accountFacility.assignedBy = accountEntity;
      facility.managementHistories = [
        { ...facilityBatch, batch: batch, facility: facility },
      ];
      for (const [colIndex, col] of row.entries()) {
        if (col === null || col === undefined || String(col).trim() === '') {
          throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
        }
        switch (colIndex) {
          case 1:
            facility.name = String(col).trim();
            break;
          case 2:
            facility.pc07RecordCode = String(col).trim();
            break;
          case 3:
            facility.commandCenterCode = String(col).trim();
            break;
          case 6:
            const industryCode = String(col).trim();
            facility.industry = await this.industryRepository.findOne({
              where: { code: industryCode },
            });
            break;
          case 8:
            facility.streetName = String(col).trim();
            break;
          case 9:
            facility.neighborhood = String(col).trim();
            break;
          case 10:
            facility.ward = String(col).trim();
            break;
          case 11:
            if (String(col).trim() === 'Cá nhân') {
              facility.ownerType = OwnerType.INDIVIDUAL;
            } else if (String(col).trim() === 'Tổ chức') {
              facility.ownerType = OwnerType.ORGANIZATION;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            break;
          case 12:
            facility.establishedYear = Number(col);
            break;
          case 13:
            let name: FacilityClassification;
            if (String(col).trim() === 'Nhóm I') {
              name = FacilityClassification.APPENDIX_2_GROUP_1;
            } else if (String(col).trim() === 'Nhóm II') {
              name = FacilityClassification.APPENDIX_2_GROUP_2;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            const facilityClassification =
              await this.facilityClassificationRepository.findOne({
                where: { name: name },
              });
            facility.facilityClassifications = [
              ...(facility.facilityClassifications
                ? facility.facilityClassifications
                : []),
              facilityClassification,
            ];
            break;
          case 14:
            if (String(col).trim() === 'Thuộc') {
              const facilityClassification =
                await this.facilityClassificationRepository.findOne({
                  where: { name: FacilityClassification.APPENDIX_3 },
                });
              facility.facilityClassifications = [
                ...(facility.facilityClassifications
                  ? facility.facilityClassifications
                  : []),
                facilityClassification,
              ];
            } else if (String(col).trim() === 'Không thuộc') {
              break;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            break;
          case 15:
            if (String(col).trim() === 'Thuộc') {
              const facilityClassification =
                await this.facilityClassificationRepository.findOne({
                  where: { name: FacilityClassification.APPENDIX_4 },
                });
              facility.facilityClassifications = [
                ...(facility.facilityClassifications
                  ? facility.facilityClassifications
                  : []),
                facilityClassification,
              ];
            } else if (String(col).trim() === 'Không thuộc') {
              break;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            break;
          case 16:
            if (String(col).trim() === 'Đã thẩm duyệt, nghiệm thu') {
              facility.fireSafetyApprovalStatus =
                FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED;
            } else if (String(col).trim() === 'Chưa thẩm duyệt, nghiệm thu') {
              facility.fireSafetyApprovalStatus =
                FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED;
            } else if (
              String(col).trim() === 'Đã thẩm duyệt, chưa nghiệm thu'
            ) {
              facility.fireSafetyApprovalStatus =
                FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            break;
          case 17:
            if (String(col).trim() === 'Thuộc') {
              facility.subjectToInsurance = true;
            } else if (String(col).trim() === 'Không thuộc') {
              facility.subjectToInsurance = false;
            } else {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            break;
          case 18:
            const floorNumber = Number(col);
            if (isNaN(floorNumber)) {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            facility.facilityScale = {
              ...facility.facilityScale,
              numberOfFloors: floorNumber,
            };
            break;
          case 19:
            const totalArea = Number(col);
            if (isNaN(totalArea)) {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            facility.facilityScale = {
              ...facility.facilityScale,
              totalArea: totalArea,
            };
            break;
          case 20:
            const volume = Number(col);
            if (isNaN(volume)) {
              throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
            }
            facility.facilityScale = {
              ...facility.facilityScale,
              volume: volume,
            };
            break;
          default:
            break;
        }
      }
      facilityEntityList.push(facility);
    }

    return facilityEntityList;
  }
}
