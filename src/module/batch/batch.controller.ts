import {
  Body,
  Req,
  Controller,
  Post,
  Get,
  Query,
  Delete,
  Param,
  Put,
  UseFilters,
} from '@nestjs/common';
import { AppController } from '../../app.controller';
import { BatchService } from './application/batch-service';
import { BatchExceptionFilter } from './batch-exception.filter';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import { CreateBatchDto, UpdateBatchDto } from './payload/request.payload';
import {
  GetAllBatchesResponse,
  CreateBatchResponse,
  UpdateBatchResponse,
} from './payload/response.payload';
import {
  SwaggerQuery,
  SwaggerSummary,
} from '../../common/constant/swagger.constant';
import { PageSizeQuery } from '../../common/model/query.model';
import { ApiTags } from '@nestjs/swagger';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';
import { Role } from '../../common/constant/enum.constant';
import { ResponseAPI } from '../../common/model/response-api.model';
import { ResponseMessage } from '../../common/constant/response.constant';

import type { UserContextType } from '../../provider/auth-context.provider';
@ApiTags('BATCH')
@Controller('batch')
@UseFilters(BatchExceptionFilter)
export class BatchController extends AppController {
  constructor(private readonly batchService: BatchService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.BATCH.CREATE_BATCH,
    roles: [Role.ADMIN],
  })
  @Post()
  async createBatch(
    @Req() request: { user: UserContextType },
    @Body() body: CreateBatchDto,
  ): Promise<ResponseAPI<CreateBatchResponse>> {
    const data = await this.batchService.createBatch(body, request.user.id);
    return {
      message: ResponseMessage.CREATE,
      data: data,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.BATCH.GET_ALL_BATCHES,
    allowedAllRoles: true,
  })
  @ApiQueryURL(SwaggerQuery.PAGING)
  @Get()
  async getAllBatches(
    @Req() request: { user: UserContextType },
    @Query() pageSizeQuery: PageSizeQuery,
  ): Promise<ResponseAPI<GetAllBatchesResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.batchService.getAllBatches(
        pageSizeQuery,
        request.user.roles,
      ),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.BATCH.DELETE_BATCH,
    roles: [Role.ADMIN],
  })
  @Delete(':batchId')
  async deleteBatch(
    @Param('batchId') batchId: string,
  ): Promise<ResponseAPI<void>> {
    await this.batchService.deleteBatch(batchId);
    return { message: ResponseMessage.DELETE };
  }

  @ApiConfigApp({
    ...SwaggerSummary.BATCH.UPDATE_BATCH,
    roles: [Role.ADMIN],
  })
  @Put(':batchId')
  async updateBatch(
    @Req() request: { user: UserContextType },
    @Param('batchId') batchId: string,
    @Body() body: UpdateBatchDto,
  ): Promise<ResponseAPI<UpdateBatchResponse>> {
    const data = await this.batchService.updateBatch(
      batchId,
      body,
      request.user.id,
    );
    return {
      message: ResponseMessage.UPDATE,
      data: data,
    };
  }
}
