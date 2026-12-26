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
  OrderTableColumnsRequest,
  UpdateTableColumnRequest,
} from './table-column.request';
import {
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
