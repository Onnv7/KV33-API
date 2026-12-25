import { Injectable } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import {
  BatchStatus,
  FacilityAppendix,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../shared/domain/enums';
import { FacilityAppendixRepository } from './facility-appendix.repository';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';

@Injectable()
export class FacilityExcelReader {
  constructor(
    private readonly industryRepository: IndustryRepository,
    private readonly facilityAppendixRepository: FacilityAppendixRepository,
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

    const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(
      worksheet,
      {
        header: 1,
        defval: null,
      },
    );

    const facilityEntityList: FacilityEntity[] = [];
    const currentAccount = this.authContextProvider.getAuthContext();
    await this.accountRepository.findOne({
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
      facility.managementHistoryList = [
        { ...facilityBatch, batch: batch, facility: facility },
      ];
      for (const [colIndex, col] of row.entries()) {
        if (col === null || col === undefined || String(col).trim() === '') {
          throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
        }
        await this.columns[colIndex]?.(facility, String(col).trim());
      }
      facilityEntityList.push(facility);
    }

    return facilityEntityList;
  }

  private async append(facility: FacilityEntity, name: FacilityAppendix) {
    const appendix = await this.facilityAppendixRepository.findOne({
      where: { name },
    });
    facility.facilityAppendixList = [
      ...(facility.facilityAppendixList || []),
      appendix,
    ];
  }
  private readonly columns: Record<number, ColumnParser> = {
    1: (facility, value) => {
      facility.name = value;
    },
    2: (facility, value) => {
      facility.pc07RecordCode = value;
    },
    3: (facility, value) => {
      facility.commandCenter.code = value;
    },
    6: async (facility, value) => {
      const industryCode = value;
      facility.industry = await this.industryRepository.findOne({
        where: { code: industryCode },
      });
    },
    8: (facility, value) => {
      facility.streetName = value;
    },
    9: (facility, value) => {
      facility.neighborhood = value;
    },
    10: (facility, value) => {
      facility.ward = value;
    },
    11: (facility, value) => {
      if (value === 'Cá nhân') {
        facility.ownerType = OwnerType.INDIVIDUAL;
      } else if (value === 'Tổ chức') {
        facility.ownerType = OwnerType.ORGANIZATION;
      } else {
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      }
    },
    12: (facility, value) => {
      facility.establishedYear = Number(value);
    },
    13: async (facility, value) => {
      let name: FacilityAppendix;
      if (value === 'Nhóm I') {
        name = FacilityAppendix.APPENDIX_2_GROUP_1;
      } else if (value === 'Nhóm II') {
        name = FacilityAppendix.APPENDIX_2_GROUP_2;
      } else {
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      }
      await this.append(facility, name);
    },
    14: async (facility, value) => {
      if (value === 'Không thuộc') return;
      if (value !== 'Thuộc')
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      await this.append(facility, FacilityAppendix.APPENDIX_3);
    },
    15: async (facility, value) => {
      if (value === 'Không thuộc') return;
      if (value !== 'Thuộc')
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      await this.append(facility, FacilityAppendix.APPENDIX_7);
    },
    16: (facility, value) => {
      if (value === 'Đã thẩm duyệt, nghiệm thu') {
        facility.fireSafetyApprovalStatus =
          FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED;
      } else if (value === 'Chưa thẩm duyệt, nghiệm thu') {
        facility.fireSafetyApprovalStatus =
          FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED;
      } else if (value === 'Đã thẩm duyệt, chưa nghiệm thu') {
        facility.fireSafetyApprovalStatus =
          FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED;
      } else {
        throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
      }
    },
    17: scale('numberOfFloors'),
    18: scale('totalArea'),
    19: scale('volume'),
  };
}
type ColumnParser = (
  facility: FacilityEntity,
  value: string,
) => void | Promise<void>;
function scale(key: 'numberOfFloors' | 'totalArea' | 'volume'): ColumnParser {
  return (facility, value) => {
    const number = Number(value);
    if (isNaN(number)) throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
    facility.facilityScale = { ...facility.facilityScale, [key]: number };
  };
}
