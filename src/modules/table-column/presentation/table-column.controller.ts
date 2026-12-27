import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  UseFilters,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { TableColumnService } from '../application/table-column-service';
import {
  columnTables,
  type ColumnTable,
  TableColumnError,
} from '../domain/table-column';
import { TableColumnExceptionFilter } from './table-column-exception.filter';
import {
  AddTableColumnRequest,
  ColumnGroupRequest,
  ColumnColorsRequest,
  ColumnGroupLayoutRequest,
  OrderTableColumnsRequest,
  UpdateTableColumnRequest,
} from './table-column.request';
import {
  ColumnGroupResponse,
  ManagedTableColumnResponse,
  TableColumnResponse,
} from './table-column.swagger';

const tablePipe = {
  transform(value: ColumnTable) {
    if (!columnTables.includes(value)) throw new TableColumnError('invalid');
    return value;
  },
};

@ApiTags('Table columns')
@ApiParam({ name: 'table', enum: columnTables })
@UseFilters(TableColumnExceptionFilter)
@Controller('table-column/:table')
export class TableColumnController {
  constructor(private readonly columns: TableColumnService) {}

  @ApiConfigApp({
    summary: 'Liệt kê các cột',
    dataType: [TableColumnResponse],
    roles: Object.values(Role),
  })
  @Get()
  async list(
    @Param('table', tablePipe) table: ColumnTable,
  ): Promise<ResponseAPI<TableColumnResponse[]>> {
    return {
      message: 'Đã tải danh sách cột.',
      data: await this.columns.list(table),
    };
  }

  @ApiConfigApp({
    summary: 'Liệt kê các cột và lượt sử dụng',
    dataType: [ManagedTableColumnResponse],
    roles: [Role.ADMIN],
  })
  @Get('manage')
  async manage(
    @Param('table', tablePipe) table: ColumnTable,
  ): Promise<ResponseAPI<ManagedTableColumnResponse[]>> {
    return {
      message: 'Đã tải danh sách cột.',
      data: await this.columns.manage(table),
    };
  }

  @ApiConfigApp({
    summary: 'Thêm cột tùy chỉnh',
    status: HttpStatus.CREATED,
    roles: [Role.ADMIN],
  })
  @Post()
  async add(
    @Param('table', tablePipe) table: ColumnTable,
    @Body() body: AddTableColumnRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.add(table, body);
    return { message: 'Đã thêm cột.' };
  }

  @ApiConfigApp({ summary: 'Sắp xếp các cột', roles: [Role.ADMIN] })
  @Put('order')
  async order(
    @Param('table', tablePipe) table: ColumnTable,
    @Body() { ids }: OrderTableColumnsRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.order(table, ids);
    return { message: 'Đã lưu thứ tự cột.' };
  }

  @ApiConfigApp({
    summary: 'Danh sách nhóm cột',
    dataType: [ColumnGroupResponse],
    roles: Object.values(Role),
  })
  @Get('groups')
  async groups(
    @Param('table', tablePipe) table: ColumnTable,
  ): Promise<ResponseAPI<ColumnGroupResponse[]>> {
    return {
      message: 'Đã tải danh sách nhóm cột.',
      data: await this.columns.groups(table),
    };
  }

  @ApiConfigApp({
    summary: 'Thêm nhóm cột',
    status: HttpStatus.CREATED,
    dataType: ColumnGroupResponse,
    roles: [Role.ADMIN],
  })
  @Post('groups')
  async addGroup(
    @Param('table', tablePipe) table: ColumnTable,
    @Body() body: ColumnGroupRequest,
  ): Promise<ResponseAPI<ColumnGroupResponse>> {
    return {
      message: 'Đã thêm nhóm cột.',
      data: await this.columns.addGroup(table, body.name),
    };
  }

  @ApiConfigApp({ summary: 'Sắp xếp nhóm cột', roles: [Role.ADMIN] })
  @Put('groups/layout')
  async layout(
    @Param('table', tablePipe) table: ColumnTable,
    @Body() body: ColumnGroupLayoutRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.layout(table, body.groups);
    return { message: 'Đã lưu thứ tự nhóm cột.' };
  }

  @ApiConfigApp({ summary: 'Cập nhật nhóm cột', roles: [Role.ADMIN] })
  @Put('groups/:id')
  async updateGroup(
    @Param('table', tablePipe) table: ColumnTable,
    @Param('id') id: string,
    @Body() body: ColumnGroupRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.updateGroup(table, id, body.name);
    return { message: 'Đã cập nhật nhóm cột.' };
  }

  @ApiConfigApp({ summary: 'Xóa nhóm cột', roles: [Role.ADMIN] })
  @Delete('groups/:id')
  async removeGroup(
    @Param('table', tablePipe) table: ColumnTable,
    @Param('id') id: string,
  ): Promise<ResponseAPI<void>> {
    await this.columns.removeGroup(table, id);
    return { message: 'Đã xóa nhóm cột.' };
  }

  @ApiConfigApp({ summary: 'Cập nhật màu các cột', roles: [Role.ADMIN] })
  @Put('colors')
  async colors(
    @Param('table', tablePipe) table: ColumnTable,
    @Body() body: ColumnColorsRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.colors(table, body.color);
    return { message: 'Đã cập nhật màu các cột.' };
  }

  @ApiConfigApp({ summary: 'Cập nhật cột', roles: [Role.ADMIN] })
  @Put(':id')
  async update(
    @Param('table', tablePipe) table: ColumnTable,
    @Param('id') id: string,
    @Body() body: UpdateTableColumnRequest,
  ): Promise<ResponseAPI<void>> {
    await this.columns.update(table, id, body);
    return { message: 'Đã cập nhật cột.' };
  }

  @ApiConfigApp({ summary: 'Xóa cột tùy chỉnh', roles: [Role.ADMIN] })
  @Delete(':id')
  async remove(
    @Param('table', tablePipe) table: ColumnTable,
    @Param('id') id: string,
  ): Promise<ResponseAPI<void>> {
    await this.columns.remove(table, id);
    return { message: 'Đã xóa cột.' };
  }
}
