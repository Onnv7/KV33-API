import type { CustomValueChanges } from '../../table-column/domain/table-column';
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Allow,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateBy,
  ValidateIf,
  isUUID,
} from 'class-validator';
import { SavePenaltyRequest } from '../../penalty/presentation/save-penalty.request';
import {
  pendingStatuses,
  scheduleStates,
  type PendingStatus,
  type ScheduleState,
} from '../application/report-port';
import { yesNoValues, type YesNo } from '../application/facets';
import { FacetFilterRequest, MultiChoice, MultiValue } from './facet.request';

class OfficerFilterRequest {
  @MultiValue('Lặp lại để chọn nhiều cán bộ')
  officerId?: string[];
}

export class ReportPageRequest extends OfficerFilterRequest {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Allow()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN,
  )
  page = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @Allow()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN,
  )
  pageSize = 10;

  @ApiPropertyOptional({ maxLength: 200 })
  @Allow()
  keyword?: string;
}

export class FacetedPageRequest extends IntersectionType(
  ReportPageRequest,
  FacetFilterRequest,
) {}

export class PendingReportRequest extends FacetedPageRequest {
  @ApiPropertyOptional({
    format: 'date',
    description: 'First scheduled day, inclusive. Requires to.',
  })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Last scheduled day, inclusive. Requires from.',
  })
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional({ enum: scheduleStates, default: 'pending' })
  @IsOptional()
  @IsIn(scheduleStates)
  state?: ScheduleState;

  @MultiChoice(pendingStatuses, 'postponed = đã dời, overdue = quá hạn')
  pendingStatus?: PendingStatus[];
}

export class ReportListRequest extends FacetedPageRequest {
  @ApiPropertyOptional({ description: 'A report column id or column:<uuid>' })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @ValidateBy({
    name: 'isReportSortField',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        ([
          'facility',
          'officer',
          'type',
          'report-dates',
          'penalty',
          'postponed',
          'status',
        ].includes(value) ||
          (/^column:[\da-f-]{36}$/i.test(value) && isUUID(value.slice(7)))),
    },
  })
  sortBy?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsIn(['asc', 'desc'])
  sortDir?: 'asc' | 'desc';

  @MultiValue('Contains filter: column id, colon, text value', 255)
  text?: string[];

  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  to?: string;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  onlyLate?: boolean;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  withoutPenalty?: boolean;

  @MultiChoice(yesNoValues, 'Có xử phạt') penalty?: YesNo[];
  @MultiChoice(yesNoValues, 'Có dời lịch') postponed?: YesNo[];
  @MultiValue('Mã trạng thái cơ sở; none = chưa có')
  facilityStatus?: string[];
}

export class ReportSummaryRequest extends IntersectionType(
  OfficerFilterRequest,
  FacetFilterRequest,
) {
  @ApiProperty({ format: 'date' })
  @Allow()
  from: string;

  @ApiProperty({ format: 'date' })
  @Allow()
  to: string;
}

export class SaveReportRequest {
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsString()
  facilityStatus?: string;

  @ApiProperty()
  @IsBoolean()
  insuranceRequired: boolean;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  @ApiPropertyOptional({ type: SavePenaltyRequest })
  @Allow()
  penalty?: SavePenaltyRequest;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}

export class SetWindowRequest {
  @ApiProperty({ example: '05:00' })
  @IsString()
  openTime: string;

  @ApiProperty({ example: '18:30' })
  @IsString()
  lockTime: string;
}

export class SetManualWindowRequest {
  @ApiProperty()
  @IsBoolean()
  isOpen: boolean;
}
