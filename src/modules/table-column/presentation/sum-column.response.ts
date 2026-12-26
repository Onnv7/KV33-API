import { ApiProperty } from '@nestjs/swagger';
import type { SumColumn } from '../domain/sum-columns';
import { columnTypes, type ColumnType } from '../domain/table-column';

export class SumColumnResponse implements SumColumn {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: columnTypes }) type: ColumnType;
}
