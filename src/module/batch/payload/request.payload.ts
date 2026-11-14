import { ApiProperty } from '@nestjs/swagger';
import { BatchStatus } from '../../../common/constant/enum.constant';
import { IsString } from 'class-validator';

export class CreateBatchDto {
  @ApiProperty({ example: 'Đợt 12' })
  @IsString()
  name: string;
}

export class UpdateBatchDto {
  @ApiProperty({ example: 'Đợt 12' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'OPEN', enum: BatchStatus })
  @IsString()
  status: BatchStatus;
}
