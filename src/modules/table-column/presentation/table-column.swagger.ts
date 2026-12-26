import { ApiProperty } from '@nestjs/swagger';
import {
  columnTypes,
  type ColumnRules,
  type ColumnType,
  type ManagedTableColumn,
  type TableColumn,
} from '../domain/table-column';

class ColumnOptionResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  hidden: boolean;
}

class ColumnRulesResponse implements ColumnRules {
  @ApiProperty({ required: false })
  unique?: boolean;

  @ApiProperty({ required: false })
  min?: number;

  @ApiProperty({ required: false })
  max?: number;

  @ApiProperty({ required: false })
  maxLength?: number;
}

export class TableColumnResponse implements TableColumn {
  @ApiProperty()
  id: string;

  @ApiProperty()
  builtin: boolean;

  @ApiProperty({
    enum: ['insurance', 'ownerType', 'appendix', 'approval'],
    nullable: true,
  })
  role: 'insurance' | 'ownerType' | 'appendix' | 'approval' | null;

  @ApiProperty({ enum: ['ownerType', 'appendix'], nullable: true })
  linkedRole: 'ownerType' | 'appendix' | null;

  @ApiProperty()
  label: string;

  @ApiProperty({ enum: columnTypes, nullable: true })
  type: ColumnType | null;

  @ApiProperty()
  required: boolean;

  @ApiProperty({ type: ColumnRulesResponse })
  rules: ColumnRulesResponse;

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

  @ApiProperty()
  emptyCount: number;

  @ApiProperty({ type: [String] })
  usedOptionIds: string[];
}
