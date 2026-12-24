import { ApiProperty } from '@nestjs/swagger';
import { BatchStatus } from '../../../common/constant/enum.constant';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export class CreateBatchDto {
  @ApiProperty({ example: 'Đợt 12' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}

export class UpdateBatchDto {
  @ApiProperty({ example: 'Đợt 12' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: 'OPEN', enum: BatchStatus })
  @IsEnum(BatchStatus)
  status: BatchStatus;
}
