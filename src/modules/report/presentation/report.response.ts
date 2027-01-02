import { SumColumnResponse } from '../../table-column/presentation/sum-column.response';
import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import type { ColumnFacetRows, Facets } from '../application/facets';
import type { ReportFacetTotals } from '../application/report-port';
import { columnFacetSchema, facetSchema } from './facet.swagger';

class FacilityStatusResponse {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
}

class FacilityStatusCountResponse extends FacilityStatusResponse {
  @ApiProperty() count: number;
}

class CatalogItemResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

class CatalogVisitsResponse extends CatalogItemResponse {
  @ApiProperty() visits: number;
}

class DayVisitsResponse {
  @ApiProperty({ type: String, format: 'date' }) day: string;
  @ApiProperty() visits: number;
  @ApiProperty() late: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;
}

export class FacilityChangeResponse {
  @ApiProperty() label: string;
  @ApiProperty({ description: 'Value saved with the report' }) reported: string;
  @ApiProperty({ description: 'Value in the facility list now' })
  current: string;
}

class ReportFacilityResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() address: string;
  @ApiProperty({ type: String, nullable: true }) ward: string | null;
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiPropertyOptional({ type: [FacilityChangeResponse] })
  changes?: FacilityChangeResponse[];
}

class PendingReportResponse {
  @ApiProperty({ type: Object, nullable: true }) facilityValues: Record<
    string,
    unknown
  > | null;
  @ApiProperty({ type: FacilityStatusResponse, nullable: true })
  facilityStatus: FacilityStatusResponse | null;
  @ApiProperty() id: string;
  @ApiProperty() officerId: string;
  @ApiProperty() officerName: string;
  @ApiProperty({ type: ReportFacilityResponse })
  facility: ReportFacilityResponse;
  @ApiProperty({ type: CatalogItemResponse })
  type: CatalogItemResponse;
  @ApiProperty({ type: String, format: 'date', nullable: true }) scheduledOn:
    string | null;
  @ApiProperty() postponed: boolean;
  @ApiProperty() canReport: boolean;
}

export class ReportLastUpdateResponse {
  @ApiProperty({ type: String, nullable: true }) by: string | null;
  @ApiProperty({ format: 'date-time' }) at: string;
}

class ReportPenaltyResponse {
  @ApiProperty({ format: 'date' }) reportedOn: string;
  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;
  @ApiProperty({ type: Object, nullable: true })
  sourceSnapshot: Record<string, unknown> | null;
}

class SubmittedReportResponse extends PendingReportResponse {
  @ApiProperty({ format: 'date' }) reportedOn: string;
  @ApiProperty({ type: Object, nullable: true })
  customValues: Record<string, unknown> | null;
  @ApiProperty({ type: Object, nullable: true })
  sourceSnapshot: Record<string, unknown> | null;
  @ApiProperty() late: boolean;
  @ApiProperty({ type: Boolean, nullable: true }) insuranceRequired:
    boolean | null;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty() hasPenalty: boolean;
  @ApiProperty({ type: ReportPenaltyResponse, nullable: true })
  penalty: ReportPenaltyResponse | null;
  @ApiProperty() canPenalize: boolean;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiPropertyOptional({ type: ReportLastUpdateResponse })
  lastUpdate?: ReportLastUpdateResponse;
}

export class PaginationResponse {
  @ApiProperty() totalItems: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
  @ApiProperty() totalPages: number;
}

export class PendingReportPageResponse extends PaginationResponse {
  @ApiProperty({ type: [PendingReportResponse] })
  items: PendingReportResponse[];
}

export class ReportPageResponse extends PaginationResponse {
  @ApiProperty({ type: [SubmittedReportResponse] })
  items: SubmittedReportResponse[];
}

class OfficerReportSummaryResponse {
  @ApiProperty() officerId: string;
  @ApiProperty() officerName: string;
  @ApiProperty() visits: number;
  @ApiProperty() late: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;
  @ApiProperty() postponed: number;
  @ApiProperty() pending: number;
}

class InsuranceTotalsResponse {
  @ApiProperty() required: number;
  @ApiProperty() bought: number;
  @ApiProperty() missing: number;
}

class ReportFacetResponse implements ReportFacetTotals {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() visits: number;
  @ApiProperty() facilities: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;
}

@ApiExtraModels(ReportFacetResponse)
export class ReportSummaryResponse {
  @ApiProperty(facetSchema(ReportFacetResponse))
  facets: Facets<ReportFacetTotals>;

  @ApiProperty(columnFacetSchema(ReportFacetResponse))
  columnFacets: ColumnFacetRows<ReportFacetTotals>[];
  @ApiProperty() visits: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;
  @ApiProperty({ type: InsuranceTotalsResponse, nullable: true })
  insurance: InsuranceTotalsResponse | null;

  @ApiProperty({ type: [SumColumnResponse] }) sumColumns: SumColumnResponse[];
  @ApiProperty() late: number;
  @ApiProperty({ type: [FacilityStatusCountResponse] })
  facilityStatuses: FacilityStatusCountResponse[];

  @ApiProperty({ type: [CatalogVisitsResponse] })
  byType: CatalogVisitsResponse[];

  @ApiProperty({ type: [DayVisitsResponse] })
  byDay: DayVisitsResponse[];

  @ApiProperty() postponed: number;
  @ApiProperty() pending: number;
  @ApiProperty({ type: [OfficerReportSummaryResponse] })
  officers: OfficerReportSummaryResponse[];
}

export class ReportWindowResponse {
  @ApiProperty() openTime: string;
  @ApiProperty() lockTime: string;
  @ApiProperty() isOpen: boolean;
  @ApiProperty() manual: boolean;
  @ApiProperty({ type: String, nullable: true }) nextChangeAt: string | null;
}
