import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import type { ColumnFacetRows } from '../../report/application/facets';
import { columnFacetSchema } from '../../report/presentation/facet.swagger';
import {
  PaginationResponse,
  ReportLastUpdateResponse,
} from '../../report/presentation/report.response';
import { SumColumnResponse } from '../../table-column/presentation/sum-column.response';
import type { CustomValues } from '../../table-column/domain/table-column';

export class OutreachResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'date' }) day: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) officerId:
    string | null;
  @ApiProperty({ type: String, nullable: true }) officerName: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) facilityId:
    string | null;
  @ApiProperty({ maxLength: 255 }) organisationName: string;
  @ApiProperty({ type: String, nullable: true, maxLength: 100 }) ward:
    string | null;
  @ApiProperty({ type: Object, nullable: true })
  customValues: CustomValues | null;
  @ApiProperty({ type: Object, nullable: true })
  facilityValues: CustomValues | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiPropertyOptional({ type: ReportLastUpdateResponse })
  lastUpdate?: ReportLastUpdateResponse;
}

export class OutreachOfficerResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
}

export class OutreachPageResponse extends PaginationResponse {
  @ApiProperty({ type: [OutreachResponse] }) items: OutreachResponse[];
}

class OutreachTotalsResponse {
  @ApiProperty() rows: number;
  @ApiProperty() facilities: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  sums: Record<string, number>;
}

class OfficerOutreachResponse extends OutreachTotalsResponse {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) officerId:
    string | null;
  @ApiProperty({ type: String, nullable: true }) officerName: string | null;
}

class WardOutreachResponse extends OutreachTotalsResponse {
  @ApiProperty({ type: String, nullable: true }) ward: string | null;
}

class DayOutreachResponse extends OutreachTotalsResponse {
  @ApiProperty({ format: 'date' }) day: string;
}

class OutreachFacetResponse extends OutreachTotalsResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

@ApiExtraModels(OutreachFacetResponse)
export class OutreachSummaryResponse {
  @ApiProperty({ type: OutreachTotalsResponse }) totals: OutreachTotalsResponse;
  @ApiProperty({ type: [OfficerOutreachResponse] })
  byOfficer: OfficerOutreachResponse[];
  @ApiProperty({ type: [WardOutreachResponse] }) byWard: WardOutreachResponse[];
  @ApiProperty({ type: [DayOutreachResponse] }) byDay: DayOutreachResponse[];
  @ApiProperty({ type: [SumColumnResponse] }) sumColumns: SumColumnResponse[];
  @ApiProperty(columnFacetSchema(OutreachFacetResponse))
  columnFacets: ColumnFacetRows<OutreachTotalsResponse>[];
}
