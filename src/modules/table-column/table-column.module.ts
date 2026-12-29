import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ColumnGroupEntity } from '../../database/entities/column-group.entity';
import { TableColumnEntity } from '../../database/entities/table-column.entity';
import { TableColumnService } from './application/table-column-service';
import { TypeOrmTableColumnStore } from './infrastructure/typeorm-table-column-store';
import { TableColumnController } from './presentation/table-column.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TableColumnEntity, ColumnGroupEntity])],
  controllers: [TableColumnController],
  exports: [TableColumnService],
  providers: [
    TypeOrmTableColumnStore,
    {
      provide: TableColumnService,
      useFactory: (store: TypeOrmTableColumnStore) =>
        new TableColumnService(store),
      inject: [TypeOrmTableColumnStore],
    },
  ],
})
export class TableColumnModule {}
