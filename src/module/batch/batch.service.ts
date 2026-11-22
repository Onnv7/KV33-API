import { Get, Injectable } from '@nestjs/common';
import { CreateBatchDto, UpdateBatchDto } from './payload/request.payload';
import { BatchRepository } from '../../repository/batch.repository';
import { BatchStatus } from '../../common/constant/enum.constant';
import {
  CreateBatchResponse,
  GetAllBatchesResponse,
  BatchResponse,
  UpdateBatchResponse,
} from './payload/response.payload';
import { PageSizeQuery } from '../../common/model/query.model';
import { AppError } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';

@Injectable()
export class BatchService {
  constructor(private readonly batchRepository: BatchRepository) {}

  async createBatch(body: CreateBatchDto): Promise<CreateBatchResponse> {
    const bathList = await this.batchRepository.find();
    if (
      bathList &&
      bathList.some((batch) => batch.status === BatchStatus.OPEN)
    ) {
      throw new AppError(ErrorResponseData.BATCH_OPEN_EXISTED);
    }
    const batchEntity = await this.batchRepository.save({
      name: body.name,
      status: BatchStatus.OPEN,
    });
    return CreateBatchResponse.fromEntity(batchEntity);
  }

  async getAllBatches(
    pageSizeQuery: PageSizeQuery,
  ): Promise<GetAllBatchesResponse> {
    const { page, pageSize } = pageSizeQuery;
    const [batchEntities, totalPages] = await this.batchRepository.findAndCount(
      {
        skip: (page - 1) * pageSize,
        take: pageSize,
      },
    );
    return {
      totalPages: Math.ceil(totalPages / pageSize),
      batchList: GetAllBatchesResponse.fromBatchEntityList(batchEntities),
    };
  }

  async deleteBatch(batchId: string): Promise<void> {
    const batchEntity = await this.batchRepository.findOne({
      where: { id: batchId },
      relations: {
        managementHistoryList: true,
      },
    });
    if (!batchEntity) {
      throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
    } else if (batchEntity.managementHistoryList.length > 0) {
      throw new AppError(ErrorResponseData.BATCH_HAS_FACILITIES);
    }
    await this.batchRepository.delete({ id: batchId });
  }

  async updateBatch(
    batchId: string,
    body: UpdateBatchDto,
  ): Promise<UpdateBatchResponse> {
    const batchEntity = await this.batchRepository.findOne({
      where: { id: batchId },
    });
    if (!batchEntity) {
      throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
    } else if (batchEntity.status === BatchStatus.CLOSED) {
      throw new AppError(ErrorResponseData.BATCH_CLOSED_CANNOT_UPDATE);
    }
    batchEntity.name = body.name;
    batchEntity.status = body.status;
    const updatedBatchEntity = await this.batchRepository.save(batchEntity);
    return UpdateBatchResponse.fromEntity(updatedBatchEntity);
  }
}
