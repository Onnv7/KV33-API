import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsString,
  IsUUID,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { columnTypes, type ColumnType } from '../domain/table-column';

export class ColumnOptionRequest {
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsUUID('4', { message: 'Mã lựa chọn không hợp lệ.' })
  id?: string;

  @ApiProperty()
  @IsString({ message: 'Tên lựa chọn phải là văn bản.' })
  label: string;

  @ApiProperty()
  @IsBoolean({ message: 'Trạng thái ẩn của lựa chọn không hợp lệ.' })
  hidden: boolean;
}

export class AddTableColumnRequest {
  @ApiProperty({ maxLength: 100 })
  @IsString({ message: 'Tên cột phải là văn bản.' })
  label: string;

  @ApiProperty({ enum: columnTypes })
  @IsIn(columnTypes, { message: 'Kiểu cột không hợp lệ.' })
  type: ColumnType;

  @ApiProperty()
  @IsBoolean({ message: 'Trạng thái bắt buộc của cột không hợp lệ.' })
  required: boolean;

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
