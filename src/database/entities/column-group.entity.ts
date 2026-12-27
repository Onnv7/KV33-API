import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { ColumnTable } from '../../modules/table-column/domain/table-column';

@Entity('column_group')
export class ColumnGroupEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'table_name', type: 'varchar', length: 20 })
  tableName: ColumnTable;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'int' })
  position: number;
}
