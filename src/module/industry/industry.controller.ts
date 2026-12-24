import { Controller, Get, Param, Put, Body, Query } from '@nestjs/common';
import { AppController } from '../../app.controller';
import { ApiTags } from '@nestjs/swagger';
import { IndustryService } from './industry.service';
import {
  GetIndustryListResponse,
  GetIndustryByFieldCodeResponse,
  GetFieldStatisticResponse,
} from './payload/response.payload';
import { ResponseMessage } from '../../common/constant/response.constant';
import { ResponseAPI } from '../../common/model/response-api.model';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import {
  SwaggerConstant,
  SwaggerQuery,
  SwaggerSummary,
} from '../../common/constant/swagger.constant';
import { UpdateIndustryListRequest } from './payload/request.payload';
import { Role } from '../../common/constant/enum.constant';
import { AccountIdQuery, BatchIdQuery } from '../../common/model/query.model';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';

@ApiTags('INDUSTRY')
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
