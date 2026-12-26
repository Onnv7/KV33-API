import { ApiProperty } from '@nestjs/swagger';
import {
  columnTypes,
  type ColumnType,
  type ManagedTableColumn,
  type TableColumn,
} from '../domain/table-column';

class ColumnOptionResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  hidden: boolean;
}

export class TableColumnResponse implements TableColumn {
  @ApiProperty()
  id: string;

  @ApiProperty()
  builtin: boolean;

  @ApiProperty()
  label: string;

  @ApiProperty({ enum: columnTypes, nullable: true })
  type: ColumnType | null;

  @ApiProperty()
  required: boolean;

  @ApiProperty({ type: [ColumnOptionResponse] })
  options: ColumnOptionResponse[];

  @ApiProperty()
  hidden: boolean;

  @ApiProperty()
  locked: boolean;
}

export class ManagedTableColumnResponse
  extends TableColumnResponse
  implements ManagedTableColumn
{
  @ApiProperty()
  usageCount: number;

  @ApiProperty({ type: [String] })
  usedOptionIds: string[];
}
