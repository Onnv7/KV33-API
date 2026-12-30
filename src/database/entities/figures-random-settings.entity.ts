import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('figures_random_settings')
export class FiguresRandomSettingsEntity {
  @PrimaryColumn({ type: 'tinyint' })
  id: number;

  @Column({ name: 'auto_time', type: 'varchar', length: 5, nullable: true })
  autoTime: string | null;

  @Column({ type: 'json' })
  weekdays: number[];

  @Column({ name: 'last_run', type: 'date', nullable: true })
  lastRun: string | null;

  @Column({ name: 'updated_by', type: 'varchar', length: 36, nullable: true })
  updatedById: string | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by' })
  updatedBy: AccountEntity | null;
}
