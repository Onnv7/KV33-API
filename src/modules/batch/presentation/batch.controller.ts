import { SwaggerSummary } from './batch.swagger';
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
import { AppController } from '../../../shared/http/app.controller';
import { BatchService } from '../application/batch-service';
import { BatchExceptionFilter } from './batch-exception.filter';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { CreateBatchDto, UpdateBatchDto } from './batch.request';
import {
  GetAllBatchesResponse,
  CreateBatchResponse,
  UpdateBatchResponse,
} from './batch.response';
import { SwaggerQuery } from '../../../shared/http/constants/swagger.constant';
import { PageSizeQuery } from '../../../shared/http/dto/query.dto';
import { ApiTags } from '@nestjs/swagger';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import { Role } from '../../../shared/domain/enums';
import { ResponseAPI } from '../../../shared/http/response.model';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';

import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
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
