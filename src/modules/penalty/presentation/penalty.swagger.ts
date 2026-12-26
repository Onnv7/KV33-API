import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OwnerType } from '../../../shared/domain/enums';
import {
  PaginationResponse,
  ReportLastUpdateResponse,
} from '../../report/presentation/report.response';

class PenaltyFacilityResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() address: string;
  @ApiProperty() ward: string;
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiProperty({ enum: OwnerType, nullable: true }) ownerType: OwnerType | null;
}

class PenaltyFieldsResponse {
  @ApiProperty() shortcomingCount: number;
  @ApiProperty() violationCount: number;
  @ApiProperty({ description: 'Triệu đồng' }) fineMillions: number;
}

class PenaltyResponse extends PenaltyFieldsResponse {
  @ApiProperty() inspectionId: string;
  @ApiProperty({ type: PenaltyFacilityResponse })
  facility: PenaltyFacilityResponse;
  @ApiProperty() officerId: string;
  @ApiProperty() officerName: string;
  @ApiProperty({ format: 'date' }) inspectionReportedOn: string;
  @ApiProperty({ format: 'date' }) penaltyReportedOn: string;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiPropertyOptional({ type: ReportLastUpdateResponse, nullable: true })
  lastUpdate?: ReportLastUpdateResponse | null;
}

export class PenaltyPageResponse extends PaginationResponse {
  @ApiProperty({ type: [PenaltyResponse] }) items: PenaltyResponse[];
}

class PenaltyTotalsResponse extends PenaltyFieldsResponse {
  @ApiProperty() penalties: number;
}

class DayPenaltyResponse extends PenaltyTotalsResponse {
  @ApiProperty({ format: 'date' }) day: string;
}

class OwnerTypePenaltyResponse extends PenaltyTotalsResponse {
  @ApiProperty({ enum: OwnerType, nullable: true }) ownerType: OwnerType | null;
}

class OfficerPenaltyResponse extends PenaltyTotalsResponse {
  @ApiProperty() officerId: string;
  @ApiProperty() officerName: string;
}

export class PenaltySummaryResponse extends PenaltyTotalsResponse {
  @ApiProperty() facilities: number;
  @ApiProperty({ type: [DayPenaltyResponse] }) byDay: DayPenaltyResponse[];
  @ApiProperty({ type: [OwnerTypePenaltyResponse] })
  byOwnerType: OwnerTypePenaltyResponse[];
  @ApiProperty({ type: [OfficerPenaltyResponse] })
  officers: OfficerPenaltyResponse[];
}
