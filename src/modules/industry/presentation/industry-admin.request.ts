import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsString, ValidateIf } from 'class-validator';

export class AddFieldRequest {
  @ApiProperty({ maxLength: 4 })
  @IsString()
  code: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  name: string;
}

export class UpdateFieldRequest {
  @ApiPropertyOptional({ maxLength: 255 })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class AddIndustryRequest {
  @ApiProperty({ maxLength: 7 })
  @IsString()
  code: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  fieldId: string;
}

export class UpdateIndustryRequest extends UpdateFieldRequest {
  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  fieldId?: string;
}
