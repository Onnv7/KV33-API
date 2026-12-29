import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import { Injectable } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { FacilityError } from '../domain/facility-error';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { BatchStatus } from '../../../shared/domain/enums';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';

@Injectable()
export class FacilityExcelReader {
  constructor(
    private readonly industryRepository: IndustryRepository,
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

    const headers = rows[0] ?? [];
    const groupHeaders = ['Ph? l?c II - Nh?m 1', 'Ph? l?c II - Nh?m 2'];
    const groupIndexes = groupHeaders.map((header) =>
      headers.findIndex((value) => String(value ?? '').trim() === header),
    );
    const appendix2 = groupIndexes.some((index) => index >= 0)
      ? (
          await visibleColumns(this.industryRepository.manager, 'facility')
        ).find(({ role }) => role === 'appendix2')
      : undefined;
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

      if (row.every((value) => value == null || String(value).trim() === ''))
        continue;
      const facility: FacilityEntity = new FacilityEntity();
      facility.managementHistoryList = [
        { ...facilityBatch, batch: batch, facility: facility },
      ];
      for (const [colIndex, col] of row.entries()) {
        if (!this.columns[colIndex]) continue;
        if (col === null || col === undefined || String(col).trim() === '') {
          continue;
        }
        await this.columns[colIndex]?.(facility, String(col).trim());
      }
      if (appendix2) {
        const selected = groupIndexes.flatMap((index, group) => {
          const value = index >= 0 ? row[index] : null;
          return value != null &&
            !['', '0', 'false', 'kh?ng'].includes(
              String(value).trim().toLowerCase(),
            )
            ? [`APPENDIX_2_GROUP_${group + 1}`]
            : [];
        });
        if (selected.length > 1) throw new FacilityError('invalid-data');
        if (selected.length)
          facility.customValues = { [appendix2.id]: selected[0] };
      }
      facilityEntityList.push(facility);
    }

    return facilityEntityList;
  }

  private readonly columns: Record<number, ColumnParser> = {
    1: (facility, value) => {
      facility.name = value;
    },
    2: (facility, value) => {
      facility.pc07RecordCode = value;
    },
    3: (facility, value) => {
      facility.commandCenter = {
        code: value,
      } as FacilityEntity['commandCenter'];
    },
    6: async (facility, value) => {
      const industryCode = value;
      facility.industry = await this.industryRepository.findOne({
        where: { code: industryCode },
      });
      if (!facility.industry) throw new FacilityError('industry-not-found');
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
  };
}
type ColumnParser = (
  facility: FacilityEntity,
  value: string,
) => void | Promise<void>;
