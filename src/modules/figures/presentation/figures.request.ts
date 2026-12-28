import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import type { FiguresRange } from '../application/figures-port';
import type { FiguresInput } from '../domain/figures-rules';

export class FiguresDayRequest {
  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  day: string;
}

export class FiguresSummaryRequest implements FiguresRange {
  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  from: string;

  @ApiProperty({ type: String, format: 'date' })
  @Allow()
  to: string;
}

class FiguresRowRequest {
  @ApiProperty({ type: String, format: 'uuid' })
  officerId: string;

  @ApiProperty({ type: Object })
  customValues: CustomValueChanges;
}

export class SaveFiguresRequest implements FiguresInput {
  @ApiProperty({ type: [FiguresRowRequest] })
  @Allow()
  rows: FiguresRowRequest[];

  @ApiProperty({ type: 'array', items: { type: 'string', format: 'uuid' } })
  @Allow()
  removed: string[];
}
