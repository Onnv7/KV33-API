import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportLastUpdateResponse } from '../../report/presentation/report.response';
import type { CustomValues } from '../../table-column/domain/table-column';

class FiguresRowResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) officerId:
    string | null;
  @ApiProperty({ type: String, nullable: true }) officerName: string | null;
  @ApiProperty({ type: Object, nullable: true })
  customValues: CustomValues | null;
  @ApiProperty({ type: [String] }) generatedKeys: string[];
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiPropertyOptional({ type: ReportLastUpdateResponse })
  lastUpdate?: ReportLastUpdateResponse;
}

class FiguresOfficerResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class FiguresDayResponse {
  @ApiProperty({ format: 'date' }) day: string;
  @ApiProperty() canWrite: boolean;
  @ApiProperty({ type: [FiguresRowResponse] }) rows: FiguresRowResponse[];
  @ApiProperty({ type: [FiguresOfficerResponse] })
  officers: FiguresOfficerResponse[];
}

class FiguresColumnResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() label: string;
}

class FiguresValuesResponse {
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  values: Record<string, number>;
}

class OfficerFiguresResponse extends FiguresValuesResponse {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) officerId:
    string | null;
  @ApiProperty() officerName: string;
}

class DailyFiguresResponse extends FiguresValuesResponse {
  @ApiProperty({ format: 'date' }) day: string;
}

export class FiguresSummaryResponse {
  @ApiProperty({ type: [FiguresColumnResponse] })
  columns: FiguresColumnResponse[];
  @ApiProperty() generatedCells: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  totals: Record<string, number>;
  @ApiProperty({ type: [OfficerFiguresResponse] })
  byOfficer: OfficerFiguresResponse[];
  @ApiProperty({ type: [DailyFiguresResponse] }) byDay: DailyFiguresResponse[];
}
