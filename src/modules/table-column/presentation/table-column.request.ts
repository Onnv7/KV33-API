import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsString,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  columnColors,
  columnTypes,
  type ColumnColor,
  type ColumnType,
} from '../domain/table-column';

export class ColumnOptionRequest {
  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @Matches(/^(?:[\da-f-]{36}|[A-Z][A-Z0-9_]*)$/, {
    message: 'Mã lựa chọn không hợp lệ.',
  })
  id?: string;

  @ApiProperty()
  @IsString({ message: 'Tên lựa chọn phải là văn bản.' })
  label: string;

  @ApiProperty()
  @IsBoolean({ message: 'Trạng thái ẩn của lựa chọn không hợp lệ.' })
  hidden: boolean;
}

const provided = (_: object, value: unknown) => value !== undefined;

export class ColumnRulesRequest {
  @ApiPropertyOptional()
  @ValidateIf(provided)
  @IsBoolean({ message: 'Ràng buộc duy nhất không hợp lệ.' })
  unique?: boolean;

  @ApiPropertyOptional()
  @ValidateIf(provided)
  @IsNumber({}, { message: 'Giá trị nhỏ nhất không hợp lệ.' })
  min?: number;

  @ApiPropertyOptional()
  @ValidateIf(provided)
  @IsNumber({}, { message: 'Giá trị lớn nhất không hợp lệ.' })
  max?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 2000 })
  @ValidateIf(provided)
  @IsInt({ message: 'Độ dài tối đa không hợp lệ.' })
  maxLength?: number;
}

export class AddTableColumnRequest {
  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsString()
  sourceKey?: string | null;

  @ApiPropertyOptional({ enum: columnColors, nullable: true })
  @Allow()
  color?: ColumnColor | null;

  @ApiProperty({ maxLength: 100 })
  @IsString({ message: 'Tên cột phải là văn bản.' })
  label: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsString({ message: 'Mã nhóm không hợp lệ.' })
  groupId?: string | null;

  @ApiProperty({ enum: columnTypes })
  @IsIn(columnTypes, { message: 'Kiểu cột không hợp lệ.' })
  type: ColumnType;

  @ApiProperty()
  @IsBoolean({ message: 'Trạng thái bắt buộc của cột không hợp lệ.' })
  required: boolean;

  @ApiPropertyOptional({ type: ColumnRulesRequest })
  @ValidateIf(provided)
  @IsObject({ message: 'Ràng buộc của cột không hợp lệ.' })
  @ValidateNested({ message: 'Ràng buộc của cột không hợp lệ.' })
  @Type(() => ColumnRulesRequest)
  rules?: ColumnRulesRequest;

  @ApiProperty({ type: [ColumnOptionRequest], maxItems: 100 })
  @IsArray({ message: 'Danh sách lựa chọn không hợp lệ.' })
  @ArrayMaxSize(100, { message: 'Cột chỉ được có tối đa 100 lựa chọn.' })
  @IsObject({ each: true, message: 'Thông tin lựa chọn không hợp lệ.' })
  @ValidateNested({ each: true, message: 'Thông tin lựa chọn không hợp lệ.' })
  @Type(() => ColumnOptionRequest)
  options: ColumnOptionRequest[];
}

export class UpdateTableColumnRequest extends PartialType(
  AddTableColumnRequest,
  {
    skipNullProperties: false,
  },
) {
  @ApiPropertyOptional({
    type: 'array',
    items: {
      type: 'object',
      required: ['key'],
      properties: {
        key: { type: 'string' },
        required: { type: 'boolean' },
        maxLength: {
          type: 'integer',
          nullable: true,
          minimum: 1,
          maximum: 255,
        },
      },
    },
  })
  @Allow()
  fields?: import('../domain/table-column').FieldInput[];

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Trạng thái ẩn của cột không hợp lệ.' })
  hidden?: boolean;
}

export class OrderTableColumnsRequest {
  @ApiProperty({ type: [String] })
  @IsArray({ message: 'Thứ tự cột phải là một danh sách.' })
  @IsString({ each: true, message: 'Mã cột không hợp lệ.' })
  ids: string[];
}

export class ColumnGroupRequest {
  @ApiProperty({ maxLength: 100 })
  @IsString({ message: 'Tên nhóm phải là văn bản.' })
  name: string;
}

export class ColumnGroupLayoutItemRequest {
  @ApiProperty()
  @IsString({ message: 'Mã nhóm không hợp lệ.' })
  id: string;

  @ApiProperty({ type: [String] })
  @IsArray({ message: 'Danh sách cột không hợp lệ.' })
  @IsString({ each: true, message: 'Mã cột không hợp lệ.' })
  columnIds: string[];
}

export class ColumnGroupLayoutRequest {
  @ApiProperty({ type: [ColumnGroupLayoutItemRequest] })
  @IsArray({ message: 'Danh sách nhóm không hợp lệ.' })
  @IsObject({ each: true, message: 'Thông tin nhóm không hợp lệ.' })
  @ValidateNested({ each: true })
  @Type(() => ColumnGroupLayoutItemRequest)
  groups: ColumnGroupLayoutItemRequest[];
}

export class ColumnColorsRequest {
  @ApiProperty({ enum: ['auto'], nullable: true })
  @Allow()
  color: 'auto' | null;
}
