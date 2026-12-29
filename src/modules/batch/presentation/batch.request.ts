import { ApiProperty } from '@nestjs/swagger';
import { BatchStatus } from '../../../shared/domain/enums';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateBatchDto {
  @ApiProperty({
    example: 'Ghi chú Đợt',
    required: false,
    nullable: true,
    maxLength: 500,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class UpdateBatchDto extends CreateBatchDto {
  @ApiProperty({ example: 'OPEN', enum: BatchStatus })
  @IsEnum(BatchStatus)
  status: BatchStatus;
}
