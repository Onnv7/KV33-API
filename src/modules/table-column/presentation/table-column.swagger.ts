import { ApiProperty } from '@nestjs/swagger';
import {
  columnColors,
  columnTypes,
  type ColumnColor,
  type ColumnRules,
  type ColumnField,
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
  @ApiProperty({ type: Object, required: false })
  fields?: ColumnRules['fields'];
  @ApiProperty({ required: false })
  unique?: boolean;

  @ApiProperty({ required: false })
  min?: number;

  @ApiProperty({ required: false })
  max?: number;

  @ApiProperty({ required: false })
  maxLength?: number;
}

class ColumnFieldResponse implements ColumnField {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty() required: boolean;
  @ApiProperty() unique: boolean;
  @ApiProperty({ type: Number, nullable: true }) maxLength: number | null;
  @ApiProperty({ enum: ['required', 'maxLength'], isArray: true })
  editable: ('required' | 'maxLength')[];
}

export class ColumnGroupResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

export class TableColumnResponse implements TableColumn {
  @ApiProperty({ type: String, nullable: true })
  sourceKey: string | null;

  @ApiProperty({ enum: columnColors, nullable: true })
  color: ColumnColor | null;

  @ApiProperty({ type: [ColumnFieldResponse] })
  fields: ColumnField[];

  @ApiProperty({ type: String, nullable: true })
  groupId: string | null;

  @ApiProperty()
  id: string;

  @ApiProperty()
  builtin: boolean;

  @ApiProperty({
    enum: [
      'insurance',
      'ownerType',
      'appendix',
      'appendix2',
      'approval',
      'facilityStatus',
      'outreachAddress',
    ],
    nullable: true,
  })
  role: TableColumn['role'];

  @ApiProperty({
    enum: ['ownerType', 'appendix', 'facilityStatus'],
    nullable: true,
  })
  linkedRole: 'ownerType' | 'appendix' | 'facilityStatus' | null;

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
