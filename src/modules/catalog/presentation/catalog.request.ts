import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsString, ValidateIf } from 'class-validator';

export class AddCatalogItemRequest {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  name: string;
}

export class UpdateCatalogItemRequest {
  @ApiPropertyOptional({ maxLength: 150 })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
