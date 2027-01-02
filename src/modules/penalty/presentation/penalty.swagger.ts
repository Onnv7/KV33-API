import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { SumColumnResponse } from '../../table-column/presentation/sum-column.response';
import type { ColumnFacetRows, Facets } from '../../report/application/facets';
import {
  columnFacetSchema,
  facetSchema,
} from '../../report/presentation/facet.swagger';
import {
  FacilityChangeResponse,
  PaginationResponse,
  ReportLastUpdateResponse,
} from '../../report/presentation/report.response';

class InspectionTypeResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

class PenaltyFacilityResponse {
  @ApiProperty({ type: String, nullable: true }) field: string | null;
  @ApiProperty({ type: String, nullable: true }) industry: string | null;
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() address: string;
  @ApiProperty({ type: String, nullable: true }) ward: string | null;
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiPropertyOptional({ type: [FacilityChangeResponse] })
  changes?: FacilityChangeResponse[];
}

class PenaltyResponse {
  @ApiProperty({ type: Object, nullable: true }) facilityValues: Record<
    string,
    unknown
  > | null;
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
  @ApiProperty({ type: Object, nullable: true })
  sourceSnapshot: Record<string, unknown> | null;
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
