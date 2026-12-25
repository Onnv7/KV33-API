import { SwaggerSummary } from './industry.swagger';
import { UseFilters } from '@nestjs/common';
import { IndustryExceptionFilter } from './industry.exception.filter';
import { Controller, Get, Param, Put, Body, Query } from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';
import { ApiTags } from '@nestjs/swagger';
import { IndustryService } from '../application/industry-service';
import {
  GetIndustryListResponse,
  GetIndustryByFieldCodeResponse,
  GetFieldStatisticResponse,
} from './industry.response';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ResponseAPI } from '../../../shared/http/response.model';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { SwaggerQuery } from '../../../shared/http/constants/swagger.constant';
import { UpdateIndustryListRequest } from './industry.request';
import { Role } from '../../../shared/domain/enums';
import {
  AccountIdQuery,
  BatchIdQuery,
} from '../../../shared/http/dto/query.dto';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';

@ApiTags('INDUSTRY')
@UseFilters(IndustryExceptionFilter)
@Controller('industry')
export class IndustryController extends AppController {
  constructor(private readonly industryService: IndustryService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.INDUSTRY.GET_INDUSTRY_LIST,
    allowedAllRoles: true,
  })
  @Get()
  async getIndustries(): Promise<ResponseAPI<GetIndustryListResponse[]>> {
    const data = await this.industryService.getIndustries();
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INDUSTRY.GET_INDUSTRY_LIST,
    allowedAllRoles: true,
  })
  @Get('field/code/:fieldCode')
  async getIndustryByFieldCode(
    @Param('fieldCode') fieldCode: string,
  ): Promise<ResponseAPI<GetIndustryByFieldCodeResponse>> {
    const data = await this.industryService.getIndustryByFieldCode(fieldCode);
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INDUSTRY.UPDATE_INDUSTRY_LIST,
    roles: [Role.ADMIN],
  })
  @Put('field/:fieldId')
  async updateIndustryList(
    @Param('fieldId') fieldId: string,
    @Body() body: UpdateIndustryListRequest,
  ): Promise<ResponseAPI<void>> {
    await this.industryService.updateIndustryList(fieldId, body);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INDUSTRY.GET_INDUSTRY_STATISTIC_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([SwaggerQuery.BATCH_ID, SwaggerQuery.ACCOUNT_ID_OPTIONAL])
  @Get('field/statistic')
  async getFieldStatistic(
    @Query() batchIdQuery: BatchIdQuery,
    @Query() accountIdQuery: AccountIdQuery,
  ): Promise<ResponseAPI<GetFieldStatisticResponse[]>> {
    const data = await this.industryService.getFieldStatistic(
      batchIdQuery,
      accountIdQuery,
    );
    return { message: ResponseMessage.GET, data };
  }
}
