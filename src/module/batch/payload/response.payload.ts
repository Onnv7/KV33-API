import { ApiProperty } from '@nestjs/swagger';
import { BatchStatus } from '../../../common/constant/enum.constant';
import { BatchEntity } from '../../../entity/batch.entity';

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

  static fromEntity(entity: BatchEntity): CreateBatchResponse {
    return {
      id: entity.id,
      name: entity.name,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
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

  static fromEntity(entity: BatchEntity): UpdateBatchResponse {
    return {
      id: entity.id,
      name: entity.name,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}

export class BatchResponse {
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

  static fromBatchEntity(entity: BatchEntity): BatchResponse {
    return {
      id: entity.id,
      name: entity.name,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}

export class GetAllBatchesResponse {
  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [BatchResponse] })
  batchList: BatchResponse[];

  static fromBatchEntityList(entities: BatchEntity[]): BatchResponse[] {
    return entities.map((entity) => BatchResponse.fromBatchEntity(entity));
  }
}
