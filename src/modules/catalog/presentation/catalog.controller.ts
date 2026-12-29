import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Post,
  Put,
  UseFilters,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { HttpStatusCode } from '../../../shared/http/constants/http.constant';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { CatalogService } from '../application/catalog-service';
import { catalogNames, type CatalogName } from '../domain/catalog-item';
import { CatalogExceptionFilter } from './catalog-exception.filter';
import {
  AddCatalogItemRequest,
  UpdateCatalogItemRequest,
} from './catalog.request';
import {
  CatalogItemResponse,
  ListedCatalogItemResponse,
  ManagedCatalogItemResponse,
} from './catalog.response';

const catalogPipe = new ParseEnumPipe(
  Object.fromEntries(catalogNames.map((name) => [name, name])),
);

@ApiTags('Catalog')
@ApiParam({ name: 'catalog', enum: catalogNames })
@UseFilters(CatalogExceptionFilter)
@Controller('catalog/:catalog')
export class CatalogController {
  constructor(private readonly catalogs: CatalogService) {}

  @ApiConfigApp({
    summary: 'List visible catalog items',
    dataType: [CatalogItemResponse],
    roles: Object.values(Role),
  })
  @Get()
  async visible(
    @Param('catalog', catalogPipe) catalog: CatalogName,
  ): Promise<ResponseAPI<CatalogItemResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.catalogs.visible(catalog),
    };
  }

  @ApiConfigApp({
    summary: 'List catalog items including hidden ones',
    dataType: [ListedCatalogItemResponse],
    roles: Object.values(Role),
  })
  @Get('with-hidden')
  async withHidden(
    @Param('catalog', catalogPipe) catalog: CatalogName,
  ): Promise<ResponseAPI<ListedCatalogItemResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.catalogs.withHidden(catalog),
    };
  }

  @ApiConfigApp({
    summary: 'List all catalog items',
    dataType: [ManagedCatalogItemResponse],
    roles: [Role.ADMIN],
  })
  @Get('all')
  async all(
    @Param('catalog', catalogPipe) catalog: CatalogName,
  ): Promise<ResponseAPI<ManagedCatalogItemResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.catalogs.all(catalog),
    };
  }

  @ApiConfigApp({
    summary: 'Add a catalog item',
    status: HttpStatusCode.CREATED,
    roles: [Role.ADMIN],
  })
  @Post()
  async add(
    @Param('catalog', catalogPipe) catalog: CatalogName,
    @Body() { name }: AddCatalogItemRequest,
  ): Promise<ResponseAPI<void>> {
    await this.catalogs.add(catalog, name);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    summary: 'Rename, hide or show a catalog item',
    roles: [Role.ADMIN],
  })
  @Put(':itemId')
  async update(
    @Param('catalog', catalogPipe) catalog: CatalogName,
    @Param('itemId') itemId: string,
    @Body() body: UpdateCatalogItemRequest,
  ): Promise<ResponseAPI<void>> {
    await this.catalogs.update(catalog, itemId, body);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    summary: 'Delete an unused catalog item',
    roles: [Role.ADMIN],
  })
  @Delete(':itemId')
  async remove(
    @Param('catalog', catalogPipe) catalog: CatalogName,
    @Param('itemId') itemId: string,
  ): Promise<ResponseAPI<void>> {
    await this.catalogs.remove(catalog, itemId);
    return { message: ResponseMessage.DELETE };
  }
}
