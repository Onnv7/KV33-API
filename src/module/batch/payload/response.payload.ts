import { ApiProperty } from '@nestjs/swagger';
import { BatchStatus } from '../../../common/constant/enum.constant';

export class CreateBatchResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: BatchStatus })
  status: BatchStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class UpdateBatchResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: BatchStatus })
  status: BatchStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

import type { LastUpdate } from '../../../common/model/last-update';
export class BatchResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: BatchStatus })
  status: BatchStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ required: false }) updatedAt?: Date;
  @ApiProperty({ required: false }) lastUpdate?: LastUpdate;
  @ApiProperty()
  facilityCount: number;
}

export class GetAllBatchesResponse {
  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  totalItems: number;

  @ApiProperty({ type: [BatchResponse] })
  batchList: BatchResponse[];
}
