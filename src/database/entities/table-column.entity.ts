import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type {
  ColumnColor,
  ColumnOption,
  ColumnRules,
  ColumnTable,
  ColumnType,
  TableColumn,
} from '../../modules/table-column/domain/table-column';

@Entity('table_column')
@Index(['tableName', 'builtinKey'], { unique: true })
export class TableColumnEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'table_name', type: 'varchar', length: 20 })
  tableName: ColumnTable;

  @Column({ name: 'builtin_key', type: 'varchar', length: 100, nullable: true })
  builtinKey: string | null;

  @Column({ name: 'source_key', type: 'varchar', length: 100, nullable: true })
  sourceKey: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  role: TableColumn['role'];

  @Column({ type: 'varchar', length: 20, nullable: true })
  color: ColumnColor | null;

  @Column({ type: 'varchar', length: 100 })
  label: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  type: ColumnType | null;

  @Column({ type: 'boolean' })
  required: boolean;

  @Column({ type: 'json', nullable: true })
  rules: ColumnRules | null;

  @Column({ type: 'json', nullable: true })
  options: ColumnOption[] | null;

  @Column({ name: 'group_id', type: 'varchar', length: 36, nullable: true })
  groupId: string | null;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'boolean' })
  hidden: boolean;
}
