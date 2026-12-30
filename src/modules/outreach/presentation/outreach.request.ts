import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  PickType,
} from '@nestjs/swagger';
import { Allow } from 'class-validator';
import { FacetFilterRequest } from '../../report/presentation/facet.request';
import { ReportPageRequest } from '../../report/presentation/report.request';
import type {
  OutreachListQuery,
  OutreachSummaryQuery,
} from '../application/outreach-port';
import type { OutreachInput } from '../domain/outreach-rules';
import type { CustomValueChanges } from '../../table-column/domain/table-column';

class OutreachFilterRequest extends IntersectionType(
  PickType(ReportPageRequest, ['officerId']),
  PickType(FacetFilterRequest, ['ward', 'columns', 'source']),
) {}

export class OutreachListRequest
  extends IntersectionType(
    OutreachFilterRequest,
    PickType(ReportPageRequest, ['page', 'pageSize']),
  )
  implements OutreachListQuery
{
  @ApiPropertyOptional({ type: String, format: 'date' })
  @Allow()
  from?: string;

  @ApiPropertyOptional({ type: String, format: 'date' })
  @Allow()
  to?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @Allow()
  search?: string;
}

export class OutreachSummaryRequest
  extends OutreachFilterRequest
  implements OutreachSummaryQuery
{
  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  from: string;

  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  to: string;
}

export class SaveOutreachRequest implements OutreachInput {
  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  day: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @Allow()
  officerId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @Allow()
  facilityId?: string | null;

  @ApiPropertyOptional({ maxLength: 255 })
  @Allow()
  organisationName?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @Allow()
  ward?: string | null;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}
