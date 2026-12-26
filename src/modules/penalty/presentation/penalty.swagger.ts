import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  FacilityAppendix,
  FacilityStatus,
  OwnerType,
} from '../../../shared/domain/enums';
import {
  columnTypes,
  type ColumnType,
} from '../../table-column/domain/table-column';
import type { SumColumn } from '../application/penalty-port';
import type { ColumnFacetRows, Facets } from '../../report/application/facets';
import {
  columnFacetSchema,
  facetSchema,
} from '../../report/presentation/facet.swagger';
import {
  PaginationResponse,
  ReportLastUpdateResponse,
} from '../../report/presentation/report.response';

class InspectionTypeResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

class PenaltyFacilityResponse {
  @ApiProperty({ enum: FacilityAppendix, isArray: true }) appendices: string[];
  @ApiProperty({ type: String, nullable: true }) field: string | null;
  @ApiProperty({ type: String, nullable: true }) industry: string | null;
  @ApiProperty({ enum: FacilityStatus, nullable: true })
  status: FacilityStatus | null;
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() address: string;
  @ApiProperty() ward: string;
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiProperty({ enum: OwnerType, nullable: true }) ownerType: OwnerType | null;
}

class SumColumnResponse implements SumColumn {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: columnTypes }) type: ColumnType;
}

class PenaltyResponse {
  @ApiProperty({ type: () => InspectionTypeResponse })
  inspectionType: InspectionTypeResponse;
  @ApiProperty() inspectionId: string;
  @ApiProperty({ type: PenaltyFacilityResponse })
  facility: PenaltyFacilityResponse;
  @ApiProperty() officerId: string;
  @ApiProperty() officerName: string;
  @ApiProperty({ format: 'date' }) inspectionReportedOn: string;
  @ApiProperty({ format: 'date' }) penaltyReportedOn: string;
  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiPropertyOptional({ type: ReportLastUpdateResponse, nullable: true })
  lastUpdate?: ReportLastUpdateResponse | null;
}

export class PenaltyPageResponse extends PaginationResponse {
  @ApiProperty({ type: [PenaltyResponse] }) items: PenaltyResponse[];
}

class PenaltyTotalsResponse {
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;

  @ApiProperty() penalties: number;
  @ApiProperty() facilities: number;
}

class DayPenaltyResponse extends PenaltyTotalsResponse {
  @ApiProperty({ format: 'date' }) day: string;
}

class PenaltyFacetResponse extends PenaltyTotalsResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

@ApiExtraModels(PenaltyFacetResponse)
export class PenaltySummaryResponse extends PenaltyTotalsResponse {
  @ApiProperty({ type: [DayPenaltyResponse] }) byDay: DayPenaltyResponse[];
  @ApiProperty(facetSchema(PenaltyFacetResponse))
  facets: Facets<PenaltyTotalsResponse>;

  @ApiProperty(columnFacetSchema(PenaltyFacetResponse))
  columnFacets: ColumnFacetRows<PenaltyTotalsResponse>[];

  @ApiProperty({ type: [SumColumnResponse] }) sumColumns: SumColumnResponse[];
}
