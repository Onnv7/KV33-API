import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { HttpStatusCode } from '../../../shared/http/constants/http.constant';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { IndustryService } from '../application/industry-service';
import { IndustryExceptionFilter } from './industry.exception.filter';
import {
  AddFieldRequest,
  AddIndustryRequest,
  UpdateFieldRequest,
  UpdateIndustryRequest,
} from './industry-admin.request';
import {
  ManagedFieldResponse,
  ManagedIndustryResponse,
} from './industry.response';

@ApiTags('INDUSTRY')
@UseFilters(IndustryExceptionFilter)
@Controller('industry/admin')
export class IndustryAdminController {
  constructor(private readonly industries: IndustryService) {}

  @ApiConfigApp({
    summary: 'List all fields',
    dataType: [ManagedFieldResponse],
    roles: [Role.ADMIN],
  })
  @Get('fields')
  async fields(): Promise<ResponseAPI<ManagedFieldResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.industries.listFields(),
    };
  }

  @ApiConfigApp({
    summary: 'Add a field',
    status: HttpStatusCode.CREATED,
    roles: [Role.ADMIN],
  })
  @Post('fields')
  async addField(@Body() body: AddFieldRequest): Promise<ResponseAPI<void>> {
    await this.industries.addField(body);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    summary: 'Rename, hide or show a field',
    roles: [Role.ADMIN],
  })
  @Put('fields/:id')
  async updateField(
    @Param('id') id: string,
    @Body() { name, isActive }: UpdateFieldRequest,
  ): Promise<ResponseAPI<void>> {
    await this.industries.updateField(id, { name, isActive });
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    summary: 'Delete a field without industries',
    roles: [Role.ADMIN],
  })
  @Delete('fields/:id')
  async removeField(@Param('id') id: string): Promise<ResponseAPI<void>> {
    await this.industries.removeField(id);
    return { message: ResponseMessage.DELETE };
  }

  @ApiConfigApp({
    summary: 'List all industries',
    dataType: [ManagedIndustryResponse],
    roles: [Role.ADMIN],
  })
  @Get('industries')
  async industryList(): Promise<ResponseAPI<ManagedIndustryResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.industries.listManagedIndustries(),
    };
  }

  @ApiConfigApp({
    summary: 'Add an industry',
    status: HttpStatusCode.CREATED,
    roles: [Role.ADMIN],
  })
  @Post('industries')
  async addIndustry(
    @Body() body: AddIndustryRequest,
  ): Promise<ResponseAPI<void>> {
    await this.industries.addIndustry(body);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    summary: 'Rename, move, hide or show an industry',
    roles: [Role.ADMIN],
  })
  @Put('industries/:id')
  async updateIndustry(
    @Param('id') id: string,
    @Body() { name, isActive, fieldId }: UpdateIndustryRequest,
  ): Promise<ResponseAPI<void>> {
    await this.industries.updateIndustry(id, { name, isActive, fieldId });
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    summary: 'Delete an unused industry',
    roles: [Role.ADMIN],
  })
  @Delete('industries/:id')
  async removeIndustry(@Param('id') id: string): Promise<ResponseAPI<void>> {
    await this.industries.removeIndustry(id);
    return { message: ResponseMessage.DELETE };
  }
}
