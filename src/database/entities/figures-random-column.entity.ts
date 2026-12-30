import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { TableColumnEntity } from './table-column.entity';

@Entity('figures_random_column')
export class FiguresRandomColumnEntity {
  @PrimaryColumn({ name: 'column_id', type: 'varchar', length: 36 })
  columnId: string;

  @ManyToOne(() => TableColumnEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'column_id' })
  column: TableColumnEntity;

  @Column({ type: 'boolean' })
  enabled: boolean;

  @Column({ type: 'int', nullable: true })
  min: number | null;

  @Column({ type: 'int', nullable: true })
  max: number | null;
}
