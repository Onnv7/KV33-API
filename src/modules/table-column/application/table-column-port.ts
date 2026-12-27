import type {
  ColumnGroup,
  ColumnConflicts,
  ColumnTable,
  ColumnUsage,
  ManagedTableColumn,
  TableColumn,
} from '../domain/table-column';

export type PositionedColumn = TableColumn & { position: number };

export interface TableColumnTransaction {
  columns: PositionedColumn[];
  groups: ColumnGroup[];
  saveGroups(this: void, groups: ColumnGroup[]): Promise<void>;
  removeGroup(this: void, id: string): Promise<void>;
  usage(this: void, column: TableColumn): Promise<ColumnUsage>;
  conflicts(this: void, column: TableColumn): Promise<ColumnConflicts>;
  save(this: void, columns: PositionedColumn[]): Promise<void>;
  remove(this: void, id: string): Promise<void>;
}

export interface TableColumnStore {
  groups(table: ColumnTable): Promise<ColumnGroup[]>;
  list(table: ColumnTable): Promise<TableColumn[]>;
  manage(table: ColumnTable): Promise<ManagedTableColumn[]>;
  change(
    table: ColumnTable,
    operation: (transaction: TableColumnTransaction) => Promise<void>,
  ): Promise<void>;
}
